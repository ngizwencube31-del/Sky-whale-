import * as THREE from 'three';
import { buildCharacter } from '../render/character.js';
import { poseSit, applyPose } from '../render/anim.js';
import { clamp, damp, rand, lerp } from '../core/engine.js';
import { fighterById } from '../data/fighters.js';
import { setHud, callout, toast } from '../core/ui.js';
import { Game } from '../core/game.js';

const UP = new THREE.Vector3(0, 1, 0);
// Scratch vectors: the kart updates sample the track ~20x per frame and must
// not allocate. Results are consumed immediately by the caller.
const _p = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _side = new THREE.Vector3();
const _out = new THREE.Vector3();
const _back = new THREE.Vector3();
const _look = new THREE.Vector3();
const _tanV = new THREE.Vector3();
const ITEM_ICONS = { mushroom: '🍄', shell: '🐚', banana: '🍌', none: '—' };

const TRACKS = {
  skyway: {
    name: 'SKYWAY CIRCUIT',
    halfWidth: 7.2,
    sky: ['#071426', '#0f3d63', '#1f6fa8'],
    ground: '#1b2130',
    accent: '#22e6ff',
    points: [
      [0, 0, 0], [34, 0, -6], [52, 3, -26], [44, 7, -48], [16, 8, -58],
      [-14, 6, -52], [-30, 3, -34], [-24, 1, -12], [-6, 0.5, -2],
    ],
  },
  sunset: {
    name: 'SUNSET RIDGE',
    halfWidth: 7.8,
    sky: ['#2b0d2f', '#a03a2a', '#ffb46b'],
    ground: '#2a1e1c',
    accent: '#ffb02e',
    points: [
      [0, 0, 0], [26, 0, 8], [50, 2, -2], [58, 6, -28], [40, 9, -50],
      [10, 7, -56], [-16, 4, -42], [-30, 2, -18], [-18, 0.5, -2],
    ],
  },
  harbor: {
    name: 'DOCKYARD RUN',
    halfWidth: 6.6,
    sky: ['#04121a', '#0c3340', '#1c6b6f'],
    ground: '#151a20',
    accent: '#7dff6b',
    points: [
      [0, 0, 0], [22, 0, -2], [34, 1, -16], [22, 2, -34], [2, 3, -40],
      [-16, 2, -32], [-22, 1, -14], [-10, 0.4, -4], [4, 0.2, 2],
    ],
  },
};

function gradientTexture(colors) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.55, colors[1]);
  g.addColorStop(1, colors[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roadTexture(accent) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#20242f';
  ctx.fillRect(0, 0, 128, 512);
  // Asphalt noise
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 512, 2, 2);
  }
  // Edge lines
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(6, 0, 4, 512);
  ctx.fillRect(118, 0, 4, 512);
  // Dashed centre line
  ctx.fillStyle = accent;
  for (let y = 0; y < 512; y += 64) ctx.fillRect(61, y, 6, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 60);
  return tex;
}

function buildTrack(def) {
  const curve = new THREE.CatmullRomCurve3(def.points.map((p) => new THREE.Vector3(...p)), true, 'catmullrom', 0.5);
  const group = new THREE.Group();
  const segments = 420;
  const length = curve.getLength();

  const positions = [];
  const uvs = [];
  const indices = [];
  const edgeL = [];
  const edgeR = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tan, UP).normalize();
    const l = p.clone().addScaledVector(side, def.halfWidth);
    const r = p.clone().addScaledVector(side, -def.halfWidth);
    positions.push(l.x, l.y + 0.02, l.z, r.x, r.y + 0.02, r.z);
    uvs.push(0, t * 60, 1, t * 60);
    edgeL.push(l.clone());
    edgeR.push(r.clone());
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: roadTexture(def.accent), roughness: 0.88, metalness: 0.05, side: THREE.DoubleSide,
  }));
  road.receiveShadow = true;
  group.add(road);

  // Kerbs: thin offset ribbons with alternating colours.
  const kerbGeo = (side) => {
    const pos = [];
    const idx = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const s = new THREE.Vector3().crossVectors(tan, UP).normalize();
      const a = p.clone().addScaledVector(s, side * def.halfWidth);
      const b = p.clone().addScaledVector(s, side * (def.halfWidth + 0.7));
      pos.push(a.x, a.y + 0.03, a.z, b.x, b.y + 0.03, b.z);
      if (i < segments) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  for (const side of [1, -1]) {
    const kerb = new THREE.Mesh(kerbGeo(side), new THREE.MeshStandardMaterial({ color: side > 0 ? '#c8102e' : '#f2f5ff', roughness: 0.7, side: THREE.DoubleSide }));
    group.add(kerb);
  }

  // Guard posts + scenery
  const postGeo = new THREE.BoxGeometry(0.35, 1.5, 0.35);
  const postMat = new THREE.MeshStandardMaterial({ color: '#c9d4e8', roughness: 0.5, metalness: 0.4 });
  const railMat = new THREE.MeshStandardMaterial({ color: def.accent, emissive: new THREE.Color(def.accent), emissiveIntensity: 0.5, roughness: 0.4 });
  for (let i = 0; i < segments; i += 14) {
    for (const side of [1, -1]) {
      const p = curve.getPointAt(i / segments);
      const tan = curve.getTangentAt(i / segments).normalize();
      const s = new THREE.Vector3().crossVectors(tan, UP).normalize();
      const base = p.clone().addScaledVector(s, side * (def.halfWidth + 1.6));
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(base.x, base.y + 0.75, base.z);
      group.add(post);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.12), railMat);
      rail.position.set(base.x, base.y + 1.45, base.z);
      rail.lookAt(base.x + tan.x, base.y + 1.45, base.z + tan.z);
      rail.rotateY(Math.PI / 2);
      group.add(rail);
    }
  }

  // Scenery: pylons outside the track.
  const pylonMat = new THREE.MeshStandardMaterial({ color: def.ground, roughness: 0.9 });
  for (let i = 0; i < segments; i += 22) {
    const p = curve.getPointAt(i / segments);
    const tan = curve.getTangentAt(i / segments).normalize();
    const s = new THREE.Vector3().crossVectors(tan, UP).normalize();
    for (const side of [1, -1]) {
      const h = rand(4, 12);
      const base = p.clone().addScaledVector(s, side * rand(def.halfWidth + 6, def.halfWidth + 18));
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(rand(0.6, 2.2), rand(1, 3), h, 5), pylonMat);
      pylon.position.set(base.x, base.y + h / 2, base.z);
      pylon.castShadow = true;
      group.add(pylon);
    }
  }

  // Start/finish checker strip
  const stripeCanvas = document.createElement('canvas');
  stripeCanvas.width = 64; stripeCanvas.height = 16;
  const sctx = stripeCanvas.getContext('2d');
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
    sctx.fillStyle = (x + y) % 2 ? '#ffffff' : '#111318';
    sctx.fillRect(x * 8, y * 8, 8, 8);
  }
  const stripeTex = new THREE.CanvasTexture(stripeCanvas);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  const startP = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).normalize();
  const start = new THREE.Mesh(new THREE.PlaneGeometry(def.halfWidth * 2, 3), new THREE.MeshBasicMaterial({ map: stripeTex, toneMapped: false }));
  start.position.copy(startP).setY(startP.y + 0.06);
  start.rotation.x = -Math.PI / 2;
  start.rotation.z = Math.atan2(startTan.x, startTan.z);
  group.add(start);

  return { group, curve, length, def, segments };
}

function buildKart(def, color) {
  const kart = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.45, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#14161f', roughness: 0.7 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 2.4), bodyMat);
  chassis.position.y = 0.42;
  chassis.castShadow = true;
  kart.add(chassis);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 4), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  nose.position.set(0, 0.4, 1.55);
  kart.add(nose);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.8), darkMat);
  seat.position.set(0, 0.75, -0.4);
  kart.add(seat);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.3), darkMat);
  spoiler.position.set(0, 1.05, -1.1);
  kart.add(spoiler);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), darkMat);
    arm.position.set(s * 0.7, 0.8, -1.0);
    kart.add(arm);
  }

  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14);
  for (const [x, z] of [[-0.82, 0.85], [0.82, 0.85], [-0.86, -0.85], [0.86, -0.85]]) {
    const w = new THREE.Mesh(wheelGeo, new THREE.MeshStandardMaterial({ color: '#0b0d14', roughness: 0.9 }));
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.36, z);
    w.castShadow = true;
    kart.add(w);
    wheels.push(w);
  }

  // Boost flames
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb02e'), transparent: true, opacity: 0.9, toneMapped: false });
  const flames = [];
  for (const s of [-0.45, 0.45]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 8), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(s, 0.42, -1.7);
    flame.visible = false;
    kart.add(flame);
    flames.push(flame);
  }

  return { group: kart, wheels, flames };
}

export class KartGame extends Game {
  constructor(app, opts = {}) {
    super(app, opts);
    this.opts = {
      track: 'skyway',
      laps: 3,
      difficulty: 1,
      mode: 'gp',
      onEnd: null,
      ...opts,
    };
    this.musicTrack = 'kart';
    this.t = 0;
    this.phase = 'countdown';
    this.countdown = 3.2;
    this.finished = false;
    this.items = [];
    this.effects = [];
  }

  build() {
    const def = TRACKS[this.opts.track] || TRACKS.skyway;
    this.def = def;
    this.scene.fog = new THREE.Fog(def.sky[1], 60, 190);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 20, 14),
      new THREE.MeshBasicMaterial({ map: gradientTexture(def.sky), side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(dome);
    this.scene.add(new THREE.HemisphereLight(def.sky[2], '#05060f', 0.9));
    const sun = new THREE.DirectionalLight('#ffffff', 1.8);
    sun.position.set(20, 40, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 160;
    this.scene.add(sun);

    this.track = buildTrack(def);
    this.scene.add(this.track.group);

    const playerDef = fighterById(this.app.save.data.lastFighter || 'ryu');
    this.player = this._makeKart(playerDef, 0, '#c8102e');
    this.rivals = [];
    const rivals = ['ken', 'chunli', 'guile', 'zangief', 'sagat'].filter((id) => id !== playerDef.id).slice(0, 5);
    rivals.forEach((id, i) => {
      const d = fighterById(id);
      this.rivals.push(this._makeKart(d, i + 1, ['#1f6fd0', '#7dff6b', '#ffb02e', '#b026ff', '#22e6ff'][i % 5]));
    });

    // Item boxes
    this.boxes = [];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 8; i++) {
      const u = 0.08 + i * 0.11;
      const mesh = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: new THREE.Color('#ffb02e'), emissiveIntensity: 0.7, roughness: 0.3, transparent: true, opacity: 0.92 }));
      const lateral = [0, 0.45, -0.45][i % 3];
      this.scene.add(mesh);
      this.boxes.push({ u, lateral, mesh, active: true, respawn: 0 });
    }

    this.phase = 'countdown';
    this.countdown = 3.2;
    this.raceTime = 0;
    this.bestLap = Infinity;
    this.lapStart = 0;
    this.lastCount = 4;
    this.camera = this.engine.camera;
    this._buildHud();
    this._updateCamera(0, true);
  }

  _makeKart(def, index, color) {
    const model = buildKart(def, color);
    this.scene.add(model.group);
    const rig = buildCharacter(def);
    rig.root.scale.setScalar(0.9);
    model.group.add(rig.root);
    rig.root.position.set(0, 0.35, -0.15);
    rig.root.rotation.y = Math.PI;
    applyPose(rig, poseSit(0));
    // Starting grid: stagger the karts along the track.
    const u = 0.985 - index * 0.012;
    return {
      dist: u * this.track.length,
      def, model, rig, index,
      u, lateral: index === 0 ? 0 : (index % 2 ? 0.45 : -0.45),
      speed: 0, maxSpeed: index === 0 ? 32 : 34 + this.opts.difficulty * 1.5,
      drift: false, driftCharge: 0, boost: 0, spin: 0,
      lap: 1, prevU: u, item: 'none', finished: false,
      time: 0, lapTimes: [], bestLap: Infinity,
      cpuSkill: index === 0 ? 1 : 0.88 + this.opts.difficulty * 0.02 + index * 0.008,
    };
  }

  _buildHud() {
    setHud(`
      <div class="hud-top">
        <div class="hud-row">
          <div class="stat-box"><div class="k">POSITION</div><div class="v" id="kart-pos">1/6</div></div>
          <div class="stat-box"><div class="k">LAP</div><div class="v" id="kart-lap">1/${this.opts.laps}</div></div>
          <div class="stat-box"><div class="k">TIME</div><div class="v" id="kart-time">0.00</div></div>
          <div class="stat-box" style="margin-left:auto"><div class="k">SPEED</div><div class="v" id="kart-speed">0</div></div>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hintbar">
          <span class="hint"><kbd>W</kbd> accelerate</span>
          <span class="hint"><kbd>A</kbd><kbd>D</kbd> steer</span>
          <span class="hint"><kbd>SHIFT</kbd> drift</span>
          <span class="hint"><kbd>SPACE</kbd> item</span>
        </div>
        <div style="display:flex;align-items:center;gap:16px">
          <div class="speedo"><div class="track"><div class="fill" id="kart-speedbar"></div></div></div>
          <div class="item-slot" id="kart-item">—</div>
        </div>
      </div>
    `);
    this.hud = {
      pos: document.getElementById('kart-pos'),
      lap: document.getElementById('kart-lap'),
      time: document.getElementById('kart-time'),
      speed: document.getElementById('kart-speed'),
      speedbar: document.getElementById('kart-speedbar'),
      item: document.getElementById('kart-item'),
    };
  }

  step(dt) {
    this.t += dt;

    if (this.phase === 'countdown') {
      // Track when the throttle was pressed so a well-timed start pays off.
      if (this.input.wasPressed('up')) this._throttleAt = this.countdown;
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n > 0 && n <= 3) {
        this.lastCount = n;
        callout(String(n), { color: '#fff', time: 700 });
        this.audio.sfx('countdown');
      }
      if (this.countdown <= 0) {
        this.phase = 'race';
        callout('GO!', { color: '#7dff6b', time: 700 });
        this.audio.sfx('go');
        this._applyStartBoost();
      }
      this._updateCamera(dt);
      this._updateVisuals(dt);
      return;
    }

    if (this.phase === 'done') { this._updateCamera(dt); this._updateVisuals(dt); return; }

    this.raceTime += dt;
    this._updatePlayer(dt);
    this._updateAi(dt);
    this._updateBoxes(dt);
    this._updateItems(dt);
    this._bump();
    this._updatePositions();
    this._updateCamera(dt);
    this._updateVisuals(dt);
    this._updateHud();
    if (this.player.finished && this.phase === 'race') this._finish();
  }

  /** Throttle held at "GO" gives a launch boost; a late press gives more. */
  _applyStartBoost() {
    const k = this.player;
    if (!this.input.isDown('up')) return;
    const perfect = this._throttleAt !== undefined && this._throttleAt <= 0.35;
    k.boost = Math.max(k.boost, perfect ? 1.4 : 0.85);
    k.speed = 10 + (perfect ? 10 : 4);
    this.audio.sfx('boost');
    callout(perfect ? 'PERFECT START!' : 'START BOOST', {
      color: perfect ? '#ffd166' : '#22e6ff', small: !perfect, time: 900,
    });
  }

  _keys() { return this.input; }

  _updatePlayer(dt) {
    const k = this.player;
    const input = this.input;
    if (k.finished) return;
    if (k.spin > 0) {
      k.spin -= dt;
      k.speed = damp(k.speed, 8, 3, dt);
      this._propel(k, dt);
      return;
    }
    const throttle = input.isDown('up') ? 1 : 0;
    const brake = input.isDown('down') ? 1 : 0;
    const steer = input.x;
    const wantDrift = input.isDown('drift');

    const accel = 22;
    if (throttle) k.speed += accel * dt;
    if (brake) k.speed -= accel * 1.4 * dt;
    if (!throttle && !brake) k.speed -= 6 * dt;
    if (k.boost > 0) { k.boost -= dt; k.speed += 26 * dt; }

    const max = k.maxSpeed * (k.drift ? 0.96 : 1) + (k.boost > 0 ? 12 : 0);
    k.speed = clamp(k.speed, 0, max);
    if (!throttle && k.speed < 0) k.speed = 0;

    // Steering: sharper at low speed, wider at high speed.
    const steerRate = 1.5 * (k.drift ? 1.5 : 1);
    k.lateral = clamp(k.lateral + steer * steerRate * dt, -1, 1);

    // Drift charge
    if (wantDrift && steer !== 0 && k.speed > 8) {
      k.drift = true;
      k.driftCharge = Math.min(2.2, k.driftCharge + dt);
    } else if (k.drift) {
      k.drift = false;
      if (k.driftCharge > 0.6) {
        const tier = k.driftCharge > 1.6 ? 3 : k.driftCharge > 1.0 ? 2 : 1;
        k.boost = 0.55 + tier * 0.35;
        k.speed += 4 + tier * 2;
        this.audio.sfx('boost');
        callout(tier === 3 ? 'ULTRA TURBO!' : tier === 2 ? 'SUPER TURBO' : 'MINI TURBO', { color: '#22e6ff', small: true, time: 700 });
      }
      k.driftCharge = 0;
    }
    if (k.drift) k.speed -= 4 * dt;

    this._propel(k, dt);
    if (this.input.wasPressed('action')) this._useItem(k);
  }

  _propel(k, dt) {
    // Running wide costs speed, which makes the racing line matter.
    if (Math.abs(k.lateral) > 0.92) {
      k.speed *= Math.max(0, 1 - 1.4 * dt);
      if (k === this.player && Math.random() < 0.12) this.engine.shake(0.05, 0.08);
    }
    k.prevU = k.u;
    k.dist = (k.dist || 0) + k.speed * dt;
    const total = this.track.length;
    k.u = (k.dist / total) % 1;
    // Lap wrap
    if (k.prevU > 0.9 && k.u < 0.1) {
      k.lap++;
      const lapTime = this.raceTime - this.lapStart;
      k.lapTimes.push(lapTime);
      k.bestLap = Math.min(k.bestLap, lapTime);
      this.lapStart = this.raceTime;
      if (k === this.player) {
        this.bestLap = k.bestLap;
        this.audio.sfx('lap');
        if (k.lap <= this.opts.laps) callout(`LAP ${k.lap}`, { color: '#fff', small: true, time: 700 });
      }
      if (k.lap > this.opts.laps) {
        k.finished = true;
        k.time = this.raceTime;
        if (k === this.player) this.player.finished = true;
      }
    }
  }

  _updateAi(dt) {
    for (const k of this.rivals) {
      if (k.finished) continue;
      if (k.spin > 0) { k.spin -= dt; k.speed = damp(k.speed, 10, 3, dt); this._propel(k, dt); continue; }
      // Rivals use what they picked up, with a human-ish reaction delay.
      if (k.item !== 'none') {
        k.itemT = (k.itemT || 0) - dt;
        if (k.itemT <= 0) this._useItem(k);
      }
      // Follow a racing line with a slow sine wander and a bit of rubber banding.
      const wantedLateral = Math.sin((k.u + k.index * 0.17) * Math.PI * 4) * 0.55;
      k.lateral = damp(k.lateral, wantedLateral, 1.2, dt);
      // Light rubber-banding keeps the pack together without feeling scripted.
      const gap = (this.player.lap + this.player.u) - (k.lap + k.u);
      const rubber = gap > 0.12 ? 1.05 : gap < -0.12 ? 0.96 : 1;
      const target = k.maxSpeed * k.cpuSkill * rubber;
      k.speed = damp(k.speed, target, 2.4, dt);
      if (k.boost > 0) { k.boost -= dt; k.speed += 18 * dt; }
      this._propel(k, dt);
    }
  }

  _bump() {
    const all = [this.player, ...this.rivals];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (a.finished || b.finished) continue;
        let du = Math.abs(a.u - b.u);
        du = Math.min(du, 1 - du);
        if (du > 0.007) continue;
        const dl = a.lateral - b.lateral;
        if (Math.abs(dl) > 0.3) continue;
        const dir = Math.sign(dl) || 1;
        // Side-by-side contact pushes both karts apart and scrubs speed.
        a.lateral = clamp(a.lateral + dir * 0.05, -1, 1);
        b.lateral = clamp(b.lateral - dir * 0.05, -1, 1);
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        slower.speed *= 0.985;
        faster.speed *= 0.98;
        if (a === this.player || b === this.player) this.engine.shake(0.06, 0.08);
      }
    }
  }

  _updateBoxes(dt) {
    for (const b of this.boxes) {
      if (!b.active) {
        b.respawn -= dt;
        if (b.respawn <= 0) { b.active = true; b.mesh.visible = true; }
        continue;
      }
      b.mesh.rotation.y += dt * 2;
      b.mesh.rotation.x += dt * 1.3;
      const half = this.track.def.halfWidth;
      const pos = this._pointAt(b.u, b.lateral * half, 1.1);
      b.mesh.position.copy(pos);
      for (const kart of [this.player, ...this.rivals]) {
        if (kart.item !== 'none' || kart.finished) continue;
        let du = Math.abs(kart.u - b.u);
        du = Math.min(du, 1 - du);
        if (du < 0.008 && Math.abs(kart.lateral - b.lateral) < 0.45) {
          b.active = false;
          b.mesh.visible = false;
          b.respawn = 5;
          kart.item = ['mushroom', 'shell', 'banana'][(Math.random() * 3) | 0];
          kart.itemT = rand(0.7, 2);
          if (kart === this.player) {
            this.audio.sfx('item');
            toast(`Item: ${ITEM_ICONS[kart.item]}`, 900);
          }
        }
      }
    }
  }

  _useItem(k) {
    if (k.item === 'none' || k.spin > 0) return;
    const item = k.item;
    k.item = 'none';
    this.audio.sfx('item');
    if (item === 'mushroom') {
      k.boost = 1.4;
      this.audio.sfx('boost');
    } else if (item === 'shell') {
      this.items.push({ owner: k, u: k.u, lateral: k.lateral, speed: 0.12, life: 3.2, type: 'shell' });
    } else if (item === 'banana') {
      this.items.push({ owner: k, u: k.u, lateral: k.lateral, speed: 0, life: 8, type: 'banana' });
    }
  }

  _updateItems(dt) {
    for (const it of this.items) {
      it.life -= dt;
      if (it.speed) {
        it.u = (it.u + it.speed * dt) % 1;
        for (const k of [this.player, ...this.rivals]) {
          if (k === it.owner || k.finished) continue;
          let du = Math.abs(k.u - it.u);
          du = Math.min(du, 1 - du);
          if (du < 0.014 && Math.abs(k.lateral - it.lateral) < 0.35) {
            k.spin = 1.1;
            k.speed *= 0.3;
            it.life = 0;
            this.audio.sfx('hurt');
            if (k === this.player) callout('SPUN OUT', { color: '#ff2e93', small: true, time: 800 });
          }
        }
      } else {
        // Bananas sit still and punish anyone who drives over them.
        for (const k of [this.player, ...this.rivals]) {
          if (k === it.owner || k.finished) continue;
          let du = Math.abs(k.u - it.u);
          du = Math.min(du, 1 - du);
          if (du < 0.008 && Math.abs(k.lateral - it.lateral) < 0.3) {
            k.spin = 1.1;
            k.speed *= 0.35;
            it.life = 0;
            this.audio.sfx('hurt');
            if (k === this.player) callout('BANANA!', { color: '#ffd166', small: true, time: 700 });
          }
        }
      }
    }
    for (const it of this.items) {
      if (it.life <= 0 && it.mesh) { this.scene.remove(it.mesh); it.mesh.geometry?.dispose?.(); it.mesh.material?.dispose?.(); }
    }
    this.items = this.items.filter((it) => it.life > 0);
  }

  /** Sample a world position on the track. Writes into a shared scratch vector. */
  _pointAt(u, lateralFloat, yOff = 0, out = _out) {
    const p = this.track.curve.getPointAt(u, _p);
    const tan = this.track.curve.getTangentAt(u, _tan).normalize();
    _side.crossVectors(tan, UP).normalize();
    return out.set(p.x, p.y + yOff, p.z).addScaledVector(_side, lateralFloat);
  }

  _updatePositions() {
    const all = [this.player, ...this.rivals];
    all.sort((a, b) => (b.lap + b.u) - (a.lap + a.u));
    this.order = all;
    this.playerPosition = all.indexOf(this.player) + 1;
  }

  _updateVisuals(dt) {
    const all = [this.player, ...this.rivals];
    for (const k of all) {
      const half = this.track.def.halfWidth;
      const pos = this._pointAt(k.u, k.lateral * half * 0.86, 0);
      k.model.group.position.copy(pos);
      const tan = this.track.curve.getTangentAt(k.u, _tanV).normalize();
      k.model.group.rotation.y = Math.atan2(tan.x, tan.z);
      // Bank into corners / drift
      k.model.group.rotation.z = damp(k.model.group.rotation.z, (k.drift ? -k.lateral * 0.18 : 0), 6, dt);
      if (k.spin > 0) k.model.group.rotation.y += this.t * 12;
      const wheelSpin = k.speed * dt * 2.4;
      for (const w of k.model.wheels) w.rotation.x += wheelSpin;
      for (const f of k.model.flames) f.visible = k.boost > 0;
      // Driver leans
      applyPose(k.rig, poseSit(this.t + k.index));
      k.rig.update(dt);
    }
    // Items
    for (const it of this.items) {
      const pos = this._pointAt(it.u, it.lateral * this.track.def.halfWidth * 0.86, 0.4);
      if (!it.mesh) {
        const mesh = new THREE.Mesh(
          it.type === 'shell' ? new THREE.IcosahedronGeometry(0.42, 1) : new THREE.SphereGeometry(0.3, 10, 8),
          new THREE.MeshStandardMaterial({ color: it.type === 'shell' ? '#ff2e93' : '#ffd166', emissive: new THREE.Color(it.type === 'shell' ? '#ff2e93' : '#ffb02e'), emissiveIntensity: 0.6 }),
        );
        this.scene.add(mesh);
        it.mesh = mesh;
      }
      it.mesh.position.copy(pos);
      it.mesh.rotation.y += dt * 4;
    }
  }

  _updateCamera(dt, snap = false) {
    const k = this.player;
    const cam = this.camera;
    const pos = this._pointAt(k.u, k.lateral * this.track.def.halfWidth * 0.86, 0);
    const tan = this.track.curve.getTangentAt(k.u, _tan).normalize();
    _back.copy(pos).addScaledVector(tan, -8.5).y += 3.6;
    if (snap) cam.position.copy(_back);
    else cam.position.lerp(_back, 1 - Math.exp(-6 * dt));
    _look.copy(pos).addScaledVector(tan, 6).y += 1.4;
    cam.lookAt(_look);
    cam.fov = lerp(cam.fov, 58 + Math.min(14, Math.abs(k.speed) * 0.35), 1 - Math.exp(-3 * dt));
    cam.updateProjectionMatrix();
  }

  _updateHud() {
    if (!this.hud) return;
    this.hud.pos.textContent = `${this.playerPosition}/${this.rivals.length + 1}`;
    this.hud.lap.textContent = `${Math.min(this.player.lap, this.opts.laps)}/${this.opts.laps}`;
    this.hud.time.textContent = this.raceTime.toFixed(2);
    const mph = Math.round(this.player.speed * 6.2);
    this.hud.speed.textContent = mph;
    this.hud.speedbar.style.width = `${clamp(this.player.speed / (this.player.maxSpeed + 12), 0, 1) * 100}%`;
    if (this.hud.item.textContent !== ITEM_ICONS[this.player.item]) {
      this.hud.item.textContent = ITEM_ICONS[this.player.item];
      this.hud.item.classList.toggle('pulse', this.player.item !== 'none');
    }
  }

  _finish() {
    this.phase = 'done';
    const res = {
      position: this.playerPosition,
      time: this.raceTime,
      bestLap: Number.isFinite(this.bestLap) ? this.bestLap : this.raceTime,
      playerWon: this.playerPosition === 1,
      track: this.opts.track,
      laps: this.opts.laps,
    };
    this.audio.stopMusic();
    this.audio.sfx(res.playerWon ? 'win' : 'lose');
    callout(this.playerPosition === 1 ? 'FINISH! 1ST' : `FINISH · P${this.playerPosition}`, {
      color: this.playerPosition === 1 ? '#7dff6b' : '#ffffff', time: 1600,
    });
    this.after(1.6, () => this.opts.onEnd?.(res));
  }

  teardown() {
    this.items.length = 0;
    this.boxes.length = 0;
  }
}
