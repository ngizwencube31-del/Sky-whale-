import * as THREE from 'three';
import { surface } from './assets.js';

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

/** Soft radial blob used as a contact shadow under every character. */
let blobTexture = null;
function getBlobTexture() {
  if (blobTexture) return blobTexture;
  // Built as raw pixel data (no <canvas>) so the headless test harness can
  // construct rigs without a DOM.
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const i = (y * size + x) * 4;
      data[i + 3] = Math.round(Math.pow(1 - d, 2.2) * 255);
    }
  }
  blobTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  blobTexture.colorSpace = THREE.SRGBColorSpace;
  blobTexture.magFilter = THREE.LinearFilter;
  blobTexture.minFilter = THREE.LinearFilter;
  blobTexture.needsUpdate = true;
  return blobTexture;
}

/** Cached geometries are shared by every rig; teardown must skip them. */
export function isSharedGeometry(candidate) {
  if (!candidate) return false;
  for (const geometry of geomCache.values()) if (geometry === candidate) return true;
  return false;
}

function capsuleGeo(radius, length) {
  const key = `c${radius.toFixed(3)}:${length.toFixed(3)}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.CapsuleGeometry(radius, length, 6, 14));
  return geomCache.get(key);
}

function boxGeo(w, h, d) {
  const key = `b${w}:${h}:${d}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geomCache.get(key);
}

function sphereGeo(r, detail = 1) {
  const key = `s${r}:${detail}`;
  if (!geomCache.has(key)) {
    const wide = detail >= 2 ? 22 : 14;
    const high = detail >= 2 ? 16 : 10;
    geomCache.set(key, new THREE.SphereGeometry(r, wide, high));
  }
  return geomCache.get(key);
}

function cylinderGeo(rTop, rBottom, height, seg = 14) {
  const key = `y${rTop.toFixed(3)}:${rBottom.toFixed(3)}:${height.toFixed(3)}:${seg}`;
  if (!geomCache.has(key)) geomCache.set(key, new THREE.CylinderGeometry(rTop, rBottom, height, seg));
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
    // Smooth shading + the scene environment map is what separates a sculpted
    // figure from a stack of boxes.
    flatShading: opts.flat ?? false,
    envMapIntensity: opts.env ?? 0.85,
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
  // Albedo stays data-driven per fighter; the real PBR maps supply the weave,
  // grain and brushed-metal response that makes the primitives read as cloth.
  const mats = {
    skin: material(palette.skin, { roughness: 0.52, env: 0.7 }),
    primary: surface(material(palette.primary, { roughness: 0.88, env: 0.55 }), 'fabric', { repeat: 3, normalScale: 0.5 }),
    secondary: surface(material(palette.secondary, { roughness: 0.74, env: 0.6 }), 'leather', { repeat: 2, normalScale: 0.45 }),
    accent: surface(material(palette.accent, { roughness: 0.38, metalness: 0.4 }), 'metal', { repeat: 2, normalScale: 0.3 }),
    hair: material(palette.hair, { roughness: 0.78, env: 0.5 }),
    dark: material(palette.dark, { roughness: 0.82, env: 0.4 }),
    eye: material('#f2ece2', { roughness: 0.22, env: 1 }),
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
  addMesh(hips, sphereGeo(0.185 * bulk, 2), mats.primary, [0, 0.02, 0], [0, 0, 0], [1, 0.62, 0.72]);
  addMesh(hips, cylinderGeo(0.185 * bulk, 0.175 * bulk, 0.075, 18), mats.secondary, [0, 0.115, 0], [0, 0, 0], [1, 1, 0.76]);

  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  // Torso: tapered elliptical cylinder reads as a rib cage rather than a slab.
  const chestW = 0.42 * bulk;
  addMesh(spine, cylinderGeo(chestW * 0.5, chestW * 0.41, 0.34, 16), mats.primary, [0, 0.19, 0], [0, 0, 0], [1, 1, 0.62]);
  addMesh(spine, cylinderGeo(chestW * 0.52, chestW * 0.5, 0.14, 16), mats.primary, [0, 0.38, 0], [0, 0, 0], [1, 1, 0.64]);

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
  // Skull + tapered jaw.
  addMesh(head, sphereGeo(headR, 2), mats.skin, [0, headR * 0.9, 0], [0, 0, 0], [1, 1.06, 0.96]);
  addMesh(head, sphereGeo(headR * 0.8, 2), mats.skin, [0, headR * 0.64, 0.012], [0, 0, 0], [0.9, 0.8, 0.88]);
  // Ears.
  for (const s of [-1, 1]) {
    addMesh(head, sphereGeo(headR * 0.24, 1), mats.skin, [s * headR * 0.95, headR * 0.86, 0], [0, 0, 0], [0.5, 1, 0.8]);
  }
  // Nose.
  addMesh(head, coneGeo(0.026, 0.058, 10), mats.skin, [0, headR * 0.84, headR * 0.92], [Math.PI * 0.5, 0, 0]);
  // Eyes, irises, brows: the single biggest readability win on a face.
  for (const s of [-1, 1]) {
    addMesh(head, sphereGeo(0.026, 2), mats.eye, [s * 0.052, headR * 0.95, headR * 0.83], [0, 0, 0], [1, 0.9, 0.55]);
    addMesh(head, sphereGeo(0.013, 2), mats.dark, [s * 0.055, headR * 0.95, headR * 0.895]);
    addMesh(head, boxGeo(0.06, 0.013, 0.018), mats.hair, [s * 0.053, headR * 1.08, headR * 0.86], [0, 0, -s * 0.16]);
  }
  // Mouth.
  addMesh(head, boxGeo(0.048, 0.011, 0.012), mats.dark, [0, headR * 0.7, headR * 0.9]);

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
    if (def.gloves) {
      addMesh(wrist, sphereGeo(0.058, 1), mats.secondary, [0, -0.035, 0], [0, 0, 0], [1, 1.05, 0.9]);
      addMesh(wrist, cylinderGeo(0.058, 0.052, 0.04, 12), mats.accent, [0, 0.02, 0], [0, 0, 0], [1, 1, 0.95]);
    } else {
      addMesh(wrist, sphereGeo(0.052, 1), mats.skin, [0, -0.03, 0], [0, 0, 0], [1, 1.1, 0.72]);
      for (let i = 0; i < 4; i++) {
        addMesh(wrist, capsuleGeo(0.011, 0.042), mats.skin, [-0.03 + i * 0.02, -0.075, 0.012], [0.2, 0, 0]);
      }
      addMesh(wrist, capsuleGeo(0.012, 0.03), mats.skin, [0.05, -0.045, 0.022], [0, 0, 0.9]);
    }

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
    addMesh(ankle, sphereGeo(0.085, 2), def.boots ? mats.secondary : mats.dark, [0, -0.02, 0.04], [0, 0, 0], [1.05, 0.7, 1.55]);
    addMesh(ankle, boxGeo(0.115, 0.022, 0.25), mats.dark, [0, -0.058, 0.05]);
    if (def.boots) addMesh(ankle, cylinderGeo(0.075, 0.068, 0.13, 12), mats.secondary, [0, 0.04, 0]);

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

  // Contact shadow keeps the fighter planted on the stage even when the key
  // light's shadow map is too soft to read at gameplay distance.
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: getBlobTexture(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.55,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.015;
  blob.renderOrder = 1;
  root.add(blob);

  const rig = {
    def,
    root,
    blob,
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
      // Keep the blob on the floor and shrink it as the fighter leaves it.
      const air = Math.max(0, this.root.position.y);
      const airScale = Math.max(0.45, 1 - air * 0.28);
      this.blob.position.y = 0.015 - air;
      this.blob.scale.setScalar(airScale);
      this.blob.material.opacity = 0.55 * airScale;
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
      // per-character materials (and the blob's own plane) are released here.
      root.parent?.remove(root);
      for (const m of allMats) m.dispose?.();
      blob.geometry.dispose();
      blob.material.dispose();
    },
  };

  root.scale.setScalar(rig.rootScale);
  return rig;
}
