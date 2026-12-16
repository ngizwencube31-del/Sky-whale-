import * as THREE from 'three';
import {addLighting, boxMesh, mat, glowMat, rand, textureAnisotropy} from '../core/engine.js';
import {surface} from './assets.js';

/* ------------------------------------------------------------------ helpers */

function skyTexture(colors) {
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

function skyDome(colors) {
  const geo = new THREE.SphereGeometry(70, 24, 16);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: skyTexture(colors), side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -10;
  return mesh;
}

/** Sparse floating dust / rain / petal particles. */
export function makeParticles({ count = 220, area = [22, 12, 16], size = 0.06, color = '#9fe8ff', vy = -3, vx = 0, vz = 0, opacity = 0.75, mode = 'points' } = {}) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = rand(-area[0] / 2, area[0] / 2);
    positions[i * 3 + 1] = rand(0, area[1]);
    positions[i * 3 + 2] = rand(-area[2] / 2, area[2] / 2);
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: new THREE.Color(color),
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
    blending: mode === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  const vel = { vy, vx, vz };
  return {
    object: points,
    update(dt, t = 0) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        arr[i3] += (vel.vx + Math.sin(t * 0.9 + seeds[i] * 6.28) * 0.35) * dt;
        arr[i3 + 1] += vel.vy * dt;
        arr[i3 + 2] += vel.vz * dt;
        if (arr[i3 + 1] < -0.2) {
          arr[i3] = rand(-area[0] / 2, area[0] / 2);
          arr[i3 + 1] = area[1];
          arr[i3 + 2] = rand(-area[2] / 2, area[2] / 2);
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Rows of low-poly crowd silhouettes that bob in unison. */
function makeCrowd({ rows = 4, perRow = 26, spread = 26, colors = ['#0b1226', '#131c38', '#1b2547'] } = {}) {
  const group = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(0.22, 0.5, 3, 7);
  const bodies = [];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      const m = new THREE.Mesh(geo, mat(colors[(i + r) % colors.length], { roughness: 0.95 }));
      const x = (i / (perRow - 1) - 0.5) * spread + rand(-0.2, 0.2);
      const z = -7.4 - r * 1.15;
      m.position.set(x, 0.55 + r * 0.42, z);
      m.rotation.y = rand(-0.4, 0.4);
      m.scale.setScalar(rand(0.85, 1.15));
      group.add(m);
      bodies.push({ mesh: m, phase: Math.random() * 6.28, baseY: m.position.y });
    }
  }
  return {
    object: group,
    update(dt, t) {
      for (const b of bodies) {
        b.mesh.position.y = b.baseY + Math.sin(t * 3 + b.phase) * 0.055;
        b.mesh.rotation.z = Math.sin(t * 5 + b.phase) * 0.05;
      }
    },
  };
}

function ringFloor(radius, color, emissive = 1.4) {
  const geo = new THREE.RingGeometry(radius - 0.14, radius, 64);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.75, side: THREE.DoubleSide, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.material.color.multiplyScalar(emissive);
  return m;
}

/** Canvas texture for the arena floor markings. */
function floorTexture(base, accent, rings = 4) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  for (let i = 1; i <= rings; i++) {
    ctx.lineWidth = i === 1 ? 6 : 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, (size / 2 - 12) * (i / rings), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = accent;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(a) * size * 0.22, size / 2 + Math.sin(a) * size * 0.22);
    ctx.lineTo(size / 2 + Math.cos(a) * size * 0.46, size / 2 + Math.sin(a) * size * 0.46);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = textureAnisotropy(8);
  return tex;
}

/* -------------------------------------------------------------- fight stages */

export function buildFightStage(stageDef) {
  const group = new THREE.Group();
  const updates = [];
  const accent = stageDef.accent;

  group.add(skyDome(stageDef.sky));

  const lights = addLighting(group, {
    hemi: [stageDef.sky[1], '#05060f'],
    hemiIntensity: 0.7,
    sun: '#ffffff',
    sunIntensity: stageDef.id === 'castle' ? 2.1 : 1.5,
    rim: accent,
    rimIntensity: 1.5,
  });

  const floorTex = floorTexture('#11141f', accent, 5);
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(9.4, 9.6, 0.6, 48),
    // Authored neon albedo, real concrete relief on top.
    surface(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.35 }),
      'concrete', { repeat: 6, normalScale: 0.3, roughness: false }),
  );
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  group.add(floor);

  group.add(ringFloor(9.3, accent));

  // Outer darkness ring so the arena reads as a platform in space.
  const below = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#05070f', roughness: 1 }));
  below.rotation.x = -Math.PI / 2;
  below.position.y = -0.62;
  group.add(below);

  const pillars = new THREE.Group();
  group.add(pillars);

  if (stageDef.id === 'storm') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = rand(2.2, 5.4);
      const p = boxMesh(0.9, h, 0.9, mat('#20263a'), Math.cos(a) * 11.5, h / 2 - 0.3, Math.sin(a) * 11.5);
      p.rotation.y = rand(0, 3);
      p.rotation.z = rand(-0.12, 0.12);
      pillars.add(p);
      const glowTop = boxMesh(1.1, 0.08, 1.1, glowMat(accent, 1.1), p.position.x, h - 0.26, p.position.z);
      pillars.add(glowTop);
    }
    const rain = makeParticles({ count: 420, area: [26, 16, 22], size: 0.055, color: '#bcdcff', vy: -14, vx: 1.6, opacity: 0.5 });
    group.add(rain.object);
    updates.push(rain.update);

    const puff = makeParticles({ count: 90, area: [24, 3, 18], size: 0.22, color: '#334', vy: 0.5, opacity: 0.22, mode: 'glow' });
    group.add(puff.object);
    updates.push(puff.update);

    const flash = new THREE.PointLight('#cfe6ff', 0, 40, 2);
    flash.position.set(0, 9, -4);
    group.add(flash);
    let nextBolt = 2.5;
    let boltT = 0;
    updates.push((dt, t) => {
      nextBolt -= dt;
      if (nextBolt <= 0) { nextBolt = rand(3.5, 8); boltT = 0.45; flash.intensity = 60; }
      if (boltT > 0) {
        boltT -= dt;
        flash.intensity = Math.max(0, flash.intensity - dt * 150) * (Math.random() * 0.4 + 0.8);
      }
    });
  } else if (stageDef.id === 'castle') {
    // Torii gate + bell + wooden roof planks.
    const wood = mat('#4a2a17', { roughness: 0.85 });
    const red = mat('#a3231f', { roughness: 0.7 });
    for (let i = -3; i <= 3; i++) {
      const plank = boxMesh(2.6, 0.08, 0.5, wood, 0, 0.02, i * 2.6);
      group.add(plank);
    }
    for (const x of [-4.4, 4.4]) {
      group.add(boxMesh(0.55, 6.2, 0.55, red, x, 2.8, -8.4));
    }
    group.add(boxMesh(10.4, 0.6, 0.75, red, 0, 6.0, -8.4));
    group.add(boxMesh(12.2, 0.42, 0.9, mat('#2a1510'), 0, 6.4, -8.4));
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.5, 12), mat('#d9a441', { metalness: 0.7, roughness: 0.35 }));
    bell.position.set(0, 4.5, -6.6);
    bell.castShadow = true;
    group.add(bell);
    const glowLantern = glowMat('#ffb02e', 1.5);
    for (const x of [-6.5, 6.5]) {
      const lantern = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), glowLantern);
      lantern.position.set(x, 3.4, -5.2);
      group.add(lantern);
      const pl = new THREE.PointLight('#ffb02e', 12, 12, 2);
      pl.position.copy(lantern.position);
      group.add(pl);
      updates.push((dt, t) => { lantern.position.y = 3.4 + Math.sin(t * 1.4 + x) * 0.12; });
    }
    const petals = makeParticles({ count: 200, area: [24, 12, 18], size: 0.09, color: '#ffc2d4', vy: -1.1, vx: 0.7, opacity: 0.85 });
    group.add(petals.object);
    updates.push(petals.update);
  } else if (stageDef.id === 'coliseum') {
    // Neon grid + holographic rings + throne.
    const gridMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.24, toneMapped: false });
    for (let i = -12; i <= 12; i++) {
      const a = boxMesh(0.05, 0.02, 24, gridMat, i * 1.4, 0.02, 0);
      const b = boxMesh(24, 0.02, 0.05, gridMat, 0, 0.02, i * 1.4);
      group.add(a, b);
    }
    const throne = new THREE.Group();
    throne.position.set(0, 0, -11);
    throne.add(boxMesh(2.6, 3.4, 1.6, mat('#120616', { roughness: 0.4, metalness: 0.5 }), 0, 1.7, 0));
    throne.add(boxMesh(3.4, 0.5, 2.2, mat('#1c0a24', { roughness: 0.4, metalness: 0.5 }), 0, 3.5, 0));
    const crest = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), glowMat('#b026ff', 2));
    crest.position.set(0, 4.5, 0);
    throne.add(crest);
    group.add(throne);
    const throneLight = new THREE.PointLight('#b026ff', 40, 30, 2);
    throneLight.position.set(0, 4.4, -10);
    group.add(throneLight);

    for (let i = 0; i < 5; i++) {
      const geo = new THREE.TorusGeometry(6 + i * 1.3, 0.03, 6, 64);
      const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? '#ff2e93' : accent), transparent: true, opacity: 0.35, toneMapped: false }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.5 + i * 0.7;
      group.add(ring);
      updates.push((dt, t) => {
        ring.rotation.z += dt * (0.12 + i * 0.03);
        ring.position.y = 2.5 + i * 0.7 + Math.sin(t * 0.8 + i) * 0.2;
      });
    }
    const crowd = makeCrowd({ rows: 3, perRow: 24, spread: 24, colors: ['#160a22', '#1e0d2e', '#26103a'] });
    group.add(crowd.object);
    updates.push(crowd.update);
    const sparkle = makeParticles({ count: 130, area: [22, 10, 16], size: 0.07, color: '#e9b3ff', vy: 0.8, opacity: 0.6, mode: 'glow' });
    group.add(sparkle.object);
    updates.push(sparkle.update);
  } else if (stageDef.id === 'harbor') {
    const plank = mat('#4a3524', { roughness: 0.9 });
    for (let i = -4; i <= 4; i++) {
      group.add(boxMesh(22, 0.12, 1.1, plank, 0, 0.02, i * 1.2));
    }
    // Whalebone arches: ribs curving over the ring.
    const bone = mat('#dcd6c4', { roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const z = -4 - i * 2.4;
      for (const s of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(4.2 - i * 0.35, 0.13, 6, 16, Math.PI * 0.62), bone);
        rib.position.set(0, 1.2, z);
        rib.rotation.set(0, s > 0 ? 0 : Math.PI, -0.35);
        rib.castShadow = true;
        group.add(rib);
      }
    }
    for (const x of [-7.4, 7.4]) {
      const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), glowMat('#ffd166', 1.4));
      lamp.position.set(x, 3.2, -4.5);
      group.add(lamp);
      const pl = new THREE.PointLight('#ffd166', 10, 14, 2);
      pl.position.copy(lamp.position);
      group.add(pl);
      updates.push((dt, t) => { lamp.position.y = 3.2 + Math.sin(t * 1.1 + x) * 0.1; });
    }
    const mist = makeParticles({ count: 120, area: [26, 4, 20], size: 0.35, color: '#a9e8ff', vy: 0.35, opacity: 0.12, mode: 'glow' });
    group.add(mist.object);
    updates.push(mist.update);
    const crowd = makeCrowd({ rows: 2, perRow: 18, spread: 20, colors: ['#0d1a1d', '#122428', '#173034'] });
    group.add(crowd.object);
    updates.push(crowd.update);
  }

  return {
    group,
    lights,
    update(dt, t) { for (const fn of updates) fn(dt, t); },
  };
}

/* -------------------------------------------------------------- the 3D lobby */

export function buildWhale() {
  const whale = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), mat('#1f5f8b', { roughness: 0.5, metalness: 0.2 }));
  body.scale.set(2.6, 1.15, 1.1);
  whale.add(body);
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 2), mat('#bfe6f5', { roughness: 0.6 }));
  belly.scale.set(2.2, 0.62, 0.9);
  belly.position.set(0, -0.42, 0.18);
  whale.add(belly);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.4, 5), mat('#1f5f8b'));
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-2.9, 0.05, 0);
  whale.add(tail);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 4), mat('#2a80ab'));
    fin.rotation.set(0.2, 0, s * 2.3);
    fin.position.set(-0.6, -0.3, s * 1.0);
    whale.add(fin);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: '#071018' }));
    eye.position.set(1.9, 0.16, s * 0.62);
    whale.add(eye);
  }
  // Glowing rune lines along the flank
  for (let i = 0; i < 5; i++) {
    const rune = boxMesh(0.5, 0.05, 0.05, glowMat('#22e6ff', 1.6), 1.1 - i * 0.55, -0.1, 0.95);
    whale.add(rune);
  }
  return whale;
}

export function buildLobby() {
  const group = new THREE.Group();
  const updates = [];
  const lights = addLighting(group, { hemi: ['#3d5a9a', '#080a16'], hemiIntensity: 0.85, sun: '#cfe6ff', sunIntensity: 1.5, rim: '#ff2e93', rimIntensity: 1.4 });

  // Floor
  const floorTex = floorTexture('#0d1122', '#22e6ff', 6);
  floorTex.repeat.set(3, 3);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
    surface(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.5 }),
      'concrete', { repeat: 10, normalScale: 0.26, roughness: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Neon strips in the floor
  for (let i = -2; i <= 2; i++) {
    group.add(boxMesh(40, 0.02, 0.08, glowMat(i % 2 ? '#ff2e93' : '#22e6ff', 1.4), 0, 0.02, i * 6.5));
  }

  // Ceiling truss + spot lights
  for (let i = -1; i <= 1; i++) {
    group.add(boxMesh(40, 0.3, 0.3, mat('#1b2338'), 0, 8.4, i * 8));
  }
  const spots = [];
  for (const x of [-9, 0, 9]) {
    const light = new THREE.SpotLight('#bfe6ff', 40, 26, Math.PI / 5, 0.5, 1.6);
    light.position.set(x, 8, 2);
    light.target.position.set(x * 0.4, 0, -2);
    group.add(light, light.target);
    spots.push(light);
  }

  // Walls
  const wallMat = mat('#0a0f20', { roughness: 0.9 });
  group.add(boxMesh(44, 9, 0.6, wallMat, 0, 4.2, -19));
  group.add(boxMesh(0.6, 9, 40, wallMat, -19.5, 4.2, 0));
  group.add(boxMesh(0.6, 9, 40, wallMat, 19.5, 4.2, 0));
  group.add(boxMesh(44, 0.6, 40, mat('#070a14'), 0, 8.7, 0));

  // Back wall signage
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024; signCanvas.height = 256;
  const sctx = signCanvas.getContext('2d');
  const grad = sctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#22e6ff');
  grad.addColorStop(0.5, '#ff2e93');
  grad.addColorStop(1, '#ffb02e');
  sctx.fillStyle = '#05060f';
  sctx.fillRect(0, 0, 1024, 256);
  sctx.font = 'bold 132px "Segoe UI", sans-serif';
  sctx.textAlign = 'center';
  sctx.fillStyle = grad;
  sctx.fillText('SKYWHALE ARCADE', 512, 168);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
  sign.position.set(0, 6.4, -18.5);
  group.add(sign);

  // Floating whale mascot
  const whale = buildWhale();
  whale.position.set(0, 5.2, -9);
  whale.rotation.y = -0.35;
  group.add(whale);
  const whaleLight = new THREE.PointLight('#22e6ff', 26, 26, 2);
  whaleLight.position.set(0, 4.6, -9);
  group.add(whaleLight);
  updates.push((dt, t) => {
    whale.position.y = 5.2 + Math.sin(t * 0.9) * 0.22;
    whale.rotation.z = Math.sin(t * 0.7) * 0.05;
    whale.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.18;
    whaleLight.intensity = 22 + Math.sin(t * 2.2) * 6;
  });

  // Cabinets — three stations with marquee screens.
  const stations = [];
  const cabinetDefs = [
    { id: 'fighter', x: -7.2, color: '#ff2e93', label: 'STORM CIRCUIT', sub: '3D FIGHTER' },
    { id: 'kart', x: 0, color: '#22e6ff', label: 'SKY KART', sub: 'HYPERDRIVE GP' },
    { id: 'brawler', x: 7.2, color: '#7dff6b', label: 'NEON DOCKS', sub: 'STREET BRAWL' },
  ];
  for (const def of cabinetDefs) {
    const cab = new THREE.Group();
    cab.position.set(def.x, 0, -13.5);
    cab.add(boxMesh(2.4, 2.1, 1.7, mat('#101527', { roughness: 0.6, metalness: 0.35 }), 0, 1.05, 0));
    cab.add(boxMesh(2.6, 0.5, 1.9, mat('#1a2138'), 0, 2.25, 0));
    // Angled screen
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 1.15),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(def.color), toneMapped: false }),
    );
    screen.position.set(0, 1.55, 0.87);
    screen.rotation.x = -0.12;
    cab.add(screen);
    // Marquee
    const marqueeCanvas = document.createElement('canvas');
    marqueeCanvas.width = 512; marqueeCanvas.height = 128;
    const mctx = marqueeCanvas.getContext('2d');
    mctx.fillStyle = '#080b16';
    mctx.fillRect(0, 0, 512, 128);
    mctx.fillStyle = def.color;
    mctx.font = 'bold 54px "Segoe UI", sans-serif';
    mctx.textAlign = 'center';
    mctx.fillText(def.label, 256, 62);
    mctx.font = 'bold 26px "Segoe UI", sans-serif';
    mctx.fillStyle = '#dfe9ff';
    mctx.fillText(def.sub, 256, 100);
    const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
    marqueeTex.colorSpace = THREE.SRGBColorSpace;
    const marquee = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58), new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false }));
    marquee.position.set(0, 2.62, 0.95);
    cab.add(marquee);
    // Control panel + joysticks
    cab.add(boxMesh(2.5, 0.18, 1.1, mat('#20283f'), 0, 1.15, 1.15));
    for (const s of [-0.55, 0.55]) {
      cab.add(boxMesh(0.1, 0.34, 0.1, mat('#c7d3ea'), s, 1.36, 1.2));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glowMat(def.color, 1.2));
      ball.position.set(s, 1.56, 1.2);
      cab.add(ball);
    }
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), glowMat(i % 2 ? '#ffb02e' : def.color, 1.1));
      btn.position.set(-0.2 + i * 0.18, 1.26, 1.34);
      cab.add(btn);
    }
    const cabLight = new THREE.PointLight(def.color, 14, 9, 2);
    cabLight.position.set(0, 2.3, 1.6);
    cab.add(cabLight);
    group.add(cab);

    const stationPos = new THREE.Vector3(def.x, 0, -11.2);
    stations.push({ ...def, position: stationPos, object: cab, screen, light: cabLight });
  }

  // Tournament podium (right) and the arcade ladder gate (left).
  const podium = new THREE.Group();
  podium.position.set(12.5, 0, -6);
  podium.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.5, 8), mat('#1b2237', { metalness: 0.5, roughness: 0.4 })));
  const trophy = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 5), glowMat('#ffb02e', 1.5));
  trophy.position.y = 1.3;
  podium.add(trophy);
  group.add(podium);
  const towerLight = new THREE.PointLight('#ffb02e', 16, 14, 2);
  towerLight.position.set(12.5, 2.6, -6);
  group.add(towerLight);

  const gate = new THREE.Group();
  gate.position.set(-12.5, 0, -6);
  for (const s of [-1.4, 1.4]) gate.add(boxMesh(0.34, 4.2, 0.34, mat('#2a1b3d'), s, 2.1, 0));
  gate.add(boxMesh(3.4, 0.4, 0.4, mat('#2a1b3d'), 0, 4.1, 0));
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#8a5cff'), transparent: true, opacity: 0.35, side: THREE.DoubleSide, toneMapped: false }));
  portal.position.set(0, 2, 0);
  gate.add(portal);
  group.add(gate);
  const portalLight = new THREE.PointLight('#8a5cff', 18, 14, 2);
  portalLight.position.set(-12.5, 2.2, -5.4);
  group.add(portalLight);

  stations.push({ id: 'tournament', name: 'Grand Tournament', color: '#ffb02e', position: new THREE.Vector3(12.5, 0, -4.2), object: podium });
  stations.push({ id: 'arcade', name: 'Arcade Ladder', color: '#8a5cff', position: new THREE.Vector3(-11.2, 0, -4.2), object: gate });

  // Side décor: rope barriers and plants
  for (let i = 0; i < 8; i++) {
    const x = -16 + i * 4.5;
    group.add(boxMesh(0.12, 0.9, 0.12, mat('#c9a227', { metalness: 0.8, roughness: 0.3 }), x, 0.45, 6));
  }

  return {
    group,
    lights,
    stations,
    update(dt, t) {
      for (const fn of updates) fn(dt, t);
      portal.material.opacity = 0.28 + Math.sin(t * 2.4) * 0.12;
      trophy.rotation.y += dt * 0.8;
      trophy.position.y = 1.3 + Math.sin(t * 1.6) * 0.08;
    },
  };
}

/* ---------------------------------------------------------- brawler street */

export function buildStreet() {
  const group = new THREE.Group();
  const updates = [];
  const lights = addLighting(group, { hemi: ['#4a5f9a', '#08060f'], hemiIntensity: 0.7, sun: '#9ec6ff', sunIntensity: 0.9, sunPos: [-6, 12, 6], rim: '#ff2e93', rimIntensity: 1.6 });

  const road = new THREE.Mesh(new THREE.PlaneGeometry(70, 10), new THREE.MeshStandardMaterial({ color: '#14161f', roughness: 0.85, metalness: 0.2 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -0.02, 3);
  road.receiveShadow = true;
  group.add(road);

  // Sidewalk where the fight happens
  const walkMat = new THREE.MeshStandardMaterial({ map: floorTexture('#1b1e2c', '#3a4260', 2), roughness: 0.9 });
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(70, 12), walkMat);
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(0, 0, -4);
  walk.receiveShadow = true;
  group.add(walk);

  // Kerb + centre line
  group.add(boxMesh(70, 0.25, 0.35, mat('#2a2f42'), 0, 0.1, 1.4));
  for (let i = -10; i < 10; i++) {
    group.add(boxMesh(2.4, 0.01, 0.16, mat('#c9c04a'), i * 4, 0.01, 6));
  }

  // Buildings with lit windows
  for (let i = 0; i < 7; i++) {
    const h = rand(8, 18);
    const w = rand(5, 8);
    const b = boxMesh(w, h, 4, mat(i % 2 ? '#101526' : '#0c1020'), -24 + i * 8, h / 2, -12);
    group.add(b);
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 3 === 0 ? '#ffd166' : '#22e6ff'), toneMapped: false, transparent: true, opacity: 0.75 });
    for (let wy = 0; wy < Math.floor(h / 3); wy++) {
      for (let wx = 0; wx < 3; wx++) {
        if (Math.random() > 0.55) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), winMat);
        win.position.set(-24 + i * 8 - w / 2 + 1.2 + wx * 2.1, 2.4 + wy * 2.6, -9.95);
        group.add(win);
      }
    }
  }

  // Neon shop signs
  const signColors = ['#ff2e93', '#22e6ff', '#7dff6b', '#ffb02e'];
  signColors.forEach((color, i) => {
    const sign = boxMesh(rand(2.4, 4), 0.9, 0.12, glowMat(color, 1.3), -18 + i * 11, rand(3.2, 5.2), -9.8);
    group.add(sign);
    const pl = new THREE.PointLight(color, 12, 12, 2);
    pl.position.set(sign.position.x, sign.position.y - 0.5, -7);
    group.add(pl);
    updates.push((dt, t) => {
      const flicker = Math.random() < 0.02 ? 0.4 : 1;
      sign.material.color.setScalar(flicker);
      pl.intensity = 10 * flicker;
    });
  });

  // Street lamps
  for (const x of [-14, -4, 6, 16]) {
    group.add(boxMesh(0.18, 5.2, 0.18, mat('#242a3d'), x, 2.6, 1.9));
    const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), glowMat('#bfe6ff', 1.4));
    lamp.position.set(x, 5.2, 1.9);
    group.add(lamp);
    const pl = new THREE.PointLight('#bfe6ff', 18, 16, 2);
    pl.position.set(x, 5.1, 1.9);
    group.add(pl);
  }

  // Parked car blocking the far end
  const car = new THREE.Group();
  car.position.set(6, 0, -1);
  car.rotation.y = 0.15;
  car.add(boxMesh(4.2, 0.9, 1.8, mat('#7a1f2a', { metalness: 0.6, roughness: 0.35 }), 0, 0.65, 0));
  car.add(boxMesh(2.2, 0.7, 1.6, mat('#101526', { metalness: 0.5, roughness: 0.2 }), -0.2, 1.3, 0));
  for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), mat('#0a0c12'));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.36, z);
    car.add(wheel);
  }
  group.add(car);

  const mist = makeParticles({ count: 140, area: [44, 5, 16], size: 0.25, color: '#8bb6ff', vy: 0.4, opacity: 0.1, mode: 'glow' });
  group.add(mist.object);
  updates.push(mist.update);

  return { group, lights, update(dt, t) { for (const fn of updates) fn(dt, t); } };
}
