import * as THREE from 'three';
import { buildStreet } from '../render/stages.js';
import { buildCharacter } from '../render/character.js';
import * as A from '../render/anim.js';
import { FX } from '../render/fx.js';
import { fighterById } from '../data/fighters.js';
import { clamp, damp, rand } from '../core/engine.js';
import { setHud, callout, toast } from '../core/ui.js';
import { Game } from '../core/game.js';

const LANE_MIN = -3.4;
const LANE_MAX = 1.2;
const X_MIN = -13;
const X_MAX = 13;

const ENEMY_TYPES = {
  thug: {
    hp: 34, speed: 2.7, damage: 6, reach: 1.25, score: 100, build: 'normal', hair: 'flat',
    colors: { skin: '#c99b74', primary: '#39435a', secondary: '#22283a', accent: '#8a94ad', hair: '#1c202b' },
    gloves: true, boots: true, pants: true,
  },
  knife: {
    hp: 26, speed: 3.5, damage: 9, reach: 1.55, score: 150, build: 'slim', hair: 'ponytail',
    colors: { skin: '#d2a37a', primary: '#7a1f2a', secondary: '#2b2b33', accent: '#ff2e93', hair: '#2b2b33' },
    gloves: false, boots: true, pants: true,
  },
  brute: {
    hp: 70, speed: 1.9, damage: 13, reach: 1.45, score: 250, build: 'heavy', hair: 'mohawk',
    colors: { skin: '#b98b63', primary: '#a35c1c', secondary: '#2b2b33', accent: '#ffb02e', hair: '#2b2b33' },
    gloves: true, boots: true, pants: true,
  },
  boss: {
    hp: 240, speed: 2.2, damage: 18, reach: 1.8, score: 1200, build: 'heavy', hair: 'flat',
    colors: { skin: '#c9a486', primary: '#4a0b66', secondary: '#141420', accent: '#b026ff', hair: '#22131f', glow: '#b026ff' },
    cape: true, capeColor: '#4a0b66', gloves: true, boots: true, pants: true, emblem: true,
  },
};

const PLAYER_MOVES = {
  jab: { startup: 4, active: 4, recovery: 8, damage: 7, reach: 1.5, knock: 0.9, anim: 'punch' },
  kick: { startup: 7, active: 5, recovery: 13, damage: 11, reach: 1.75, knock: 1.6, anim: 'kick' },
  heavy: { startup: 12, active: 5, recovery: 20, damage: 19, reach: 1.6, knock: 3.2, anim: 'punchHeavy' },
  special: { startup: 9, active: 8, recovery: 18, damage: 24, reach: 2.2, knock: 4.4, anim: 'spinKick' },
};

export class BrawlerGame extends Game {
  constructor(app, opts = {}) {
    super(app, opts);
    this.opts = { fighter: 'ryu', difficulty: 1, onEnd: null, ...opts };
    this.musicTrack = 'brawl';
    this.t = 0;
    this.phase = 'intro';
    this.wave = 0;
    this.maxWaves = 8;
    this.score = 0;
    this.enemies = [];
    this.pickups = [];
    this.waveTimer = 0;
    this.spawnQueue = [];
    this.finished = false;
    this.combo = 0;
    this.comboTimer = 0;
  }

  build() {
    this.stage = buildStreet();
    this.scene.add(this.stage.group);
    this.fx = new FX(this.scene, { max: 60 });

    this.def = fighterById(this.opts.fighter);
    this.rig = buildCharacter(this.def);
    this.scene.add(this.rig.root);
    this.player = {
      x: -1, z: -1, y: 0, vy: 0, vx: 0, facing: 1,
      hp: 120, maxHp: 120, state: 'idle', pose: A.poseIdle(0), animT: 0,
      attack: null, frame: 0, hasHit: false, stun: 0, invuln: 0,
      dodge: 0, dodgeCd: 0, walkT: 0,
    };
    this.camera = this.engine.camera;
    this.camera.position.set(0, 3.8, 9.6);
    this.camera.lookAt(0, 1.4, -1);

    this._buildHud();
    this._startWave(1);
    callout('STREET BRAWL', { color: '#7dff6b', time: 1300 });
  }

  _buildHud() {
    setHud(`
      <div class="hud-top">
        <div class="hud-row">
          <div class="fighter-plate" style="max-width:40%">
            <div class="name-row"><span class="tag">P1</span><span>${this.def.name}</span></div>
            <div class="health-shell"><div class="health-damage"></div><div class="health-fill"></div></div>
            <div class="meter-shell"><div class="meter-fill" style="width:0%"></div></div>
          </div>
          <div class="hud-clock"><div class="time" id="br-wave">1</div><div class="label">WAVE</div></div>
          <div class="stat-box" style="text-align:right"><div class="k">SCORE</div><div class="v" id="br-score">0</div></div>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hintbar">
          <span class="hint"><kbd>A</kbd><kbd>D</kbd> move</span>
          <span class="hint"><kbd>W</kbd><kbd>S</kbd> lane</span>
          <span class="hint"><kbd>J</kbd> punch</span>
          <span class="hint"><kbd>K</kbd> kick</span>
          <span class="hint"><kbd>L</kbd> heavy</span>
          <span class="hint"><kbd>SPACE</kbd> jump</span>
          <span class="hint"><kbd>SHIFT</kbd> dodge</span>
        </div>
        <div id="br-combo"></div>
      </div>
    `);
    this.hud = {
      fill: document.querySelector('.health-fill'),
      dmg: document.querySelector('.health-damage'),
      meter: document.querySelector('.meter-fill'),
      wave: document.getElementById('br-wave'),
      score: document.getElementById('br-score'),
      combo: document.getElementById('br-combo'),
    };
  }

  _startWave(n) {
    this.wave = n;
    const diff = 1 + this.opts.difficulty * 0.35 + n * 0.06;
    const isBoss = n === this.maxWaves;
    const count = isBoss ? 3 : Math.min(6, 2 + Math.floor(n / 2));
    this.spawnQueue = [];
    for (let i = 0; i < count; i++) {
      const type = isBoss && i === 0 ? 'boss' : n >= 4 && i % 3 === 2 ? 'brute' : n >= 2 && i % 3 === 1 ? 'knife' : 'thug';
      this.spawnQueue.push({ type, delay: 0.35 + i * 0.42, diff });
    }
    this.waveTimer = 0;
    this.hud.wave.textContent = `${n}`;
    callout(isBoss ? 'BOSS' : `WAVE ${n}`, { color: isBoss ? '#b026ff' : '#7dff6b', time: 1100 });
  }

  _spawnEnemy(type, diff) {
    const t = ENEMY_TYPES[type] || ENEMY_TYPES.thug;
    const rig = buildCharacter({ id: type, ...t });
    this.scene.add(rig.root);
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = clamp(this.player.x + side * rand(9, 12), X_MIN, X_MAX);
    const z = rand(LANE_MIN + 0.4, LANE_MAX - 0.4);
    const hp = Math.round(t.hp * (type === 'boss' ? 1 : 0.9 + diff * 0.18));
    const enemy = {
      type, rig, x, z, y: 0, vx: 0, facing: side > 0 ? -1 : 1,
      hp, maxHp: hp, state: 'walk', pose: A.poseIdle(0), animT: Math.random() * 3,
      attack: null, frame: 0, hasHit: false, stun: 0,
      damage: Math.round(t.damage * diff), reach: t.reach, speed: t.speed * (0.9 + diff * 0.06),
      thinkT: rand(0.2, 0.8), attackCd: rand(0.3, 1.2), score: t.score,
      windup: 0, charge: 0, boss: type === 'boss',
    };
    if (enemy.boss) rig.root.scale.multiplyScalar(1.12);
    this.enemies.push(enemy);
    this.fx.burst(new THREE.Vector3(x, 1, z), '#7dff6b', { count: 8, power: 3, size: 0.7, life: 0.3 });
  }

  step(dt) {
    this.t += dt;
    this.stage.update(dt, this.t);
    this.fx.update(dt);

    if (this.phase === 'intro') {
      this.waveTimer += dt;
      if (this.waveTimer > 1) this.phase = 'fight';
    } else if (this.phase === 'fight') {
      this._tickPlayer(dt);
      this._tickSpawns(dt);
      this._tickEnemies(dt);
      this._tickPickups(dt);
      this._checkWave(dt);
    }

    this._animate(dt);
    this._updateCamera(dt);
    this._updateHud();

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; }
    }
  }

  _tickSpawns(dt) {
    if (!this.spawnQueue.length) return;
    this.waveTimer += dt;
    while (this.spawnQueue.length && this.spawnQueue[0].delay <= this.waveTimer) {
      const s = this.spawnQueue.shift();
      this._spawnEnemy(s.type, s.diff);
    }
  }

  _tickPlayer(dt) {
    const p = this.player;
    const input = this.input;
    p.animT += dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.dodge > 0) p.dodge -= dt;
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (p.stun > 0) { p.stun -= dt; p.state = 'hit'; }
    else if (p.attack) {
      p.frame++;
      const m = p.attack;
      const total = m.startup + m.active + m.recovery;
      if (p.frame > m.startup && p.frame <= m.startup + m.active) {
        this._playerHitCheck(m);
      }
      if (p.frame >= total) {
        p.attack = null;
        p.state = 'idle';
      }
    } else if (p.dodge > 0) {
      // Backstep: committed movement with invulnerability frames.
      p.x = clamp(p.x + p.vx * dt, X_MIN, X_MAX);
      p.state = 'walk';
    } else {
      const moveX = input.x;
      const moveZ = input.y;
      const speed = 5.4;

      if (input.wasPressed('drift') && p.dodgeCd <= 0) {
        p.dodge = 0.26;
        p.dodgeCd = 0.9;
        p.invuln = 0.3;
        p.vx = -p.facing * 11;
        p.state = 'walk';
        this.audio.sfx('dash');
        this.fx.burst(new THREE.Vector3(p.x, 0.4, p.z), '#22e6ff', { count: 6, power: 2.4, size: 0.7, life: 0.25 });
        return;
      }
      p.vx = damp(p.vx, moveX * speed, 14, dt);
      p.x = clamp(p.x + p.vx * dt, X_MIN, X_MAX);
      p.z = clamp(p.z + moveZ * speed * 0.7 * dt, LANE_MIN, LANE_MAX);
      if (moveX !== 0) p.facing = moveX > 0 ? 1 : -1;
      if (input.wasPressed('action') && p.y <= 0.001) { p.vy = 6.4; p.y = 0.02; this.audio.sfx('jump'); }
      p.y += p.vy * dt;
      if (p.y > 0) p.vy -= 22 * dt; else { p.y = 0; p.vy = 0; }
      p.state = p.y > 0.02 ? 'jump' : Math.abs(p.vx) > 0.5 ? 'walk' : 'idle';
      if (Math.random() < 0.02) p.walkT = p.animT;

      const start = (key, move) => {
        if (!input.wasPressed(key)) return false;
        p.attack = PLAYER_MOVES[move];
        p.frame = 0;
        p.hasHit = false;
        p.state = 'attack';
        this.audio.sfx(move === 'heavy' ? 'heavy' : 'whiff');
        return true;
      };
      if (!start('punch', 'jab')) {
        if (!start('kick', 'kick')) {
          if (!start('heavy', 'heavy')) start('special', 'special');
        }
      }
    }

    if (p.state === 'attack' && p.attack) {
      // Face the nearest enemy while attacking.
      const near = this._nearestEnemy();
      if (near) p.facing = near.x >= p.x ? 1 : -1;
    }
  }

  _nearestEnemy() {
    let best = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.player.x, (e.z - this.player.z) * 2);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  _playerHitCheck(move) {
    const p = this.player;
    if (p.hasHit) return;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = (e.x - p.x) * p.facing;
      if (dx < -0.3 || dx > move.reach) continue;
      if (Math.abs(e.z - p.z) > 1.05) continue;
      p.hasHit = true;
      // Later hits in a string do less damage, so mashing is not optimal.
      const scaling = Math.max(0.55, 1 - this.combo * 0.06);
      const dmg = Math.round(move.damage * this.def.mods.powerMul * scaling);
      e.hp -= dmg;
      if (e.boss && !e.enraged && e.hp <= e.maxHp * 0.5) {
        e.enraged = true;
        e.speed *= 1.3;
        e.damage = Math.round(e.damage * 1.2);
        e.rig.setFlash(1);
        callout('BERSERK', { color: '#ff2e93', time: 1000 });
        this.audio.sfx('super');
        this.engine.shake(0.4, 0.3);
      }
      e.stun = 0.34;
      e.attack = null;
      e.rig.setFlash(1);
      e.vx = p.facing * move.knock;
      e.state = 'hit';
      this.combo++;
      this.comboTimer = 1.4;
      this.audio.sfx(dmg > 16 ? 'heavy' : 'hit');
      this.fx.burst(new THREE.Vector3(e.x, 1.2, e.z), '#ffd166', { count: 10, power: 4.5, size: 1, life: 0.4 });
      this.fx.shock(new THREE.Vector3(e.x, 0.1, e.z), '#ffd166', { scale: 0.8, life: 0.24 });
      this.engine.shake(dmg > 16 ? 0.28 : 0.14, 0.16);
      if (e.hp <= 0) this._killEnemy(e);
      break;
    }
  }

  _killEnemy(e) {
    e.state = 'ko';
    e.koTime = 0;
    this.score += e.score + Math.min(500, this.combo * 10);
    e.rig.setFlash(0.8);
    this.fx.burst(new THREE.Vector3(e.x, 1.1, e.z), e.boss ? '#b026ff' : '#ff2e93', { count: e.boss ? 40 : 18, power: e.boss ? 10 : 6, size: e.boss ? 1.8 : 1.2, life: 0.7 });
    this.audio.sfx(e.boss ? 'ko' : 'heavy');
    this.engine.shake(e.boss ? 0.6 : 0.2, 0.3);
    if (Math.random() < (e.boss ? 1 : 0.22)) this._dropPickup(e.x, e.z);
  }

  _dropPickup(x, z) {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({ color: '#7dff6b', emissive: new THREE.Color('#7dff6b'), emissiveIntensity: 0.9 }),
    );
    mesh.position.set(x, 0.5, z);
    this.scene.add(mesh);
    this.pickups.push({ mesh, x, z, life: 14 });
  }

  _tickPickups(dt) {
    for (const p of this.pickups) {
      p.life -= dt;
      p.mesh.rotation.y += dt * 3;
      p.mesh.position.y = 0.5 + Math.sin(this.t * 3) * 0.12;
      if (Math.hypot(p.x - this.player.x, (p.z - this.player.z) * 1.6) < 1.1) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
        p.life = 0;
        this.audio.sfx('coin');
        toast('+28 HP', 800);
      }
    }
    for (const p of this.pickups) if (p.life <= 0) this.scene.remove(p.mesh);
    this.pickups = this.pickups.filter((p) => p.life > 0);
  }

  _tickEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      e.animT += dt;
      if (e.hp <= 0) { e.koTime = (e.koTime || 0) + dt; continue; }
      if (e.stun > 0) {
        e.stun -= dt;
        e.x += e.vx * dt;
        e.vx = damp(e.vx, 0, 8, dt);
        continue;
      }
      if (e.attack) {
        e.frame++;
        const total = e.frame;
        const windupFrames = e.boss ? 22 : 15;
        if (total === windupFrames) {
          // Strike
          const dx = (p.x - e.x) * e.facing;
          if (dx > -0.4 && dx < e.reach && Math.abs(p.z - e.z) < 1.1 && p.invuln <= 0) {
            this._hurtPlayer(e.damage);
          }
          this.audio.sfx('whiff');
        }
        if (total > windupFrames + 14) { e.attack = null; e.attackCd = rand(0.7, 1.5); }
        continue;
      }

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      e.facing = dx >= 0 ? 1 : -1;
      e.attackCd -= dt;
      e.thinkT -= dt;

      if (e.thinkT <= 0) {
        e.thinkT = rand(0.4, 1.0);
        // Boss occasionally charges across the lane.
        if (e.boss && Math.abs(dx) > 3 && Math.random() < 0.35) e.charge = 0.7;
      }
      if (e.charge > 0) {
        e.charge -= dt;
        e.x += e.facing * e.speed * 2.6 * dt;
        if (Math.abs(dx) < 1.2) { e.charge = 0; this._hurtPlayer(e.damage * 0.8); }
      } else if (Math.abs(dx) > e.reach * 0.75) {
        e.x += e.facing * e.speed * dt;
      }
      if (Math.abs(dz) > 0.25) e.z += Math.sign(dz) * e.speed * 0.55 * dt;
      e.x = clamp(e.x, X_MIN - 2, X_MAX + 2);
      e.z = clamp(e.z, LANE_MIN, LANE_MAX);

      if (e.attackCd <= 0 && Math.abs(dx) < e.reach && Math.abs(dz) < 0.8) {
        e.attack = PLAYER_MOVES.jab;
        e.frame = 0;
        // Telegraph: a flash and a ring at the feet so the swing is readable.
        e.rig.setFlash(0.5);
        this.fx.shock(new THREE.Vector3(e.x, 0.08, e.z), '#ff2e93', { scale: 0.4, life: 0.3 });
        this.audio.sfx('whiff');
      }
    }

    // Keep enemies from stacking on one another.
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i], b = this.enemies[j];
        if (a.hp <= 0 || b.hp <= 0) continue;
        if (Math.abs(a.x - b.x) < 0.7 && Math.abs(a.z - b.z) < 0.5) {
          const push = (0.7 - Math.abs(a.x - b.x)) / 2;
          const dir = Math.sign(a.x - b.x) || 1;
          a.x += dir * push;
          b.x -= dir * push;
        }
      }
    }

    for (const e of this.enemies) {
      if (e.hp <= 0 && !e.removed && (e.koTime || 0) > 2.4) {
        e.removed = true;
        this.scene.remove(e.rig.root);
        e.rig.dispose();
      }
    }
    this.enemies = this.enemies.filter((e) => !e.removed);
  }

  _hurtPlayer(dmg) {
    const p = this.player;
    if (p.invuln > 0 || p.hp <= 0) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.stun = 0.32;
    p.invuln = 0.5;
    p.attack = null;
    p.state = 'hit';
    this.rig.setFlash(1);
    this.combo = 0;
    this.audio.sfx('hurt');
    this.fx.burst(new THREE.Vector3(p.x, 1.2, p.z), '#ff2e93', { count: 8, power: 3.4, size: 0.9, life: 0.35 });
    this.engine.shake(0.24, 0.18);
    if (p.hp <= 0) this._playerDown();
  }

  _playerDown() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.player.state = 'ko';
    this.player.koTime = 0;
    this.audio.stopMusic();
    this.audio.sfx('ko');
    callout('KNOCKED OUT', { color: '#ff2e93', time: 1400 });
    this.after(1.5, () => this.opts.onEnd?.({
      cleared: false, score: this.score, wavesCleared: Math.max(0, this.wave - 1), stage: 1,
    }));
  }

  _checkWave(dt) {
    if (this.phase !== 'fight') return;
    const alive = this.enemies.some((e) => e.hp > 0) || this.spawnQueue.length > 0;
    if (alive) { this.waveTimer = 0; return; }
    this.waveTimer += dt;
    if (this.waveTimer < 1.6) return;
    if (this.wave >= this.maxWaves) {
      this.phase = 'done';
      this.audio.stopMusic();
      this.audio.sfx('win');
      this.score += 2000;
      callout('STAGE CLEAR', { color: '#7dff6b', time: 1600 });
      this.after(1.7, () => this.opts.onEnd?.({
        cleared: true, score: this.score, wavesCleared: this.maxWaves, stage: 1,
      }));
    } else {
      this._startWave(this.wave + 1);
    }
  }

  _animate(dt) {
    const p = this.player;
    // Player
    let pose;
    if (p.state === 'hit') pose = A.poseHit(1 - clamp(p.stun / 0.32, 0, 1), { heavy: true });
    else if (p.state === 'ko') pose = A.poseKO(p.koTime = (p.koTime || 0) + dt);
    else if (p.state === 'attack' && p.attack) {
      const total = p.attack.startup + p.attack.active + p.attack.recovery;
      const t = clamp(p.frame / total, 0, 1);
      pose = p.attack.anim === 'kick' ? A.poseKick(t, {}) : p.attack.anim === 'spinKick' ? A.poseKick(t, { spin: true }) : A.posePunch(t, { heavy: p.attack.anim === 'punchHeavy', rear: true });
      if (p.attack.anim === 'spinKick') pose.spin = -Math.PI * 2 * A.easeInOut(t);
    } else if (p.state === 'jump') pose = A.poseJump(p.animT, p.vy > 0);
    else if (p.state === 'walk') pose = A.poseWalk(p.animT, 1, Math.abs(p.vx) / 5.4);
    else pose = A.poseIdle(p.animT);
    p.pose = A.blendPoses(p.pose, pose, 1 - Math.exp(-20 * dt));
    this.rig.facingYaw = p.facing * Math.PI / 2;
    A.applyPose(this.rig, p.pose);
    this.rig.root.position.set(p.x, p.y, p.z);
    this.rig.update(dt);

    // Enemies
    for (const e of this.enemies) {
      let ep;
      if (e.hp <= 0) ep = A.poseKO(e.koTime || 0);
      else if (e.stun > 0) ep = A.poseHit(0.5, { heavy: true });
      else if (e.attack) ep = A.posePunch(clamp(e.frame / 30, 0, 1), { heavy: true, rear: true });
      else ep = A.poseWalk(e.animT, 1, 0.6);
      e.pose = A.blendPoses(e.pose, ep, 1 - Math.exp(-16 * dt));
      e.rig.facingYaw = e.facing * Math.PI / 2;
      A.applyPose(e.rig, e.pose);
      e.rig.root.position.set(e.x, e.y || 0, e.z);
      e.rig.update(dt);
    }
  }

  _updateCamera(dt) {
    const cam = this.camera;
    const targetX = clamp(this.player.x * 0.55, -6, 6);
    cam.position.x = damp(cam.position.x, targetX, 4, dt);
    cam.position.y = damp(cam.position.y, 3.9, 4, dt);
    cam.position.z = damp(cam.position.z, 9.8, 4, dt);
    cam.lookAt(this.player.x * 0.7, 1.35, -1.2);
  }

  _updateHud() {
    if (!this.hud) return;
    const pct = clamp(this.player.hp / this.player.maxHp, 0, 1) * 100;
    this.hud.fill.style.width = `${pct}%`;
    this.hud.dmg.style.width = `${pct}%`;
    this.hud.fill.classList.toggle('low', pct <= 45 && pct > 22);
    this.hud.fill.classList.toggle('critical', pct <= 22);
    this.hud.score.textContent = this.score;
    this.hud.meter.style.width = `${Math.min(100, (this.combo / 8) * 100)}%`;
    this.hud.combo.innerHTML = this.combo >= 2 ? `<span class="badge">${this.combo} HIT COMBO</span>` : '';
  }

  teardown() {
    this.fx?.dispose();
    this.rig?.dispose();
    for (const e of this.enemies) e.rig?.dispose();
    this.enemies.length = 0;
    this.pickups.length = 0;
  }
}
