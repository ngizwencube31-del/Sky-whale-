/**
 * RED HORIZON — fighting simulation.
 *
 * Pure, deterministic, render-free. `Match.step(inputs)` advances exactly one
 * 60 Hz frame; the same inputs always produce the same frame, which is what
 * makes the rollback-friendly structure and the headless tests possible.
 *
 * Everything the renderer needs is readable off the two `Fighter` objects
 * (state, pose frame, move, hitstop, flash), so art and logic stay decoupled.
 */
import {
  BTN, PUNCHES, KICKS, NORMALS, PHYSICS, STAGE_HALF, ROUND_TIME, ROUNDS_TO_WIN,
  buildMoveset, FPS,
} from './data.js';

/** Small deterministic PRNG so a replay of the same inputs is identical. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BTN_LIST = [BTN.LP, BTN.MP, BTN.HP, BTN.LK, BTN.MK, BTN.HK];
const AIRBORNE = new Set(['prejump', 'jump', 'airattack', 'airhit']);
const CAN_ACT = new Set(['idle', 'walk', 'crouch']);

export const EMPTY_INPUT = Object.freeze({ dir: 5, mask: 0, press: 0 });

/** Numpad direction from a -1..1 axis pair. */
export function numpad(x, y) {
  if (x === 0 && y === 0) return 5;
  const vx = x > 0 ? 6 : x < 0 ? 4 : 5;
  const vy = y > 0 ? 2 : y < 0 ? 8 : 5;
  if (vx === 5) return vy;
  if (vy === 5) return vx;
  return vx === 6 ? (vy === 2 ? 3 : 9) : (vy === 2 ? 1 : 7);
}

/** Absolute numpad direction → axis, with screen y positive downwards. */
const DIR_AXIS = {
  1: { x: -1, y: 1 }, 2: { x: 0, y: 1 }, 3: { x: 1, y: 1 },
  4: { x: -1, y: 0 }, 5: { x: 0, y: 0 }, 6: { x: 1, y: 0 },
  7: { x: -1, y: -1 }, 8: { x: 0, y: -1 }, 9: { x: 1, y: -1 },
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** World-space box for a move hitbox on a given fighter. */
export function worldBox(f, box) {
  const x = f.facing === 1 ? f.x + box.x : f.x - box.x - box.w;
  return { x, y: f.y + box.y, w: box.w, h: box.h };
}

export function hurtbox(f) {
  const crouched = f.state === 'crouch' || (f.move && f.move.stance === 'crouch');
  const h = crouched ? 106 : 168;
  return { x: f.x - 38, y: f.y, w: 76, h };
}

/** @typedef {{dir:number, mask:number, press:number}} FrameInput */

export class Fighter {
  /**
   * @param {import('./data.js').FighterDef} def
   * @param {0|1} side
   */
  constructor(def, side) {
    this.def = def;
    this.side = side;
    this.specials = buildMoveset(def);
    this.reset(true);
  }

  reset(full) {
    this.x = this.side === 0 ? -180 : 180;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 0 ? 1 : -1;
    this.state = 'idle';
    this.stateT = 0;
    this.move = null;
    this.af = 0;              // frame index inside the current move
    this.hitDone = 0;         // bitmask of hits already resolved on this move
    this.health = this.fullHealth;
    this.meter = full ? 0 : this.meter ?? 0;
    this.stun = 0;
    this.guard = 100;
    this.dizzyT = 0;
    this.juggle = 0;
    this.combo = 0;
    this.comboT = 0;
    this.hitstop = 0;
    this.flash = 0;
    this.parryT = 0;
    this.chargeDown = 0;
    this.chargeBack = 0;
    this.dirHist = [];
    this.buffer = [];
    this.throwTech = 0;
    this.airUsed = 0;
    this.lastRel = 5;
    this.stunT = 0;
    this.invulnT = 0;
    this.hitSlot = -1;
    this.lastHitBy = null;
    this.tookDamage = false;
    this.dashT = 0;
    this.wakeT = 0;
    this.dizzyMax = 0;
  }

  get fullHealth() { return Math.round(this.def.mods.health); }
  get alive() { return this.health > 0; }
  get airborne() { return this.y > 0.5 || AIRBORNE.has(this.state); }
  get canAct() { return CAN_ACT.has(this.state) && !this.airborne; }
  get walkSpeed() { return 232 * this.def.mods.walk; }
  get forward() { return this.facing; }

  /**
   * Convert an absolute numpad direction into facing-relative numpad, where
   * 6 is always toward the opponent and 4 is always away (block).
   */
  facingDir(dir) {
    const table = DIR_AXIS[dir] ?? DIR_AXIS[5];
    return numpad(table.x * this.facing, table.y);
  }

  /** Does the buffered direction history end with `seq` (facing-relative)? */
  hasMotion(seq, frames = 16) {
    if (this.dirHist.length < seq.length) return false;
    const recent = this.dirHist.slice(-frames).map((h) => h.rel);
    let i = recent.length - 1;
    for (let s = seq.length - 1; s >= 0; s -= 1) {
      const want = seq[s];
      let found = false;
      for (; i >= 0; i -= 1) {
        if (recent[i] === want) { found = true; i -= 1; break; }
      }
      if (!found) return false;
    }
    return true;
  }
}

export class Match {
  /**
   * @param {object} opts
   * @param {import('./data.js').FighterDef} opts.p1
   * @param {import('./data.js').FighterDef} opts.p2
   * @param {string} [opts.stage]
   * @param {number} [opts.roundsToWin]
   * @param {number} [opts.timer]
   * @param {number} [opts.seed]
   */
  constructor(opts) {
    this.stage = opts.stage ?? 'dohyo';
    this.roundsToWin = opts.roundsToWin ?? ROUNDS_TO_WIN;
    this.roundTime = opts.timer ?? ROUND_TIME;
    this.rng = mulberry32(opts.seed ?? 1);
    this.p1 = new Fighter(opts.p1, 0);
    this.p2 = new Fighter(opts.p2, 1);
    this.fighters = [this.p1, this.p2];
    this.round = 1;
    this.wins = [0, 0];
    this.timeLeft = this.roundTime * FPS;
    this.frame = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.hitstop = 0;
    this.slowmo = 0;
    this.shake = 0;
    this.flash = 0;
    this.projectiles = [];
    this.events = [];
    this.result = null;
    this.combo = [0, 0];
    this._resetRound();
  }

  _resetRound() {
    for (const f of this.fighters) {
      const meter = f.meter;
      f.reset(false);
      f.meter = meter;
    }
    this.p1.x = -150;
    this.p2.x = 150;
    this.p1.facing = 1;
    this.p2.facing = -1;
    this.timeLeft = this.roundTime * FPS;
    this.projectiles.length = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.hitstop = 0;
    this.combo = [0, 0];
    this.events.length = 0;
  }

  /** @param {string} type @param {object} [data] */
  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (this.events.length > 32) this.events.shift();
  }

  drainEvents() {
    const out = this.events.slice();
    this.events.length = 0;
    return out;
  }

  get finished() { return this.phase === 'matchEnd'; }

  /**
   * Advance one frame.
   * @param {FrameInput} i1
   * @param {FrameInput} i2
   */
  step(i1 = EMPTY_INPUT, i2 = EMPTY_INPUT) {
    this.frame += 1;
    const inputs = [i1, i2];

    if (this.phase === 'matchEnd') return;

    if (this.hitstop > 0) {
      this.hitstop -= 1;
      // Inputs are still buffered during hitstop; that is what makes
      // "mash out of stun" and one-frame links feel right.
      this.fighters.forEach((f, i) => this._recordInput(f, inputs[i]));
      return;
    }

    this.phaseT += 1;

    if (this.phase === 'intro') {
      if (this.phaseT >= 54) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.emit('roundStart', { round: this.round });
      }
      this._faceEachOther();
      return;
    }

    if (this.phase === 'ko') {
      this._stepBodies(1 / FPS, false);
      if (this.phaseT >= 150) this._endRound();
      return;
    }

    if (this.phase === 'roundEnd') {
      this._stepBodies(1 / FPS, false);
      if (this.phaseT >= 40) this._nextRound();
      return;
    }

    // ---------------------------------------------------------------- fight
    this.timeLeft -= 1;
    this.fighters.forEach((f, i) => this._recordInput(f, inputs[i]));
    this.fighters.forEach((f, i) => this._control(f, this.fighters[1 - i], inputs[i]));
    this.fighters.forEach((f) => this._advanceMove(f));
    this._stepBodies(1 / FPS, true);
    this._stepProjectiles();
    this._resolveHits();
    this._separate();
    this._tickTimers();

    for (const f of this.fighters) {
      if (!f.alive && this.phase === 'fight') {
        this._startKO();
        break;
      }
    }
    if (this.phase === 'fight' && this.timeLeft <= 0) {
      this.timeLeft = 0;
      this._timeOver();
    }
  }

  // --------------------------------------------------------------- input
  _recordInput(f, input) {
    const rel = f.facingDir(input.dir);
    f.lastRel = rel;
    f.dirHist.push({ abs: input.dir, rel });
    if (f.dirHist.length > 24) f.dirHist.shift();

    // 4-6 frame buffer: a button pressed during recovery still comes out.
    if (input.press) f.buffer.push({ mask: input.press, life: 6 });
    for (const b of f.buffer) b.life -= 1;
    f.buffer = f.buffer.filter((b) => b.life > 0).slice(-4);

    if (rel === 2 || rel === 1 || rel === 3) f.chargeDown = Math.min(60, f.chargeDown + 1);
    else f.chargeDown = 0;
    if (rel === 4 || rel === 1 || rel === 7) f.chargeBack = Math.min(60, f.chargeBack + 1);
    else f.chargeBack = 0;

    if (rel === 6) f.parryT = PHYSICS.parryWindow;
    else if (f.parryT > 0) f.parryT -= 1;

    if (input.press & (BTN.LP | BTN.LK)) f.throwTech = PHYSICS.throwTechWindow;
    else if (f.throwTech > 0) f.throwTech -= 1;
  }

  _consumeBuffer(f, mask) {
    for (let i = f.buffer.length - 1; i >= 0; i -= 1) {
      if (f.buffer[i].mask & mask) { f.buffer.splice(i, 1); return true; }
    }
    return false;
  }

  // -------------------------------------------------------------- control
  _control(f, opp, input) {
    f.stateT += 1;
    if (f.hitstop > 0) { f.hitstop -= 1; return; }

    // States that own the fighter until they finish.
    switch (f.state) {
      case 'hitstun':
        if (f.stateT >= f.stunT) this._toNeutral(f);
        return;
      case 'blockstun':
        if (f.stateT >= f.stunT) this._toNeutral(f);
        return;
      case 'knockdown':
        if (f.stateT >= 30) { f.state = 'wakeup'; f.stateT = 0; this.emit('wakeup', { side: f.side }); }
        return;
      case 'wakeup':
        if (f.stateT >= 14) this._toNeutral(f);
        return;
      case 'dizzy': {
        const mash = (input.press ? 1 : 0) + (input.dir !== 5 ? 0.35 : 0);
        f.dizzyT -= 1 + mash * 2.4;
        if (f.dizzyT <= 0) { f.stun = 0; this._toNeutral(f); }
        return;
      }
      case 'attack':
      case 'airattack':
        this._tryCancel(f, opp, input);
        return;
      case 'dash':
        if (f.stateT >= 12) this._toNeutral(f);
        return;
      case 'prejump':
        if (f.stateT >= 3) {
          f.state = 'jump';
          f.stateT = 0;
          f.vy = PHYSICS.jumpVy * f.def.mods.jump;
          const dir = f.facingDir(input.dir);
          f.vx = dir === 6 ? f.walkSpeed * 0.9 : dir === 4 ? -f.walkSpeed * 0.85 : 0;
          this.emit('jump', { side: f.side });
        }
        return;
      case 'jump':
      case 'land':
        if (f.state === 'jump' && f.vy < 0 && f.buffer.length) this._tryAirAttack(f, input);
        else if (f.state === 'land' && f.stateT >= 4) this._toNeutral(f);
        return;
      case 'ko':
      case 'win':
        return;
      default:
        break;
    }

    if (!f.canAct) return;

    const rel = f.facingDir(input.dir);
    const press = input.press;

    // --- throws (LP+LK or HP), only point blank and only grounded.
    if (press & (BTN.LP | BTN.HP) && press & (BTN.LK | BTN.HK)) {
      if (this._tryThrow(f, opp)) return;
    }

    // --- specials, highest priority
    if (press) {
      const strike = press & (PUNCHES | KICKS);
      if (strike) {
        if (this._trySpecial(f, opp, press)) return;
        this._startNormal(f, this._pickNormal(f, rel, press));
        return;
      }
    }

    // --- movement
    if (rel === 8 || rel === 7 || rel === 9) {
      f.state = 'prejump';
      f.stateT = 0;
      this.emit('prejump', { side: f.side });
      return;
    }
    if (rel === 2 || rel === 1 || rel === 3) {
      if (f.state !== 'crouch') { f.state = 'crouch'; f.stateT = 0; }
      return;
    }
    if (rel === 6) {
      if (f.state !== 'walk') { f.state = 'walk'; f.stateT = 0; }
      f.vx = f.walkSpeed;
      f.facing = opp.x >= f.x ? 1 : -1;
      return;
    }
    if (rel === 4) {
      if (f.state !== 'walk') { f.state = 'walk'; f.stateT = 0; }
      f.vx = -f.walkSpeed * 0.82;
      return;
    }
    this._toNeutral(f);
  }

  _toNeutral(f) {
    if (f.airborne) return;
    f.state = 'idle';
    f.stateT = 0;
    f.move = null;
    f.af = 0;
    f.hitDone = 0;
    f.vx = 0;
  }

  _pickNormal(f, rel, press) {
    const bit = BTN_LIST.find((b) => press & b);
    const prefix = rel === 2 || rel === 1 || rel === 3 ? 'c' : 's';
    const button = bit === BTN.LP ? 'LP' : bit === BTN.MP ? 'MP' : bit === BTN.HP ? 'HP'
      : bit === BTN.LK ? 'LK' : bit === BTN.MK ? 'MK' : 'HK';
    return NORMALS[`${prefix}${button}`];
  }

  _startNormal(f, move) {
    if (!move) return;
    f.state = 'attack';
    f.stateT = 0;
    f.move = move;
    f.af = 0;
    f.hitDone = 0;
    f.hitSlot = -1;
    f.vx = 0;
    this.emit('whiff', { side: f.side, move: move.id });
  }

  _tryAirAttack(f, input) {
    const press = input.press;
    if (!press) return;
    const button = BTN_LIST.find((b) => press & b);
    if (!button) return;
    const name = button === BTN.LP ? 'LP' : button === BTN.MP ? 'MP' : button === BTN.HP ? 'HP'
      : button === BTN.LK ? 'LK' : button === BTN.MK ? 'MK' : 'HK';
    f.state = 'airattack';
    f.stateT = 0;
    f.move = NORMALS[`j${name}`];
    f.af = 0;
    f.hitDone = 0;
    f.airUsed += 1;
  }

  /**
   * Motion specials. Every character has a fireball motion, a dragon punch and
   * a quarter-circle-back special; the super is a double quarter circle.
   */
  _trySpecial(f, opp, press) {
    const isPunch = !!(press & PUNCHES);
    const isKick = !!(press & KICKS);
    const exReady = f.meter >= 50;
    const superReady = f.meter >= 100;

    if (superReady && isPunch && f.hasMotion([2, 3, 6, 2, 3, 6], 22)) {
      return this._startSpecial(f, f.specials.super);
    }
    if (isPunch && f.hasMotion([6, 2, 3], 12)) {
      return this._startSpecial(f, f.specials.dp);
    }
    if (isPunch && f.hasMotion([2, 3, 6], 10)) {
      const move = f.specials.projectile;
      if (move.projectile && move.projectile.speed > 0) {
        return this._startSpecial(f, exReady && (press & PUNCHES) === PUNCHES ? { ...move, ex: true } : move);
      }
      return this._startSpecial(f, f.specials.rush);
    }
    if (isKick && f.hasMotion([2, 1, 4], 10)) {
      return this._startSpecial(f, f.specials.rush);
    }
    // Charge specials (Guile/Zangief style): hold down then up+punch.
    if (f.chargeDown >= 40 && isPunch) {
      return this._startSpecial(f, f.specials.dp);
    }
    return false;
  }

  _startSpecial(f, base) {
    const move = { ...base };
    if (move.superCost) {
      if (f.meter < move.superCost) return false;
      f.meter -= move.superCost;
    }
    if (move.ex) {
      f.meter -= 50;
      move.damage = Math.round(move.damage * 1.25);
      move.startup = Math.max(3, move.startup - 3);
      move.name = `${move.name} EX`;
    }
    f.state = 'attack';
    f.stateT = 0;
    f.move = move;
    f.af = 0;
    f.hitDone = 0;
    f.hitSlot = -1;
    f.vx = 0;
    f.dirHist.length = 0;
    this.emit('special', { side: f.side, name: move.name, color: move.color ?? '#ffd166' });
    if (move.invuln) f.invulnT = move.invuln;
    return true;
  }

  _tryThrow(f, opp) {
    const dist = Math.abs(opp.x - f.x);
    if (dist > PHYSICS.throwRange || opp.airborne || !opp.alive) return false;
    if (!['idle', 'walk', 'crouch', 'blockstun'].includes(opp.state)) return false;
    if (opp.throwTech > 0) {
      // Teched: both pushed apart, no damage.
      const push = f.facing * 70;
      f.vx = -push;
      opp.vx = push;
      f.throwTech = 0;
      opp.throwTech = 0;
      this.emit('throwTech', { x: (f.x + opp.x) / 2, y: 110 });
      this.hitstop = 6;
      return true;
    }
    const dmg = Math.round(120 * f.def.mods.power);
    opp.health = Math.max(0, opp.health - dmg);
    opp.state = 'knockdown';
    opp.stateT = 0;
    opp.vx = f.facing * 190;
    opp.vy = 260;
    opp.y = Math.max(opp.y, 1);
    opp.combo = 0;
    this.emit('throw', { side: f.side, x: opp.x, y: opp.y + 90 });
    this.emit('hit', { x: opp.x, y: opp.y + 90, heavy: true, color: '#ffd166' });
    this.hitstop = 10;
    this.shake = Math.max(this.shake, 0.5);
    f.meter = Math.min(300, f.meter + 8);
    return true;
  }

  _tryCancel(f, opp, input) {
    const move = f.move;
    if (!move) return;
    const canCancel = move.hitDone || f.hitDone;
    if (canCancel && input.press) {
      if (this._trySpecial(f, opp, input.press)) return;
      // Chain combos (Alpha): light → medium → heavy on hit.
      const next = this._pickNormal(f, f.facingDir(input.dir), input.press);
      if (next && move.kind === 'normal' && next.kind === 'normal') {
        const order = { LP: 0, MP: 1, HP: 2, LK: 0, MK: 1, HK: 2 };
        const cur = order[move.id.slice(1)] ?? 0;
        const nxt = order[next.id.slice(1)] ?? 0;
        if (nxt > cur) this._startNormal(f, next);
      }
    }
  }

  _advanceMove(f) {
    if (!f.move) return;
    if (f.state !== 'attack' && f.state !== 'airattack') return;
    f.af += 1;
    const m = f.move;
    const total = m.startup + m.active + m.recovery;
    // Forward drive on specials that travel.
    if (m.moveX && f.af > m.startup && f.af <= m.startup + m.active) {
      f.vx = f.facing * m.moveX * 0.6;
    }
    if (m.riseVy && f.af === m.startup) {
      f.vy = m.riseVy;
      f.y = Math.max(f.y, 1);
    }
    if (m.projectile && f.af === m.startup) {
      this.projectiles.push({
        x: f.x + f.facing * 64, y: f.y + 108,
        // speed is authored in world units per second
        vx: f.facing * m.projectile.speed,
        owner: f.side, spec: m.projectile, life: m.projectile.life,
        hit: false, anim: 0,
      });
      this.emit('fireball', { x: f.x + f.facing * 64, y: f.y + 108, color: m.projectile.color });
    }
    if (f.af >= total) {
      f.move = null;
      f.af = 0;
      f.hitDone = 0;
      if (f.airborne) f.state = 'jump';
      else this._toNeutral(f);
    }
  }

  _stepBodies(dt, allowControl) {
    for (const f of this.fighters) {
      if (f.hitstop > 0) { f.hitstop -= 1; continue; }
      if (f.invulnT > 0) f.invulnT -= 1;

      // Gravity + ground contact.
      if (f.y > 0 || f.vy > 0) {
        f.vy -= PHYSICS.gravity * dt;
        f.y += f.vy * dt;
        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          f.juggle = 0;
          if (f.state === 'jump' || f.state === 'airattack' || f.state === 'airhit') {
            f.state = 'land';
            f.stateT = 0;
            f.vx *= 0.4;
            this.emit('land', { side: f.side, x: f.x });
          } else if (f.state === 'knockdown' && f.vy <= 0) {
            this.emit('down', { side: f.side, x: f.x });
          }
        }
      }

      f.x += f.vx * dt;
      const friction = f.y > 0 ? PHYSICS.airFriction : PHYSICS.groundFriction;
      if (f.vx !== 0 && (f.state !== 'walk' || !allowControl)) {
        const drop = friction * dt;
        f.vx = Math.abs(f.vx) <= drop ? 0 : f.vx - Math.sign(f.vx) * drop;
      }
      if (f.state === 'walk' && f.vx !== 0) f.vx = 0; // walked this frame, no drift

      // Walls: fast knockback into the corner bounces the body off it.
      const limit = STAGE_HALF - PHYSICS.pushHalf;
      if (Math.abs(f.x) > limit) {
        const side = Math.sign(f.x);
        if (Math.abs(f.vx) > PHYSICS.wallBounce && f.y > 20) {
          f.x = side * limit;
          f.vx = -f.vx * 0.42;
          f.vy = Math.max(f.vy, 180);
          this.emit('wallBounce', { side: f.side, x: f.x });
          this.shake = Math.max(this.shake, 0.6);
        } else {
          f.x = side * limit;
          f.vx = 0;
        }
      }
    }
    this._faceEachOther();
  }

  _faceEachOther() {
    const [a, b] = this.fighters;
    if (['knockdown', 'wakeup', 'thrown'].includes(a.state)) return;
    if (['knockdown', 'wakeup', 'thrown'].includes(b.state)) return;
    const dir = Math.sign(b.x - a.x) || 1;
    a.facing = dir;
    b.facing = -dir;
  }

  _separate() {
    const [a, b] = this.fighters;
    const min = PHYSICS.pushHalf * 2;
    const dist = b.x - a.x;
    const overlap = min - Math.abs(dist);
    if (overlap <= 0) return;
    const dir = Math.sign(dist) || 1;
    const push = overlap / 2;
    const limit = STAGE_HALF - PHYSICS.pushHalf;
    a.x = clamp(a.x - dir * push, -limit, limit);
    b.x = clamp(b.x + dir * push, -limit, limit);
  }

  _tickTimers() {
    for (const f of this.fighters) {
      if (f.stun > 0) f.stun = Math.max(0, f.stun - PHYSICS.dizzyDecay);
      if (f.comboT > 0) {
        f.comboT -= 1;
        if (f.comboT === 0) f.combo = 0;
      }
      if (f.flash > 0) f.flash -= 1;
      if (f.guard < 100 && f.state !== 'blockstun') f.guard = Math.min(100, f.guard + 0.35);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.04);
    if (this.flash > 0) this.flash -= 1;
  }

  // ------------------------------------------------------------ projectiles
  _stepProjectiles() {
    const dt = 1 / FPS;
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.life -= dt;
      p.anim += 1;
      for (const other of this.projectiles) {
        if (other === p || other.owner === p.owner || other.dead || p.dead) continue;
        if (Math.abs(other.x - p.x) < 44 && Math.abs(other.y - p.y) < 40) {
          p.dead = true;
          other.dead = true;
          this.emit('clash', { x: (p.x + other.x) / 2, y: p.y });
        }
      }
      if (Math.abs(p.x) > STAGE_HALF + 60) p.dead = true;
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead && p.life > 0);
  }

  // ------------------------------------------------------------------ hits
  _resolveHits() {
    const [a, b] = this.fighters;
    for (const attacker of this.fighters) {
      const defender = attacker === a ? b : a;
      const m = attacker.move;
      if (!m || !m.box) continue;
      if (attacker.state !== 'attack' && attacker.state !== 'airattack') continue;
      if (attacker.af < m.startup || attacker.af >= m.startup + m.active) continue;
      // Multi-hit moves (supers, lightning legs) re-arm once per hit window.
      const window = m.hits > 1 ? Math.max(1, Math.floor(m.active / m.hits)) : m.active;
      const slot = Math.floor((attacker.af - m.startup) / window);
      if (attacker.hitSlot === slot) continue;

      const hb = worldBox(attacker, m.box);
      const hurt = hurtbox(defender);
      if (!overlaps(hb, hurt)) continue;
      // Airborne defenders are only hit by anti-air / launcher boxes hitting
      // the body: the hurtbox already accounts for their height.
      this._applyHit(attacker, defender, m, (hb.x + hb.w / 2 + hurt.x + hurt.w / 2) / 2, hb.y + hb.h / 2);
      attacker.hitSlot = slot;
      attacker.hitDone = 1;
    }

    for (const p of this.projectiles) {
      if (p.hit) continue;
      const defender = this.fighters[1 - p.owner];
      if (!defender.alive) continue;
      const box = { x: p.x - p.spec.radius, y: p.y - p.spec.radius, w: p.spec.radius * 2, h: p.spec.radius * 2 };
      if (!overlaps(box, hurtbox(defender))) continue;
      p.hit = true;
      p.dead = true;
      const owner = this.fighters[p.owner];
      const move = {
        ...owner.specials.projectile,
        damage: p.spec.damage,
        name: owner.specials.projectile.name,
      };
      this._applyHit(owner, defender, move, p.x, p.y);
    }
  }

  /**
   * Resolve a single connecting hit, including blocking, parry, armour, chip,
   * combo scaling, juggle decay and dizzy accumulation.
   */
  _applyHit(attacker, defender, move, hx, hy) {
    // `lastRel` is facing-relative: 6 is forward (toward the attacker), 4 is
    // back, and 1/7 are down-back. Holding back is what guards.
    const holdingBack = [4, 1, 7].includes(defender.lastRel);
    const crouching = defender.state === 'crouch';
    const inAir = defender.airborne;

    // Parry (SF3): tapping towards the attack inside the window beats it.
    if (defender.parryT > 0 && !inAir) {
      defender.parryT = 0;
      defender.meter = Math.min(300, defender.meter + 18);
      attacker.hitstop = 10;
      attacker.state = 'attack';
      attacker.af = Math.max(0, attacker.af - 8);
      this.hitstop = 8;
      this.emit('parry', { x: hx, y: hy });
      return;
    }

    // Guard: correct stance, holding away, not already in hitstun.
    const canGuard = !['hitstun', 'knockdown', 'dizzy', 'attack', 'airattack', 'ko'].includes(defender.state);
    const stanceOk = move.level === 'low'
      ? crouching
      : move.level === 'overhead' ? !crouching : true;
    // Air block (Alpha): holding away in the air guards, but never against lows.
    const blocking = canGuard && holdingBack && (stanceOk || inAir) && !(inAir && move.level === 'low');

    if (blocking) {
      const chip = move.chip ? Math.round(move.chip * (defender.def.mods.defense ?? 1)) : 0;
      defender.health = Math.max(0, defender.health - chip);
      defender.state = 'blockstun';
      defender.stateT = 0;
      defender.stunT = move.blockstun;
      defender.vx = attacker.facing * 90;
      defender.guard -= move.kind === 'special' ? 14 : move.kind === 'super' ? 26 : 5;
      defender.meter = Math.min(300, defender.meter + move.meter * 0.4);
      attacker.meter = Math.min(300, attacker.meter + move.meter * 0.5);
      this.hitstop = Math.max(4, Math.min(PHYSICS.hitstopMax, Math.round(move.hitstop * 0.7)));
      this.emit('block', { x: hx, y: hy, level: move.level });
      if (defender.guard <= 0) {
        defender.guard = 100;
        defender.state = 'dizzy';
        defender.stateT = 0;
        defender.dizzyT = PHYSICS.guardBreakStun;
        this.emit('guardBreak', { side: defender.side });
      }
      return;
    }

    // Hit.
    const scaled = attacker.combo === 0 ? 1 : Math.max(0.35, 1 - attacker.combo * 0.09);
    const damage = Math.round(move.damage * scaled * attacker.def.mods.power * (defender.def.mods.defense ? 1 / defender.def.mods.defense : 1));
    defender.health = Math.max(0, defender.health - damage);
    defender.tookDamage = true;
    defender.lastHitBy = attacker.side;
    defender.stun += move.stun * (attacker.combo > 0 ? 0.8 : 1);
    attacker.combo += 1;
    attacker.comboT = 90;
    this.combo[attacker.side] = attacker.combo;
    attacker.meter = Math.min(300, attacker.meter + move.meter);
    defender.meter = Math.min(300, defender.meter + move.meter * 0.35);

    if (inAir) defender.juggle += 1;

    const launched = move.launches || move.knockdown || inAir;
    if (launched && (!inAir || defender.juggle <= PHYSICS.maxJuggle)) {
      defender.state = inAir ? 'airhit' : 'knockdown';
      defender.vy = Math.max(defender.vy, move.launches ? 420 : 300);
      defender.y = Math.max(defender.y, 1);
      defender.vx = attacker.facing * (move.push * 4.2);
    } else {
      defender.state = 'hitstun';
      defender.stateT = 0;
      defender.stunT = move.hitstun;
      defender.vx = attacker.facing * move.push * 2.4;
    }
    if (defender.juggle > PHYSICS.maxJuggle) {
      defender.state = 'knockdown';
      defender.vy = 0;
    }

    this.hitstop = Math.min(PHYSICS.hitstopMax, move.hitstop);
    attacker.hitstop = this.hitstop;
    defender.hitstop = this.hitstop;
    defender.stateT = 0;
    defender.flash = 8;
    this.shake = Math.max(this.shake, Math.min(0.8, 0.18 + damage / 220));
    if (move.kind === 'super') this.flash = 6;
    this.emit('hit', {
      x: hx, y: hy, damage, heavy: damage > 60, color: move.color ?? '#ffe08a',
      side: attacker.side, counter: false,
    });

    if (defender.stun >= PHYSICS.dizzyThreshold && defender.state !== 'knockdown' && defender.alive) {
      defender.state = 'dizzy';
      defender.stateT = 0;
      defender.stun = 0;
      defender.dizzyT = 90 + Math.floor(this.rng() * 60);
      defender.dizzyMax = defender.dizzyT;
      this.emit('dizzy', { side: defender.side });
    }
  }

  // ----------------------------------------------------------------- rounds
  _startKO() {
    this.phase = 'ko';
    this.phaseT = 0;
    const [a, b] = this.fighters;
    const winner = a.alive ? 0 : b.alive ? 1 : null;
    this.koWinner = winner;
    this.slowmo = 40;
    this.hitstop = 18;
    const loser = winner === null ? null : this.fighters[1 - winner];
    if (loser) {
      loser.state = 'ko';
      loser.stateT = 0;
      loser.vy = 320;
      loser.vx = -loser.facing * 120;
      loser.y = Math.max(loser.y, 1);
    }
    if (winner !== null) {
      const champ = this.fighters[winner];
      champ.state = 'win';
      champ.stateT = 0;
      champ.vx = 0;
    }
    this.emit('ko', { winner, perfect: winner !== null && this.fighters[winner].health === this.fighters[winner].fullHealth });
  }

  _timeOver() {
    const [a, b] = this.fighters;
    const winner = a.health === b.health ? null : a.health > b.health ? 0 : 1;
    this.koWinner = winner;
    this.phase = 'ko';
    this.phaseT = 0;
    this.emit('timeOver', { winner });
  }

  _endRound() {
    const winner = this.koWinner;
    if (winner !== null) this.wins[winner] += 1;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.emit('roundEnd', { winner, wins: [...this.wins] });
    if (this.wins[0] >= this.roundsToWin || this.wins[1] >= this.roundsToWin) {
      const matchWinner = this.wins[0] >= this.roundsToWin ? 0 : 1;
      this.result = {
        winner: matchWinner, wins: [...this.wins], rounds: this.round,
        perfect: this.fighters[matchWinner].health === this.fighters[matchWinner].fullHealth,
        time: this.frame,
      };
    }
  }

  _nextRound() {
    if (this.result) {
      this.phase = 'matchEnd';
      this.emit('matchEnd', this.result);
      return;
    }
    this.round += 1;
    const meters = this.fighters.map((f) => Math.min(100, f.meter));
    this._resetRound();
    this.fighters.forEach((f, i) => { f.meter = meters[i]; });
  }
}
