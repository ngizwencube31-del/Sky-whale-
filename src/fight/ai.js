/**
 * CPU opponent.
 *
 * The brain never touches the simulation directly: it produces the same
 * `{dir, mask, press}` packets a keyboard does, so a CPU match and a human match
 * run through identical code paths. Difficulty changes reaction time, not rules.
 */
import { BTN } from './data.js';

export const AI_TIERS = [
  { name: 'ROOKIE', react: 18, guard: 0.34, aggro: 0.42, special: 0.14, jump: 0.1, throw: 0.04, antiAir: 0.25, whiff: 0.15 },
  { name: 'FIGHTER', react: 11, guard: 0.58, aggro: 0.62, special: 0.28, jump: 0.16, throw: 0.12, antiAir: 0.5, whiff: 0.35 },
  { name: 'ACE', react: 7, guard: 0.78, aggro: 0.78, special: 0.44, jump: 0.2, throw: 0.22, antiAir: 0.72, whiff: 0.55 },
  { name: 'LEGEND', react: 4, guard: 0.9, aggro: 0.92, special: 0.6, jump: 0.24, throw: 0.32, antiAir: 0.88, whiff: 0.75 },
];

const NUMPAD_FROM_AXIS = (x, y) => {
  if (!x && !y) return 5;
  if (!x) return y > 0 ? 2 : 8;
  if (!y) return x > 0 ? 6 : 4;
  return x > 0 ? (y > 0 ? 3 : 9) : (y > 0 ? 1 : 7);
};

export class Brain {
  /**
   * @param {import('./sim.js').Match} match
   * @param {0|1} side
   * @param {number} tier
   * @param {() => number} rng
   */
  constructor(match, side, tier, rng) {
    this.match = match;
    this.side = side;
    this.tier = AI_TIERS[Math.max(0, Math.min(AI_TIERS.length - 1, tier | 0))];
    this.rng = rng;
    this.plan = 'approach';
    this.planT = 0;
    this.queue = [];
    this.cooldown = 0;
    this.reactT = 0;
    this.lastSeen = 'idle';
  }

  get self() { return this.match.fighters[this.side]; }
  get foe() { return this.match.fighters[1 - this.side]; }

  _abs(dir) {
    // The brain thinks in screen space; the sim wants absolute numpad input.
    const self = this.self;
    const x = dir % 3 === 0 ? 1 : dir % 3 === 1 ? -1 : 0;
    const y = dir === 1 || dir === 2 || dir === 3 ? 1 : dir === 7 || dir === 8 || dir === 9 ? -1 : 0;
    // If the foe is on our left, forward is left.
    const toward = Math.sign(this.foe.x - self.x) || 1;
    const screenX = self.side === 0 ? toward * x : -toward * x;
    return NUMPAD_FROM_AXIS(Math.sign(screenX) === Math.sign(toward) ? toward : -toward, y);
  }

  /** Queue a motion input: directions on consecutive frames, then the button. */
  _motion(seq, button) {
    for (const d of seq) this.queue.push({ dir: d, mask: 0, press: 0 });
    this.queue.push({ dir: seq[seq.length - 1], mask: button, press: button });
    this.cooldown = 12;
  }

  /** @returns {{dir:number, mask:number, press:number}} */
  update() {
    const self = this.self;
    const foe = this.foe;
    const out = { dir: 5, mask: 0, press: 0 };

    if (this.queue.length) {
      const next = this.queue.shift();
      return { ...next, dir: this._abs(next.dir) };
    }

    if (!self.alive || !foe.alive) return out;

    const dist = Math.abs(foe.x - self.x);
    if (this.cooldown > 0) this.cooldown -= 1;

    // ---- defence first: an incoming attack is the one thing worth reacting to.
    const incoming = foe.move && foe.state === 'attack' && foe.af >= foe.move.startup - 6
      && foe.af <= foe.move.startup + foe.move.active + 2;
    const inRange = dist < 200;
    this.reactT -= 1;
    if (incoming && inRange && this.reactT <= 0) {
      this.reactT = this.tier.react;
      if (this.rng() < this.tier.guard) {
        const low = foe.move?.level === 'low';
        // Hold away; crouch for lows.
        return { dir: this._abs(low ? 1 : 4), mask: 0, press: 0 };
      }
      if (this.rng() < 0.2) {
        // Wake-up dragon punch as a reversal.
        this._motion([6, 2, 3], BTN.HP);
        return { dir: this._abs(4), mask: 0, press: 0 };
      }
    }

    // ---- anti-air
    if (foe.airborne && dist < 190 && this.rng() < this.tier.antiAir && this.cooldown <= 0) {
      this._motion([6, 2, 3], BTN.HP);
      return { dir: this._abs(5), mask: 0, press: 0 };
    }

    if (this.cooldown > 0) {
      return { dir: this._abs(dist > 260 ? 6 : 4), mask: 0, press: 0 };
    }

    // ---- pick a new plan every so often
    this.planT -= 1;
    if (this.planT <= 0) {
      this.planT = 20 + Math.floor(this.rng() * 30);
      const roll = this.rng();
      if (self.meter >= 100 && dist < 260 && roll < 0.3) this.plan = 'super';
      else if (dist > 320 && roll < 0.55 + this.tier.special) this.plan = 'zone';
      else if (dist < 120 && roll < this.tier.throw) this.plan = 'throw';
      else if (dist > 220) this.plan = roll < this.tier.aggro ? 'approach' : 'wait';
      else this.plan = roll < this.tier.aggro ? 'poke' : 'wait';
    }

    switch (this.plan) {
      case 'zone': {
        const kind = self.def.ai;
        if (kind === 'grappler' || self.specials.projectile.projectile?.speed === 0) {
          this.plan = 'approach';
          return { dir: this._abs(6), mask: 0, press: 0 };
        }
        this._motion([2, 3, 6], BTN.MP);
        return { dir: this._abs(6), mask: 0, press: 0 };
      }
      case 'super':
        this._motion([2, 3, 6, 2, 3, 6], BTN.HP);
        return { dir: this._abs(6), mask: 0, press: 0 };
      case 'throw':
        return { dir: this._abs(6), mask: 0, press: BTN.LP | BTN.LK };
      case 'approach':
        return { dir: this._abs(6), mask: 0, press: 0 };
      case 'poke': {
        const roll = this.rng();
        if (roll < 0.45) return { dir: this._abs(5), mask: 0, press: BTN.LK };
        if (roll < 0.7) return { dir: this._abs(2), mask: 0, press: BTN.MK };
        if (roll < 0.85) return { dir: this._abs(5), mask: 0, press: BTN.MP };
        this._motion([2, 1, 4], BTN.MK);
        return { dir: this._abs(5), mask: 0, press: 0 };
      }
      case 'wait':
      default:
        return { dir: this._abs(4), mask: 0, press: 0 };
    }
  }
}
