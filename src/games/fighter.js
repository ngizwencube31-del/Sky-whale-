import * as THREE from 'three';
import { buildCharacter } from '../render/character.js';
import * as A from '../render/anim.js';
import { buildFightStage } from '../render/stages.js';
import { fighterById, stageById } from '../data/fighters.js';
import { FX } from '../render/fx.js';
import { clamp, damp, lerp, rand } from '../core/engine.js';
import { callout, comboBadge, setHud, esc } from '../core/ui.js';
import { Game } from '../core/game.js';

const GRAVITY = -26;
// How long a button press stays valid while the fighter is locked in recovery.
const INPUT_BUFFER_FRAMES = 7;
// Damage scaling by position in the current combo (hit 1 is unscaled).
const COMBO_SCALING = [1, 0.9, 0.8, 0.7, 0.6];
const STAGE_HALF = 8.4;
const FPS = 60;

const DIFFICULTY = [
  { name: 'Rookie', react: 0.42, block: 0.35, aggression: 0.5, special: 0.16, dmg: 0.8 },
  { name: 'Fighter', react: 0.26, block: 0.62, aggression: 0.72, special: 0.3, dmg: 1 },
  { name: 'Ace', react: 0.15, block: 0.82, aggression: 0.9, special: 0.45, dmg: 1.12 },
  { name: 'Legend', react: 0.09, block: 0.9, aggression: 1, special: 0.6, dmg: 1.22 },
];

export class FighterGame extends Game {
  constructor(app, opts = {}) {
    super(app, opts);
    this.opts = {
      p1: 'ryu',
      p2: 'ken',
      stage: 'storm',
      difficulty: 1,
      roundsToWin: 2,
      timer: 60,
      title: 'EXHIBITION',
      subtitles: true,
      playerSide: 0,
      humanPlays: true,
      onEnd: null,
      ...opts,
    };
    this.musicTrack = 'fight';
    this.tick = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.round = 1;
    this.wins = [0, 0];
    this.hitstop = 0;
    this.timeLeft = this.opts.timer;
    this.projectiles = [];
    this.slowmo = 0;
    this.camFocus = null;
    this._camTarget = new THREE.Vector3();
    this._camLook = new THREE.Vector3();
    this.finished = false;
    this.flashScreen = 0;
  }

  // ------------------------------------------------------------------ lifecycle
  build() {
    const stageDef = stageById(this.opts.stage);
    this.stageDef = stageDef;
    this.stage = buildFightStage(stageDef);
    this.scene.add(this.stage.group);

    this.camera = this.engine.camera;
    this.camera.position.set(0, 2.6, 7.4);
    this.camera.lookAt(0, 1.2, 0);

    this.p1 = this._makeFighter(fighterById(this.opts.p1), 0);
    this.p2 = this._makeFighter(fighterById(this.opts.p2), 1);
    this.p1.facing = 1;
    this.p2.facing = -1;

    this.fx = new FX(this.scene, { max: 90 });
    this._buildHud();
    this._resetRound(true);
    this._announceRound();
  }

  teardown() {
    this.fx?.dispose();
    this.p1?.rig.dispose();
    this.p2?.rig.dispose();
    for (const pr of this.projectiles) {
      this.scene.remove(pr.mesh);
      pr.mesh.geometry?.dispose?.();
      pr.mesh.material?.dispose?.();
    }
    this.projectiles.length = 0;
    this.engine.timeScale = 1;
  }

  onResume() { this.engine.timeScale = 1; }

  _makeFighter(def, side) {
    const rig = buildCharacter(def);
    this.scene.add(rig.root);
    const maxHp = def.mods.health;
    return {
      def, rig, side,
      x: side === 0 ? -2.6 : 2.6,
      y: 0, z: 0, vx: 0, vy: 0,
      facing: side === 0 ? 1 : -1,
      hp: maxHp, maxHp, meter: 0,
      state: 'idle', stateT: 0,
      attack: null, moveId: null, attackFrame: 0, hitCount: 0, hitCool: 0,
      stun: 0, invuln: 0, intentCrouch: false, blocking: false,
      bufferedAttack: null, attackBlocked: false,
      combo: 0, comboTimer: 0, totalHits: 0, damageDealt: 0, counters: 0,
      pose: A.poseIdle(0, side),
      animT: 0, walkPhase: 0,
      aiTimer: 0, aiAction: 'approach', aiAttack: null, aiBlockT: 0,
      specialCd: 0, announce: '', koTime: 0,
      intent: { moveX: 0, crouch: false, jump: false, block: false, attack: null },
    };
  }

  _resetRound(first = false) {
    this.phase = 'intro';
    this.phaseT = 0;
    this.timeLeft = this.opts.timer;
    this.hitstop = 0;
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    for (const [i, f] of [this.p1, this.p2].entries()) {
      f.x = i === 0 ? -2.6 : 2.6;
      f.y = 0; f.z = 0; f.vx = 0; f.vy = 0;
      f.hp = f.maxHp;
      f.state = 'idle';
      f.attack = null;
      f.stun = 0;
      f.invuln = 0;
      f.combo = 0;
      f.comboTimer = 0;
      f.bufferedAttack = null;
      f.attackBlocked = false;
      f.facing = i === 0 ? 1 : -1;
      f.pose = A.poseIdle(0, i);
      f.rig.root.rotation.x = 0;
    }
    if (!first) this.audio.playMusic('fight');
    this._updateHud(true);
  }

  _announceRound() {
    this.audio.sfx('countdown');
    callout(`ROUND ${this.round}`, { color: '#ffffff', time: 900 });
    this.after(0.62, () => { if (this.phase === 'intro') this.audio.sfx('go'); });
  }

  // ---------------------------------------------------------------- fixed step
  step(dt) {
    this.tick++;
    const frozen = this.hitstop > 0;

    if (this.hitstop > 0) this.hitstop -= dt;
    this.flashScreen = Math.max(0, this.flashScreen - dt * 3);

    if (this.slowmo > 0) {
      this.slowmo -= dt;
      this.engine.timeScale = 0.32;
      if (this.slowmo <= 0) this.engine.timeScale = 1;
    }

    this.stage.update(dt, this.tick / FPS);
    this.fx.update(dt);

    if (this.phase === 'intro') {
      this.phaseT += dt;
      if (this.phaseT > 0.55 && !this._fightCalled) {
        this._fightCalled = true;
        callout('FIGHT!', { color: '#ffb02e', time: 800 });
      }
      if (this.phaseT > 0.95) {
        this.phase = 'fight';
        this.phaseT = 0;
        this._fightCalled = false;
      }
    } else if (this.phase === 'fight') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (!frozen) {
        this._tickFighter(this.p1, this.p2, dt);
        this._tickFighter(this.p2, this.p1, dt);
        this._resolvePush(dt);
        this._updateProjectiles(dt);
        this._checkTimer();
      } else {
        // Hitstop freezes the world, not the player's fingers. Keep recording
        // presses so cancels and combos stay responsive through the freeze.
        this._bufferPlayerInput();
      }
    } else if (this.phase === 'roundEnd') {
      this.phaseT += dt;
      // Winner celebrates, loser stays down.
      if (this.phaseT > 1.5 && !this._roundAdvanced) {
        this._roundAdvanced = true;
        this._nextRound();
      }
    } else if (this.phase === 'matchEnd') {
      this.phaseT += dt;
    }

    if (!frozen) {
      this._updateAnimations(dt);
    }
    this._updateCamera(dt);
    this._updateHud();
  }

  render() { /* engine renders */ }

  // ------------------------------------------------------------------ fighters
  _tickFighter(f, opp, dt) {
    f.stateT += dt;
    if (f.invuln > 0) f.invuln -= dt;
    if (f.comboTimer > 0) { f.comboTimer -= dt; if (f.comboTimer <= 0) f.combo = 0; }
    if (f.hitCool > 0) f.hitCool -= dt;
    if (f.specialCd > 0) f.specialCd -= dt;

    if (f.state === 'ko') { f.koTime += dt; return; }

    const stunned = f.stun > 0;
    if (stunned) f.stun -= dt;

    // Facing follows the opponent unless mid-attack.
    if (f.state !== 'attack' && !stunned) {
      const want = opp.x >= f.x ? 1 : -1;
      if (Math.abs(opp.x - f.x) > 0.25) f.facing = want;
    }

    if (f.bufferedAttack && --f.bufferedAttack.ttl <= 0) f.bufferedAttack = null;

    const intent = this._readIntent(f, opp, dt);
    f.intent = intent;
    f.intentCrouch = !!intent.crouch && f.y <= 0.001;

    if (!stunned) this._applyIntent(f, opp, intent, dt);

    this._advanceAttack(f, opp, dt);
    this._physics(f, dt);

    // State bookkeeping when not attacking / not stunned
    if (!stunned && f.state !== 'attack' && f.state !== 'ko') {
      f.blocking = !!intent.block && f.y <= 0.001;
      if (f.y > 0.05) f.state = 'jump';
      else if (f.blocking) f.state = 'block';
      else if (f.intentCrouch) f.state = 'crouch';
      else if (Math.abs(f.vx) > 0.35) f.state = 'walk';
      else f.state = 'idle';
    } else {
      f.blocking = false;
    }
  }

  _readIntent(f, opp, dt) {
    const isHuman = this.opts.humanPlays && f.side === this.opts.playerSide;
    return isHuman ? this._playerIntent(f, opp) : this._aiIntent(f, opp, dt);
  }

  _playerIntent(f, opp) {
    const input = this.input;
    const facing = f.facing;
    const back = -facing;
    const dirX = input.x;
    const backPressed = dirX === back;
    const grounded = f.y <= 0.001;
    const canAct = f.state !== 'attack' && f.stun <= 0;
    const intent = {
      moveX: canAct ? dirX : 0,
      crouch: input.isDown('down') && grounded,
      jump: input.wasPressed('up') && grounded && canAct,
      block: backPressed && grounded,
      attack: null,
    };

    // Buffer presses even while locked (recovery, blockstun) so follow-ups and
    // special-cancels feel responsive instead of requiring frame-perfect input.
    const pressed = this._readAttackInput(f, grounded, intent.crouch);
    if (pressed) {
      f.bufferedAttack = { id: pressed, ttl: INPUT_BUFFER_FRAMES };
      if (canAct) intent.attack = pressed;
    }
    return intent;
  }

  /** Resolve the current button press into a move id (motions win over normals). */
  _readAttackInput(f, grounded, crouching) {
    const input = this.input;
    const facing = f.facing;
    const air = !grounded;
    const motionWindow = 360;

    if (input.wasPressed('punch')) {
      if (input.matchMotion([2, 3, 6], facing, motionWindow)) return 'projectile';
      if (input.matchMotion([6, 2, 3], facing, motionWindow)) return 'uppercut';
      return air ? 'airPunch' : 'jab';
    }
    if (input.wasPressed('kick')) {
      if (input.matchMotion([2, 1, 4], facing, motionWindow)) return 'rush';
      if (air) return 'airKick';
      return crouching ? 'sweep' : 'kick';
    }
    if (input.wasPressed('heavy')) {
      if (f.meter >= 100 && input.matchMotion([2, 3, 6, 2, 3, 6], facing, 520)) return 'super';
      if (input.matchMotion([4, 1, 2, 3, 6], facing, 420)) return 'dash';
      return 'strong';
    }
    if (input.wasPressed('special')) {
      // Accessibility shortcut: super when charged, otherwise a fireball.
      return f.meter >= 100 ? 'super' : 'projectile';
    }
    return null;
  }

  _aiIntent(f, opp, dt) {
    const diff = DIFFICULTY[clamp(this.opts.difficulty, 0, DIFFICULTY.length - 1)];
    const dist = Math.abs(opp.x - f.x);
    f.aiTimer -= dt;

    if (f.aiBlockT > 0) {
      f.aiBlockT -= dt;
      return { moveX: 0, crouch: Math.random() < 0.4, jump: false, block: true, attack: null };
    }

    if (f.aiTimer > 0) {
      // Hold the current plan between decisions, but stop walking into the opponent.
      const plan = f.aiAction;
      const intent = { moveX: 0, crouch: false, jump: false, block: false, attack: null };
      if (plan === 'approach') intent.moveX = f.facing;
      if (plan === 'retreat') intent.moveX = -f.facing;
      if (plan === 'crouch') intent.crouch = true;
      if (plan === 'block') intent.block = true;
      if (f.aiAttack) { intent.attack = f.aiAttack; f.aiAttack = null; }
      if (dist < 0.9 && plan === 'approach') intent.moveX = 0;
      // Reactive guard: if the opponent starts a move in range, sometimes block.
      if (opp.state === 'attack' && dist < 2.9 && Math.random() < diff.block * 0.16) {
        f.aiBlockT = rand(0.16, 0.34);
      }
      return intent;
    }

    f.aiTimer = diff.react * rand(0.65, 1.35);
    const intent = { moveX: 0, crouch: false, jump: false, block: false, attack: null };
    const r = Math.random();

    // Anti-air: an opponent hanging above you is a free uppercut.
    if (opp.y > 0.35 && dist < 2.4 && f.specialCd <= 0 && Math.random() < 0.55 + diff.react * 0.4) {
      f.aiAttack = 'uppercut';
      f.specialCd = 1.5;
      return intent;
    }

    // Punish: if the opponent is stuck in recovery, take the free hit.
    const oppMove = opp.state === 'attack' ? opp.attack : null;
    const oppRecovering = !!oppMove && opp.attackFrame > oppMove.startup + oppMove.active;
    if (oppRecovering && dist < 2.8) {
      f.aiAttack = dist < 1.9 ? 'strong' : 'dash';
      f.aiAction = 'hold';
      return intent;
    }
    const style = f.def.ai;
    const lowHp = f.hp / f.maxHp < 0.32;

    if (opp.state === 'attack' && dist < 3.1 && r < diff.block) {
      f.aiAction = 'block';
      intent.block = true;
      return intent;
    }

    if (f.meter >= 100 && dist < 4.5 && Math.random() < 0.45 * diff.special) {
      f.aiAction = 'approach';
      f.aiAttack = 'super';
      return intent;
    }

    if (dist > 3.4) {
      if (Math.random() < 0.26 * diff.special && f.specialCd <= 0) {
        f.aiAttack = 'projectile';
        f.specialCd = 1.6 + Math.random();
        f.aiAction = 'hold';
      } else {
        f.aiAction = 'approach';
      }
    } else if (dist > 1.65) {
      const roll = Math.random();
      if (roll < 0.22 * (1.4 - diff.aggression)) { f.aiAction = 'retreat'; }
      else if (roll < 0.5) { f.aiAction = 'approach'; }
      else if (roll < 0.72) { f.aiAttack = style === 'rushdown' ? 'kick' : 'strong'; f.aiAction = 'hold'; }
      else if (roll < 0.86 && f.specialCd <= 0) { f.aiAttack = 'dash'; f.specialCd = 2.2; f.aiAction = 'hold'; }
      else { f.aiAction = 'approach'; }
    } else {
      const roll = Math.random();
      if (roll < 0.34) { f.aiAttack = Math.random() < 0.5 ? 'jab' : 'kick'; }
      else if (roll < 0.52 && f.specialCd <= 0) { f.aiAttack = 'uppercut'; f.specialCd = 2.4; }
      else if (roll < 0.66) { f.aiAttack = 'strong'; }
      else if (roll < 0.76) { f.aiAttack = 'sweep'; }
      else if (roll < 0.84 && f.specialCd <= 0) { f.aiAttack = 'rush'; f.specialCd = 2.6; }
      else if (roll < 0.9) { f.aiBlockT = rand(0.18, 0.4); }
      else if (roll < 0.95 && !lowHp) { f.aiAction = 'retreat'; }
      else { f.aiAction = 'crouch'; }
    }
    return intent;
  }

  _applyIntent(f, opp, intent, dt) {
    const speed = f.def.mods.walkSpeed;
    if (f.state === 'attack') {
      // Attacks keep their own momentum, but a connected hit can be cancelled
      // into a special (the core of every Street Fighter combo).
      this._trySpecialCancel(f);
      return;
    }

    if (intent.jump && f.y <= 0.001) {
      f.vy = f.def.mods.jumpPower;
      f.y = 0.01;
      this.audio.sfx('jump');
    }

    const target = (intent.block && f.y <= 0.001 ? 0 : intent.moveX) * speed;
    const accel = f.y > 0.001 ? 3.2 : 14;
    f.vx = damp(f.vx, target, accel, dt);

    // A fresh press wins; otherwise a press buffered during recovery is used.
    const wanted = intent.attack || (f.bufferedAttack && f.bufferedAttack.ttl > 0 ? f.bufferedAttack.id : null);
    if (!wanted) return;
    const move = f.def.moveset[wanted];
    if (!move) return;
    if (move.superMove && f.meter < 100) return;
    if (move.air && f.y <= 0.05) return;
    if (!move.air && f.y > 0.05) return;
    this._startAttack(f, wanted, move);
    f.bufferedAttack = null;
  }

  /** Record a press while the simulation is frozen (hitstop). */
  _bufferPlayerInput() {
    if (!this.opts.humanPlays) return;
    const player = this.opts.playerSide === 0 ? this.p1 : this.p2;
    if (!player || player.state === 'ko') return;
    const pressed = this._readAttackInput(player, player.y <= 0.001, player.intentCrouch);
    if (pressed) player.bufferedAttack = { id: pressed, ttl: INPUT_BUFFER_FRAMES };
  }

  /** Normal -> special/super cancel. Only legal once the normal has connected. */
  _trySpecialCancel(f) {
    const current = f.attack;
    const buffer = f.bufferedAttack;
    if (!current || current.superMove || current.air) return;
    if (!buffer || buffer.ttl <= 0) return;
    if (f.hitCount <= 0 && !f.attackBlocked) return;
    if (f.attackFrame <= current.startup) return;
    const next = f.def.moveset[buffer.id];
    if (!next || !(next.special || next.superMove)) return;
    if (next.superMove && f.meter < 100) return;
    this._startAttack(f, buffer.id, next);
    f.bufferedAttack = null;
  }

  _startAttack(f, moveId, move) {
    f.state = 'attack';
    f.attack = move;
    f.moveId = moveId;
    f.attackFrame = 0;
    f.hitCount = 0;
    f.hitCool = 0;
    f.attackBlocked = false;
    f.stateT = 0;
    if (move.superMove) {
      f.meter = 0;
      this._startSuper(f);
    } else {
      this.audio.sfx(move.special ? move.sfx : 'whiff');
    }
    if (move.air) this.audio.sfx('whiff');
  }

  _advanceAttack(f, opp, dt) {
    const move = f.attack;
    if (!move) return;
    f.attackFrame++;
    const f0 = f.attackFrame;
    const total = move.startup + move.active + move.recovery;

    if (move.advance) {
      const perFrame = move.advance / Math.max(1, move.startup + move.active);
      f.x += f.facing * perFrame;
    }

    if (f0 === move.startup + 1 && move.projectile) this._spawnProjectile(f, move);

    if (f0 > move.startup && f0 <= move.startup + move.active) {
      const maxHits = move.hits || 1;
      if (f.hitCount < maxHits && f.hitCool <= 0 && this._hits(f, opp, move)) {
        this._applyHit(f, opp, move);
        f.hitCount++;
        f.hitCool = 6;
      }
    }

    if (f0 >= total) {
      f.attack = null;
      f.moveId = null;
      f.state = f.y > 0.05 ? 'jump' : 'idle';
      f.stateT = 0;
      // Small landing lag keeps whiffed heavies punishable.
    }
  }

  _hits(attacker, defender, move) {
    if (defender.state === 'ko' || defender.invuln > 0) return false;
    const dx = Math.abs(attacker.x - defender.x);
    if (dx > move.reach + 0.45) return false;
    if (Math.abs(attacker.z - defender.z) > 0.75) return false;
    const height = defender.intentCrouch ? 1.1 : 1.78;
    const bottom = defender.y;
    const top = defender.y + height;
    return !(move.yMax < bottom || move.yMin > top);
  }

  _applyHit(attacker, defender, move) {
    const blocked = defender.blocking &&
      !(move.level === 'low' && !defender.intentCrouch) &&
      !(move.level === 'overhead' && defender.intentCrouch) &&
      move.level !== 'throw';

    const midY = defender.y + (defender.intentCrouch ? 0.7 : 1.25);
    const impact = new THREE.Vector3(defender.x - Math.sign(defender.x - attacker.x) * 0.25, midY, 0.25);
    const diff = DIFFICULTY[clamp(this.opts.difficulty, 0, DIFFICULTY.length - 1)];
    const isCpu = attacker.side !== this.opts.playerSide;

    if (blocked) {
      const chip = move.special || move.superMove ? Math.max(1, Math.round(move.damage * 0.1)) : 0;
      defender.hp = Math.max(0, defender.hp - chip);
      defender.stun = move.blockstun / FPS;
      defender.vx = attacker.facing * move.pushBlock;
      defender.meter = Math.min(100, defender.meter + 3);
      attacker.meter = Math.min(100, attacker.meter + move.meter * 0.35);
      this.audio.sfx('block');
      this.fx.burst(impact, '#bfe6ff', { count: 6, power: 3.2, size: 0.8, life: 0.22 });
      this.fx.shock(impact, '#bfe6ff', { scale: 0.5, life: 0.2 });
      attacker.attackBlocked = true;
      this.hitstop = 0.045;
      this.engine.shake(0.09, 0.1);
      if (chip > 0) this.flashScreen = 0.4;
      this._updateHud(true);
      return;
    }

    // Counter-hit: catching the opponent during startup hits harder and stuns longer.
    const counterHit = defender.state === 'attack' && defender.attack &&
      defender.attackFrame <= defender.attack.startup;
    // Damage scaling keeps long strings from deleting a health bar.
    const scaling = COMBO_SCALING[Math.min(COMBO_SCALING.length - 1, attacker.combo)];
    const raw = move.damage * (isCpu ? diff.dmg : 1) * scaling * (counterHit ? 1.15 : 1) / defender.def.mods.defenseMul;
    const dmg = Math.max(1, Math.round(raw));
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.stun = (move.hitstun / FPS) * (counterHit ? 1.3 : 1) * (defender.def.ai === 'boss' ? 0.92 : 1);
    defender.vx = attacker.facing * move.knockback;
    defender.rig.setFlash(1);
    attacker.meter = Math.min(100, attacker.meter + move.meter);
    defender.meter = Math.min(100, defender.meter + move.meter * 0.55);
    attacker.damageDealt += dmg;
    attacker.totalHits++;
    if (counterHit) {
      attacker.counters++;
      if (attacker.side === this.opts.playerSide) {
        callout('COUNTER!', { color: '#ffd166', small: true, time: 700 });
      }
    }

    if (move.launches || move.knockdown) {
      defender.vy = move.launches ? 7.2 : 4.4;
      defender.y = Math.max(defender.y, 0.02);
      defender.state = 'hit';
      defender.stun = 0.9;
    } else if (defender.hp <= 0) {
      // handled below
    }

    attacker.combo++;
    attacker.comboTimer = 1.1;
    if (attacker.side === this.opts.playerSide && this.opts.humanPlays) comboBadge(attacker.combo);
    this.audio.sfx(move.superMove ? 'super' : move.sfx === 'heavy' ? 'heavy' : 'hit');
    this.fx.burst(impact, move.superMove ? '#ff2e93' : '#ffd166', { count: move.superMove ? 26 : 12, power: move.superMove ? 9 : 5.5, size: move.superMove ? 1.5 : 1, life: 0.5 });
    this.fx.shock(impact, move.superMove ? '#ff2e93' : '#fff3c4', { scale: move.superMove ? 1.7 : 1, life: 0.28 });
    this.hitstop = (move.superMove ? 0.16 : move.damage > 10 ? 0.085 : 0.055) + (counterHit ? 0.03 : 0);
    this.engine.shake(move.superMove ? 0.55 : move.damage > 10 ? 0.32 : 0.16, 0.2);
    this.flashScreen = move.superMove ? 1 : 0.55;

    if (defender.hp <= 0) {
      this._ko(defender, attacker);
    }
    this._updateHud(true);
  }

  _updateProjectiles(dt) {
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      const target = pr.owner === this.p1 ? this.p2 : this.p1;
      // Slight homing keeps fireball interactions readable.
      pr.x += pr.vx * dt;
      pr.life -= dt;
      const mesh = pr.mesh;
      mesh.position.set(pr.x, pr.y + Math.sin(pr.life * 22) * 0.05, pr.z);
      mesh.rotation.y += dt * 6;
      mesh.rotation.z += dt * 3;

      const hit = !target.ko && Math.abs(pr.x - target.x) < pr.radius + 0.5 &&
        pr.y > target.y - 0.2 && pr.y < target.y + (target.intentCrouch ? 1.15 : 1.9) &&
        Math.abs(pr.z - target.z) < 0.9;
      if (hit) {
        this._applyProjectileHit(pr, target);
        pr.dead = true;
        this.scene.remove(mesh);
        continue;
      }
      if (pr.x < -STAGE_HALF - 2 || pr.x > STAGE_HALF + 2 || pr.life <= 0) {
        pr.dead = true;
        this.scene.remove(mesh);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  _spawnProjectile(f, move) {
    const spec = move.projectile;
    const isSuper = !!move.superMove;
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(spec.radius, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.color), toneMapped: false }),
    );
    core.material.color.multiplyScalar(1.5);
    group.add(core);
    const halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(spec.radius * 1.7, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.color), transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false }),
    );
    group.add(halo);
    const light = new THREE.PointLight(spec.color, isSuper ? 40 : 14, isSuper ? 20 : 9, 2);
    group.add(light);
    group.position.set(f.x + f.facing * 0.9, f.y + 1.15, 0.15);
    this.scene.add(group);

    this.projectiles.push({
      mesh: group, core,
      owner: f, x: group.position.x, y: group.position.y, z: 0.15,
      vx: f.facing * spec.speed,
      radius: spec.radius,
      life: spec.life,
      damage: spec.damage * (f.side !== this.opts.playerSide ? DIFFICULTY[clamp(this.opts.difficulty, 0, 3)].dmg : 1) / 1,
      color: spec.color,
      move,
      isSuper,
    });
    this.audio.sfx(isSuper ? 'super' : 'fireball');
  }

  _applyProjectileHit(pr, target) {
    const attacker = pr.owner;
    const blocked = target.blocking;
    const dmg = Math.max(1, Math.round(pr.damage * (blocked ? 0.25 : 1) / target.def.mods.defenseMul));
    target.hp = Math.max(0, target.hp - dmg);
    target.stun = blocked ? 0.16 : pr.isSuper ? 1.1 : 0.34;
    target.vx = Math.sign(pr.vx) * (pr.isSuper ? 7 : 3.4);
    if (!blocked && pr.isSuper) { target.vy = 5.5; target.y = Math.max(target.y, 0.02); }
    target.rig.setFlash(1);
    attacker.meter = Math.min(100, attacker.meter + 4);
    target.meter = Math.min(100, target.meter + 6);
    attacker.damageDealt += dmg;
    this.audio.sfx(blocked ? 'block' : pr.isSuper ? 'super' : 'hit');
    this.fx.burst(new THREE.Vector3(pr.x, pr.y, pr.z), pr.color, { count: pr.isSuper ? 30 : 16, power: pr.isSuper ? 10 : 6, size: pr.isSuper ? 1.8 : 1.1, life: 0.55 });
    this.fx.shock(new THREE.Vector3(pr.x, pr.y, pr.z), pr.color, { scale: pr.isSuper ? 2.2 : 1.2, life: 0.3 });
    this.hitstop = pr.isSuper ? 0.16 : 0.07;
    this.engine.shake(pr.isSuper ? 0.6 : 0.24, 0.22);
    this.flashScreen = pr.isSuper ? 1 : 0.5;
    if (target.hp <= 0) this._ko(target, attacker);
    this._updateHud(true);
  }

  _startSuper(f) {
    const opp = f === this.p1 ? this.p2 : this.p1;
    this.camFocus = { fighter: f, t: 1.1 };
    this.slowmo = 0.55;
    this.flashScreen = 1;
    this.engine.shake(0.4, 0.4);
    this.audio.sfx('super');
    callout(f.def.moveset.super.name.toUpperCase(), { color: f.def.moves.super.color, small: true, time: 1300 });
    opp.invuln = Math.max(opp.invuln, 0);
  }

  _physics(f, dt) {
    if (f.state === 'ko') {
      f.vx = damp(f.vx, 0, 6, dt);
      f.x += f.vx * dt;
      f.x = clamp(f.x, -STAGE_HALF, STAGE_HALF);
      return;
    }
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      if (f.vy < -3) {
        this.fx.burst(new THREE.Vector3(f.x, 0.08, f.z), '#8fa6c8', { count: 5, power: 2.2, size: 0.6, life: 0.25 });
        if (f.state === 'jump') f.state = 'idle';
      }
      f.y = 0;
      f.vy = 0;
    }
    f.x += f.vx * dt;
    f.x = clamp(f.x, -STAGE_HALF, STAGE_HALF);
    f.vx = damp(f.vx, 0, f.y > 0 ? 1.2 : 8, dt);
  }

  _resolvePush(dt) {
    const a = this.p1, b = this.p2;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    const min = 0.82;
    if (dist < min && dist > 0.001) {
      const push = (min - dist) / 2;
      const dir = Math.sign(dx) || 1;
      a.x -= dir * push;
      b.x += dir * push;
      a.x = clamp(a.x, -STAGE_HALF, STAGE_HALF);
      b.x = clamp(b.x, -STAGE_HALF, STAGE_HALF);
    }
  }

  _checkTimer() {
    if (this.timeLeft > 0 || this.phase !== 'fight') return;
    const a = this.p1.hp / this.p1.maxHp;
    const b = this.p2.hp / this.p2.maxHp;
    if (Math.abs(a - b) < 0.001) this._endRound(-1);
    else this._endRound(a > b ? 0 : 1, true);
  }

  _ko(loser, winner) {
    if (this.phase !== 'fight') return;
    loser.state = 'ko';
    loser.koTime = 0;
    loser.attack = null;
    loser.stun = 0;
    loser.rig.setFlash(0.6);
    this.slowmo = 1.3;
    this.engine.shake(0.6, 0.5);
    this.audio.sfx('ko');
    this.fx.burst(new THREE.Vector3(loser.x, 1.2, 0), '#ff2e93', { count: 34, power: 11, size: 1.7, life: 0.8 });
    callout('K.O.', { color: '#ff2e93', time: 1400 });
    this._endRound(winner.side);
  }

  _endRound(winnerSide, timeUp = false) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this._roundAdvanced = false;
    if (timeUp) {
      callout('TIME UP', { color: '#ffb02e', time: 1200 });
      this.audio.sfx('countdown');
    }
    if (winnerSide >= 0) {
      this.wins[winnerSide]++;
      const winner = winnerSide === 0 ? this.p1 : this.p2;
      if (winner.state !== 'ko') {
        winner.state = 'win';
        winner.stateT = 0;
      }
      if (!timeUp && winner.hp === winner.maxHp) {
        this.after(0.5, () => callout('PERFECT!', { color: '#7dff6b', small: true, time: 1000 }));
      }
    }
    this._updateHud(true);
  }

  _nextRound() {
    const need = this.opts.roundsToWin;
    const decided = this.wins[0] >= need || this.wins[1] >= need;
    if (decided) {
      this._endMatch();
      return;
    }
    this.round++;
    this._fightCalled = false;
    this._resetRound();
    this._announceRound();
  }

  _endMatch() {
    this.phase = 'matchEnd';
    this.phaseT = 0;
    this.finished = true;
    const winnerSide = this.wins[0] > this.wins[1] ? 0 : 1;
    const winner = winnerSide === 0 ? this.p1 : this.p2;
    if (winner.state !== 'ko') winner.state = 'win';
    this.audio.stopMusic();
    this.audio.sfx(winnerSide === this.opts.playerSide ? 'win' : 'lose');
    callout(winnerSide === this.opts.playerSide ? 'YOU WIN' : 'YOU LOSE', {
      color: winnerSide === this.opts.playerSide ? '#7dff6b' : '#ff5b6e',
      time: 1600,
    });
    const result = {
      winnerSide,
      playerWon: winnerSide === this.opts.playerSide,
      wins: [...this.wins],
      p1: this.p1.def.id,
      p2: this.p2.def.id,
      winner: winner.def.id,
      rounds: this.round,
      stats: {
        damageDealt: this.p1.damageDealt,
        maxCombo: this.p1.combo,
        hits: this.p1.totalHits,
      },
    };
    this.after(1.9, () => this.opts.onEnd?.(result));
  }

  // ------------------------------------------------------------------ visuals
  _updateAnimations(dt) {
    for (const f of [this.p1, this.p2]) {
      f.animT += dt;
      const target = this._poseFor(f);
      const rate = f.state === 'attack' ? 34 : f.state === 'hit' ? 26 : 16;
      f.pose = A.blendPoses(f.pose, target, 1 - Math.exp(-rate * dt));
      f.rig.facingYaw = f.facing * Math.PI / 2;
      A.applyPose(f.rig, f.pose);
      f.rig.root.position.set(f.x, Math.max(0, f.y), f.z);
      // A little forward lean weight when running.
      f.rig.root.rotation.z = 0;
      f.rig.update(dt);
      f.rig.setGlow(f.meter >= 100);
    }
  }

  _poseFor(f) {
    const t = f.animT;
    switch (f.state) {
      case 'walk': {
        const forward = Math.sign(f.vx) === f.facing ? 1 : -1;
        return A.poseWalk(t, forward, Math.abs(f.vx) / Math.max(1, f.def.mods.walkSpeed));
      }
      case 'crouch': return A.poseCrouch(t);
      case 'block': return A.poseBlock(t);
      case 'jump': return A.poseJump(t, f.vy > 0);
      case 'hit': return A.poseHit(1 - clamp(f.stun / 0.35, 0, 1), { heavy: f.stun > 0.5 });
      case 'ko': return A.poseKO(f.koTime);
      case 'win': return A.poseVictory(t);
      case 'attack': {
        const move = f.attack;
        if (!move) return A.poseIdle(t);
        const total = move.startup + move.active + move.recovery;
        const p = clamp(f.attackFrame / total, 0, 1);
        switch (move.anim) {
          case 'punch': return A.posePunch(p, { rear: false });
          case 'punchHeavy': return A.posePunch(p, { heavy: true, rear: true });
          case 'punchAir': return A.posePunch(p, { air: true });
          case 'kick': return A.poseKick(p, {});
          case 'kickLow': return A.poseKick(p, { low: true });
          case 'kickAir': return A.poseKick(p, { air: true });
          case 'uppercut': return A.poseUppercut(p);
          case 'fireball': return A.poseFireball(p);
          case 'dashStrike': return A.poseDashStrike(p);
          case 'spinKick': {
            const pose = A.poseKick(p, { spin: true });
            pose.spin = -Math.PI * 2 * A.easeInOut(clamp(p * 1.4, 0, 1));
            return pose;
          }
          case 'super': {
            const charge = A.poseCharge(p);
            const fire = A.poseFireball(p);
            return A.blendPoses(charge, fire, A.easeOut(clamp((p - 0.35) / 0.3, 0, 1)));
          }
          default: return A.poseIdle(t);
        }
      }
      default: return A.poseIdle(t, f.side);
    }
  }

  _updateCamera(dt) {
    const a = this.p1, b = this.p2;
    const midX = (a.x + b.x) / 2;
    const sep = Math.abs(a.x - b.x);
    let dist = 5.6 + sep * 0.36;
    let height = 2.35 + Math.max(a.y, b.y) * 0.28;
    let lookX = midX * 0.55;

    if (this.camFocus && this.camFocus.t > 0) {
      this.camFocus.t -= dt;
      const f = this.camFocus.fighter;
      const k = clamp(this.camFocus.t / 1.1, 0, 1);
      dist = lerp(dist, 3.4, k * 0.7);
      height = lerp(height, 1.85, k * 0.7);
      lookX = lerp(lookX, f.x * 0.85, k * 0.8);
    }
    if (this.phase === 'matchEnd' || this.phase === 'roundEnd') {
      dist += 1.2;
      height += 0.3;
    }

    this.camera.position.lerp(this._camTarget.set(lookX, height, dist), 1 - Math.exp(-5 * dt));
    this.camera.lookAt(this._camLook.set(lookX * 0.9, 1.15 + Math.max(a.y, b.y) * 0.2, 0));
  }

  // ---------------------------------------------------------------------- HUD
  _buildHud() {
    const pips = (n) => Array.from({ length: n }, () => '<i class="round-pip"></i>').join('');
    const plate = (side, f, tag) => `
      <div class="fighter-plate ${side}">
        <div class="name-row"><span class="tag">${tag}</span><span>${esc(f.def.name)}</span></div>
        <div class="health-shell"><div class="health-damage"></div><div class="health-fill"></div></div>
        <div class="meter-shell"><div class="meter-fill"></div></div>
        <div class="round-pips">${pips(this.opts.roundsToWin)}</div>
      </div>`;
    setHud(`
      <div class="hud-top">
        <div class="hud-row">
          ${plate('left', this.p1, this.opts.humanPlays ? 'P1' : 'CPU')}
          <div class="hud-clock">
            <div class="time">${Math.ceil(this.timeLeft)}</div>
            <div class="label">${esc(this.opts.title)}</div>
          </div>
          ${plate('right', this.p2, 'CPU')}
        </div>
      </div>
      <div class="combo"></div>
      <div class="hud-bottom">
        <div class="hintbar">
          <span class="hint"><kbd>A</kbd><kbd>D</kbd> move</span>
          <span class="hint"><kbd>W</kbd> jump</span>
          <span class="hint"><kbd>J</kbd> punch</span>
          <span class="hint"><kbd>K</kbd> kick</span>
          <span class="hint"><kbd>L</kbd> heavy</span>
          <span class="hint"><kbd>I</kbd> special</span>
          <span class="hint"><kbd>ESC</kbd> pause</span>
        </div>
        <div>${esc(this.stageDef.name)}</div>
      </div>
      <div id="flash" style="position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;mix-blend-mode:screen"></div>
    `);
    this.hud = {
      fills: Array.from(document.querySelectorAll('.health-fill')),
      damages: Array.from(document.querySelectorAll('.health-damage')),
      meters: Array.from(document.querySelectorAll('.meter-fill')),
      pips: [Array.from(document.querySelectorAll('.fighter-plate.left .round-pip')), Array.from(document.querySelectorAll('.fighter-plate.right .round-pip'))],
      time: document.querySelector('.hud-clock .time'),
      flash: document.getElementById('flash'),
    };
    this._lastHud = {};
  }

  _updateHud(force = false) {
    if (!this.hud) return;
    const fighters = [this.p1, this.p2];
    fighters.forEach((f, i) => {
      const pct = clamp(f.hp / f.maxHp, 0, 1) * 100;
      const key = `hp${i}`;
      if (force || this._lastHud[key] !== pct) {
        const fill = this.hud.fills[i];
        const dmg = this.hud.damages[i];
        if (fill) {
          fill.style.width = `${pct}%`;
          fill.classList.toggle('low', pct <= 45 && pct > 22);
          fill.classList.toggle('critical', pct <= 22);
        }
        if (dmg) dmg.style.width = `${pct}%`;
        this._lastHud[key] = pct;
      }
      const meter = Math.round(f.meter);
      const mkey = `meter${i}`;
      if (force || this._lastHud[mkey] !== meter) {
        const el = this.hud.meters[i];
        if (el) {
          el.style.width = `${meter}%`;
          el.classList.toggle('full', meter >= 100);
        }
        this._lastHud[mkey] = meter;
      }
    });
    const secs = Math.ceil(this.timeLeft);
    if (force || this._lastHud.time !== secs) {
      if (this.hud.time) {
        this.hud.time.textContent = secs;
        this.hud.time.classList.toggle('urgent', secs <= 10);
      }
      this._lastHud.time = secs;
    }
    const wkey = `${this.wins[0]}${this.wins[1]}`;
    if (force || this._lastHud.wins !== wkey) {
      for (let side = 0; side < 2; side++) {
        this.hud.pips[side].forEach((pip, i) => pip.classList.toggle('won', i < this.wins[side]));
      }
      this._lastHud.wins = wkey;
    }
    if (this.hud.flash) this.hud.flash.style.opacity = String(this.flashScreen * 0.55);
  }

}

export default FighterGame;
