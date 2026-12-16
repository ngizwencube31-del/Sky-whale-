import * as THREE from 'three';

/**
 * Procedural 3D character rig.
 *
 * Every fighter is assembled in code from primitives on a real joint
 * hierarchy (hips -> spine -> chest -> neck/arms, hips -> legs), so limbs bend
 * at actual pivots instead of sliding around as sprites. Faces +Z, feet at y=0.
 *
 * rig.joints are THREE.Object3D pivots that the animation layer rotates.
 */

const geomCache = new Map();

/** Cached geometries are shared by every rig; teardown must skip them. */
export function isSharedGeometry(candidate) {
  if (!candidate) return false;
  for (const geometry of geomCache.values()) if (geometry === candidate) return true;
  return false;
}

function capsuleGeo(radius, length) {
  const key = `c${radius.toFixed(3)}:${length.toFixed(3)}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.CapsuleGeometry(radius, length, 4, 10));
  return geomCache.get(key);
}

function boxGeo(w, h, d) {
  const key = `b${w}:${h}:${d}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geomCache.get(key);
}

function sphereGeo(r, detail = 1) {
  const key = `s${r}:${detail}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.IcosahedronGeometry(r, detail));
  return geomCache.get(key);
}

function coneGeo(r, h, seg = 6) {
  const key = `k${r}:${h}:${seg}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.ConeGeometry(r, h, seg));
  return geomCache.get(key);
}

function material(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.66,
    metalness: opts.metalness ?? 0.08,
    flatShading: true,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  });
}

function addMesh(parent, geometry, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = null) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Build a character.
 * @param {object} def roster definition: colours, build, hair, accessories.
 * @returns rig object
 */
export function buildCharacter(def) {
  const palette = {
    skin: def.colors.skin ?? '#e8b48a',
    primary: def.colors.primary ?? '#f2f5ff',
    secondary: def.colors.secondary ?? '#d31b3f',
    accent: def.colors.accent ?? '#ffb02e',
    hair: def.colors.hair ?? '#1b1b24',
    dark: def.colors.dark ?? '#14161f',
  };
  const mats = {
    skin: material(palette.skin),
    primary: material(palette.primary, { roughness: 0.75 }),
    secondary: material(palette.secondary, { roughness: 0.6 }),
    accent: material(palette.accent, { roughness: 0.45, metalness: 0.3 }),
    hair: material(palette.hair, { roughness: 0.9 }),
    dark: material(palette.dark, { roughness: 0.8 }),
  };
  if (def.colors.glow) {
    mats.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.colors.glow), toneMapped: false });
    mats.glow.color.multiplyScalar(1.6);
  }
  const allMats = Object.values(mats);

  const build = def.build ?? 'normal';
  const bulk = build === 'heavy' ? 1.22 : build === 'slim' ? 0.88 : 1;
  const height = def.height ?? (build === 'heavy' ? 1.86 : build === 'slim' ? 1.7 : 1.78);

  const root = new THREE.Group();
  root.name = def.id || 'fighter';

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  // Pelvis + belt
  addMesh(hips, boxGeo(0.34 * bulk, 0.2, 0.23 * bulk), mats.primary, [0, 0.02, 0]);
  addMesh(hips, boxGeo(0.36 * bulk, 0.07, 0.25 * bulk), mats.secondary, [0, 0.12, 0]);

  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  // Torso: tapered chest built from two boxes reads better than one slab.
  const chestW = 0.42 * bulk;
  addMesh(spine, boxGeo(chestW, 0.26, 0.25 * bulk), mats.primary, [0, 0.13, 0]);
  addMesh(spine, boxGeo(chestW * 0.94, 0.22, 0.26 * bulk), mats.primary, [0, 0.33, 0]);

  if (def.giLapels !== false) {
    addMesh(spine, boxGeo(0.06, 0.36, 0.02), mats.secondary, [0.08 * bulk, 0.28, 0.135 * bulk], [0, 0, 0.12]);
    addMesh(spine, boxGeo(0.06, 0.32, 0.02), mats.secondary, [-0.07 * bulk, 0.26, 0.135 * bulk], [0, 0, -0.1]);
  }
  if (def.emblem) {
    const emblemMat = mats.glow || mats.accent;
    addMesh(spine, sphereGeo(0.055, 1), emblemMat, [0, 0.3, 0.14 * bulk]);
  }

  const chest = new THREE.Group();
  chest.position.y = 0.44;
  spine.add(chest);

  // Neck + head
  addMesh(chest, capsuleGeo(0.055, 0.06), mats.skin, [0, 0.04, 0]);
  const head = new THREE.Group();
  head.position.y = 0.09;
  chest.add(head);
  const headR = 0.135 * (build === 'heavy' ? 1.06 : 1);
  addMesh(head, sphereGeo(headR, 2), mats.skin, [0, headR * 0.9, 0]);
  // Eyes give the low-poly face a clear facing direction.
  addMesh(head, boxGeo(0.032, 0.022, 0.02), mats.dark, [0.048, headR * 0.95, headR * 0.9]);
  addMesh(head, boxGeo(0.032, 0.022, 0.02), mats.dark, [-0.048, headR * 0.95, headR * 0.9]);

  // Hair / headgear
  if (def.hair === 'spiky') {
    addMesh(head, sphereGeo(headR * 1.02, 1), mats.hair, [0, headR * 1.05, -0.01], [0, 0, 0], [1, 0.72, 1]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI - Math.PI * 0.5;
      addMesh(head, coneGeo(0.05, 0.13, 5), mats.hair,
        [Math.sin(a) * 0.09, headR * 1.5, Math.cos(a) * 0.04 - 0.03],
        [-0.35 * Math.cos(a), 0, -Math.sin(a) * 0.4]);
    }
  } else if (def.hair === 'ponytail') {
    addMesh(head, sphereGeo(headR * 1.02, 1), mats.hair, [0, headR * 1.02, -0.01], [0, 0, 0], [1, 0.8, 1]);
    const tail = addMesh(head, capsuleGeo(0.045, 0.3), mats.hair, [0, headR * 0.7, -0.16], [Math.PI * 0.32, 0, 0]);
    tail.name = 'ponytail';
  } else if (def.hair === 'buns') {
    addMesh(head, sphereGeo(headR * 1.03, 1), mats.hair, [0, headR * 1.03, -0.01], [0, 0, 0], [1, 0.78, 1]);
    addMesh(head, sphereGeo(0.085, 1), mats.hair, [0.135, headR * 1.42, -0.02]);
    addMesh(head, sphereGeo(0.085, 1), mats.hair, [-0.135, headR * 1.42, -0.02]);
    if (def.colors.ribbon) {
      const ribbonMat = material(def.colors.ribbon);
      allMats.push(ribbonMat);
      const r1 = addMesh(head, boxGeo(0.03, 0.2, 0.03), ribbonMat, [0.16, headR * 0.95, -0.05], [0.3, 0, 0]);
      const r2 = addMesh(head, boxGeo(0.03, 0.2, 0.03), ribbonMat, [-0.16, headR * 0.95, -0.05], [0.3, 0, 0]);
      r1.name = 'ribbonL'; r2.name = 'ribbonR';
    }
  } else if (def.hair === 'flat') {
    addMesh(head, boxGeo(0.26, 0.1, 0.24), mats.hair, [0, headR * 1.62, -0.01]);
    addMesh(head, boxGeo(0.24, 0.05, 0.22), mats.hair, [0, headR * 1.1, -0.03]);
  } else if (def.hair === 'mohawk') {
    addMesh(head, sphereGeo(headR * 0.98, 1), mats.hair, [0, headR * 0.98, -0.02], [0, 0, 0], [1, 0.6, 1]);
    for (let i = 0; i < 4; i++) {
      addMesh(head, coneGeo(0.045, 0.16, 4), mats.hair, [0, headR * (1.3 + i * 0.11), 0.04 - i * 0.06], [-0.15, 0, 0]);
    }
  } else if (def.hair === 'bald') {
    // no hair mesh
  } else if (def.hair === 'hood') {
    addMesh(head, boxGeo(0.34, 0.3, 0.32), mats.secondary, [0, headR * 1.15, -0.03]);
    addMesh(head, boxGeo(0.24, 0.14, 0.24), mats.dark, [0, headR * 0.95, 0.06]);
  } else {
    addMesh(head, sphereGeo(headR * 1.01, 1), mats.hair, [0, headR * 1.04, -0.01], [0, 0, 0], [1, 0.8, 1]);
  }

  if (def.headband) {
    addMesh(head, boxGeo(headR * 2.15, 0.055, headR * 2.1), mats.secondary, [0, headR * 1.06, 0]);
    const rb1 = addMesh(head, boxGeo(0.045, 0.22, 0.02), mats.secondary, [-0.14, headR * 0.85, -0.12], [0.5, 0.2, 0.25]);
    const rb2 = addMesh(head, boxGeo(0.04, 0.2, 0.02), mats.secondary, [-0.17, headR * 0.76, -0.16], [0.7, 0.3, 0.35]);
    rb1.name = 'bandL'; rb2.name = 'bandR';
  }
  if (def.mask) {
    addMesh(head, boxGeo(headR * 2.02, 0.075, 0.03), mats.dark, [0, headR * 0.98, headR * 0.88]);
  }
  if (def.hat === 'whale') {
    const hatMat = mats.secondary;
    addMesh(head, coneGeo(0.19, 0.26, 8), hatMat, [0, headR * 1.8, -0.02]);
    addMesh(head, boxGeo(0.5, 0.05, 0.16), hatMat, [0, headR * 1.45, -0.02]);
  }

  // Arms
  const armR = 0.062 * bulk;
  const arms = {};
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const shoulder = new THREE.Group();
    shoulder.position.set(0.205 * bulk * s, 0.02, 0);
    chest.add(shoulder);
    addMesh(shoulder, sphereGeo(0.075 * bulk, 1), mats.primary);
    addMesh(shoulder, capsuleGeo(armR, 0.26), mats.primary, [0, -0.15, 0]);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);
    addMesh(elbow, capsuleGeo(armR * 0.92, 0.24), mats.skin, [0, -0.13, 0]);

    const wrist = new THREE.Group();
    wrist.position.y = -0.26;
    elbow.add(wrist);
    addMesh(wrist, boxGeo(0.1, 0.1, 0.1), def.gloves ? mats.secondary : mats.skin, [0, -0.03, 0]);

    arms[side] = { shoulder, elbow, wrist };
  }

  // Legs
  const legR = 0.078 * bulk;
  const legs = {};
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const hip = new THREE.Group();
    hip.position.set(0.105 * bulk * s, -0.04, 0);
    hips.add(hip);
    addMesh(hip, capsuleGeo(legR, 0.36), def.pants ? mats.primary : mats.skin, [0, -0.2, 0]);

    const knee = new THREE.Group();
    knee.position.y = -0.4;
    hip.add(knee);
    addMesh(knee, capsuleGeo(legR * 0.82, 0.32), def.pants ? mats.primary : mats.skin, [0, -0.18, 0]);

    const ankle = new THREE.Group();
    ankle.position.y = -0.38;
    knee.add(ankle);
    addMesh(ankle, boxGeo(0.11, 0.07, 0.24), def.boots ? mats.secondary : mats.dark, [0, -0.02, 0.05]);

    legs[side] = { hip, knee, ankle };
  }

  // Cape / coat tails: a light two-sided plane that sways behind the fighter.
  let cape = null;
  if (def.cape) {
    const capeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.capeColor ?? palette.secondary),
      side: THREE.DoubleSide,
      roughness: 0.82,
      flatShading: true,
    });
    allMats.push(capeMat);
    cape = new THREE.Mesh(new THREE.PlaneGeometry(0.54 * bulk, 0.95 * bulk, 1, 4), capeMat);
    cape.position.set(0, -0.5, -0.15);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    chest.add(cape);
  }

  const rig = {
    def,
    root,
    joints: {
      hips, spine, chest, head,
      shL: arms.L.shoulder, elL: arms.L.elbow, wrL: arms.L.wrist,
      shR: arms.R.shoulder, elR: arms.R.elbow, wrR: arms.R.wrist,
      hipL: legs.L.hip, kneeL: legs.L.knee, ankL: legs.L.ankle,
      hipR: legs.R.hip, kneeR: legs.R.knee, ankR: legs.R.ankle,
    },
    mats: allMats,
    time: 0,
    flash: 0,
    rootScale: height / 1.78,
    update(dt) {
      this.time += dt;
      const t = this.time;
      const j = this.joints;
      // Secondary motion: headband ribbons, ponytail and hair all sway.
      const sway = Math.sin(t * 5.2) * 0.13 + Math.sin(t * 2.1) * 0.06;
      const bandL = j.head.getObjectByName('bandL');
      const bandR = j.head.getObjectByName('bandR');
      if (bandL) bandL.rotation.z = 0.25 + sway;
      if (bandR) bandR.rotation.z = 0.35 + sway * 1.2;
      const tail = j.head.getObjectByName('ponytail');
      if (tail) tail.rotation.x = 0.32 + Math.sin(t * 4.4) * 0.1;
      const r1 = j.head.getObjectByName('ribbonL');
      const r2 = j.head.getObjectByName('ribbonR');
      if (r1) r1.rotation.z = 0.2 + sway * 0.8;
      if (r2) r2.rotation.z = -0.2 - sway * 0.8;
      if (cape) {
        cape.rotation.x = 0.16 + Math.sin(t * 2.6) * 0.07 + Math.max(0, j.chest.rotation.x) * 0.5;
        cape.rotation.z = Math.sin(t * 1.9) * 0.05;
      }

      if (this.flash > 0) {
        this.flash = Math.max(0, this.flash - dt * 4);
        for (const m of allMats) {
          if (m.emissive) m.emissive.setRGB(this.flash * 0.9, this.flash * 0.5, this.flash * 0.5);
          if (m.emissive) m.emissiveIntensity = 1;
        }
      } else if (this._flashed) {
        for (const m of allMats) if (m.emissive) m.emissive.setRGB(0, 0, 0);
        this._flashed = false;
      }
      if (this.flash > 0) this._flashed = true;
    },
    setFlash(amount = 1) { this.flash = amount; },
    setGlow(on) {
      if (!mats.glow) return;
      mats.glow.color.setRGB(on ? 1 : 0.3, on ? 0.4 : 0.1, on ? 1 : 0.35);
    },
    dispose() {
      // Geometries are cached and shared between characters, so only
      // per-character materials are released here.
      root.parent?.remove(root);
      for (const m of allMats) m.dispose?.();
    },
  };

  root.scale.setScalar(rig.rootScale);
  return rig;
}
