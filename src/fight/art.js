/**
 * RED HORIZON — manga ink character renderer.
 *
 * Fighters are 2D skeletal figures drawn with canvas paths: heavy black
 * contours, two-tone cel shading, halftone shadow and motion arcs. There are no
 * bitmap sprites, so every pose is generated from the simulation state and the
 * animation never "steps" between frames.
 *
 * Local coordinate space: origin at the feet, +x forward, +y UP. The renderer
 * flips x by facing and maps to screen.
 */

/** Skeleton proportions in world units (~1 unit = 1 px at zoom 1). */
const BONES = {
  ankle: 13,
  knee: 56,
  hip: 94,
  waist: 104,
  chest: 140,
  neck: 154,
  head: 171,
  headR: 15.5,
  upperArm: 33,
  foreArm: 31,
  fist: 9,
  thigh: 40,
  shin: 43,
};

const OUTLINE = 3.4;
const D2R = Math.PI / 180;

/* ------------------------------------------------------------- ink helpers */

/** Darken/lighten a hex colour by a factor without pulling in a colour lib. */
export function shade(hex, factor) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

let halftone = null;
/** 45° dot screen used for shadow areas — the manga texture cue. */
function halftonePattern(ctx) {
  if (halftone) return halftone;
  const size = 7;
  const c = ctx.createPattern ? null : null;
  if (!c && typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  octx.fillStyle = 'rgba(8,6,10,0.55)';
  octx.beginPath();
  octx.arc(size / 2, size / 2, 1.15, 0, Math.PI * 2);
  octx.fill();
  halftone = ctx.createPattern(off, 'repeat');
  return halftone;
}

/** Draw a tapered limb with an ink contour, in local units. */
function limb(ctx, a, b, w1, w2, fill, dark) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.beginPath();
  ctx.moveTo(a.x + nx * w1, a.y + ny * w1);
  ctx.lineTo(b.x + nx * w2, b.y + ny * w2);
  ctx.arc(b.x, b.y, w2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  ctx.lineTo(a.x - nx * w1, a.y - ny * w1);
  ctx.arc(a.x, a.y, w1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  ctx.closePath();

  const g = ctx.createLinearGradient(a.x + nx * w1, a.y + ny * w1, b.x - nx * w2, b.y - ny * w2);
  g.addColorStop(0, shade(fill, 1.06));
  g.addColorStop(0.55, fill);
  g.addColorStop(1, dark ?? shade(fill, 0.74));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = '#100c12';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Filled, inked polygon from a list of local points. */
function poly(ctx, pts, fill, dark) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  const ys = pts.map((p) => p.y);
  const g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, shade(fill, 1.08));
  g.addColorStop(0.6, fill);
  g.addColorStop(1, dark ?? shade(fill, 0.72));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = '#100c12';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Point reached by walking `len` from `from` at `deg` (0 = straight down). */
function joint(from, deg, len) {
  const r = deg * D2R;
  return { x: from.x + Math.sin(r) * len, y: from.y - Math.cos(r) * len };
}

/* ------------------------------------------------------------------- poses */

/**
 * Build a pose for the current simulation state.
 * @param {import('./sim.js').Fighter} f
 * @param {number} t seconds since the match started (for idle motion)
 */
export function poseFor(f, t) {
  const p = {
    rootRot: 0,
    pelvisY: BONES.hip,
    lean: 4,
    head: 2,
    arms: [
      { upper: 26, fore: 64, back: false },   // front arm
      { upper: 12, fore: 78, back: true },    // rear arm
    ],
    legs: [
      { thigh: 10, shin: -12, back: false },
      { thigh: -12, shin: 10, back: true },
    ],
    crouch: 0,
    speedLines: 0,
    glow: 0,
  };

  const idleSway = Math.sin(t * 3.1) * 2.4;
  const walkSwing = Math.sin(t * 11) * 26;

  switch (f.state) {
    case 'walk':
      p.legs[0].thigh = 12 + walkSwing;
      p.legs[1].thigh = -12 - walkSwing;
      p.legs[0].shin = -14 - Math.max(0, -walkSwing) * 0.4;
      p.legs[1].shin = -14 - Math.max(0, walkSwing) * 0.4;
      p.lean = 7;
      p.arms[0].upper = 22 + idleSway;
      p.arms[1].upper = 10 - idleSway;
      break;
    case 'idle':
      p.arms[0].upper = 26 + idleSway;
      p.arms[1].upper = 12 - idleSway;
      p.lean = 4 + Math.sin(t * 3.1) * 0.7;
      break;
    case 'crouch':
      p.crouch = 34;
      p.pelvisY = BONES.hip - 34;
      p.legs[0].thigh = 62;
      p.legs[0].shin = -104;
      p.legs[1].thigh = 46;
      p.legs[1].shin = -96;
      p.lean = 14;
      p.arms[0].upper = 42;
      p.arms[0].fore = 54;
      break;
    case 'prejump':
      p.crouch = 20;
      p.pelvisY = BONES.hip - 20;
      p.legs[0].thigh = 52;
      p.legs[0].shin = -84;
      p.legs[1].thigh = 40;
      p.legs[1].shin = -76;
      break;
    case 'jump':
    case 'airattack':
    case 'airhit': {
      p.pelvisY = BONES.hip;
      p.legs[0].thigh = f.vy > 0 ? 46 : 22;
      p.legs[0].shin = f.vy > 0 ? -74 : -46;
      p.legs[1].thigh = f.vy > 0 ? 16 : -10;
      p.legs[1].shin = f.vy > 0 ? -52 : -26;
      p.arms[0].upper = f.vy > 0 ? 92 : 62;
      p.arms[0].fore = 18;
      p.arms[1].upper = f.vy > 0 ? 70 : 40;
      p.arms[1].fore = 34;
      break;
    }
    case 'land':
      p.crouch = 18;
      p.pelvisY = BONES.hip - 18;
      p.legs[0].thigh = 48;
      p.legs[0].shin = -78;
      p.legs[1].thigh = 36;
      p.legs[1].shin = -70;
      break;
    case 'blockstun':
    case 'hitstun':
      if (f.state === 'blockstun') {
        p.arms[0].upper = 62;
        p.arms[0].fore = -74;
        p.arms[1].upper = 48;
        p.arms[1].fore = -86;
        p.lean = 10;
        p.crouch = f.move?.stance === 'crouch' ? 26 : 0;
      } else {
        p.lean = -16;
        p.head = -12;
        p.arms[0].upper = -18;
        p.arms[0].fore = 30;
        p.arms[1].upper = -26;
        p.arms[1].fore = 18;
        p.legs[0].thigh = -8;
        p.legs[1].thigh = 16;
      }
      break;
    case 'knockdown':
    case 'ko':
      p.rootRot = -74;
      p.pelvisY = 22;
      p.arms[0].upper = 40;
      p.arms[0].fore = -10;
      p.arms[1].upper = 20;
      p.arms[1].fore = 0;
      p.legs[0].thigh = 24;
      p.legs[0].shin = -20;
      p.legs[1].thigh = 6;
      p.legs[1].shin = -10;
      break;
    case 'wakeup':
      p.crouch = 26;
      p.pelvisY = BONES.hip - 26;
      p.legs[0].thigh = 58;
      p.legs[0].shin = -92;
      p.legs[1].thigh = 44;
      p.legs[1].shin = -84;
      p.lean = 18;
      break;
    case 'dizzy': {
      const wob = Math.sin(t * 6) * 10;
      p.lean = wob;
      p.head = wob * 1.6;
      p.arms[0].upper = -22 + wob;
      p.arms[0].fore = 26;
      p.arms[1].upper = -30 - wob;
      p.arms[1].fore = 20;
      break;
    }
    case 'win':
      p.arms[0].upper = 150;
      p.arms[0].fore = 10;
      p.arms[1].upper = 120;
      p.arms[1].fore = 30;
      p.lean = -6;
      break;
    default:
      break;
  }

  // Overlay the current attack.
  const m = f.move;
  if (m && (f.state === 'attack' || f.state === 'airattack')) {
    const progress = Math.min(1, f.af / Math.max(1, m.startup + m.active * 0.5));
    const ext = Math.min(1, progress * 1.6);
    const id = m.id;
    p.speedLines = progress > 0.35 && progress < 0.95 ? 1 : 0;
    if (m.kind === 'special' || m.kind === 'super') p.glow = 1;

    if (id === 'projectile') {
      p.arms[0].upper = 88;
      p.arms[0].fore = -6;
      p.arms[1].upper = 70;
      p.arms[1].fore = -14;
      p.lean = 8;
      p.crouch = 8;
    } else if (id === 'dp') {
      p.arms[0].upper = 150 * ext + 20;
      p.arms[0].fore = -10;
      p.arms[1].upper = 40;
      p.arms[1].fore = 40;
      p.legs[0].thigh = 30;
      p.legs[0].shin = -60;
      p.lean = -10;
    } else if (id === 'rush') {
      p.rootRot = -20 + Math.sin(t * 30) * 8;
      p.legs[0].thigh = 96;
      p.legs[0].shin = 0;
      p.arms[0].upper = 84;
      p.arms[1].upper = 60;
    } else if (id === 'super') {
      p.arms[0].upper = 92;
      p.arms[0].fore = 0;
      p.arms[1].upper = 88;
      p.arms[1].fore = 0;
      p.lean = 12;
      p.crouch = 6;
      p.glow = 2;
    } else if (id.startsWith('j')) {
      if (id.endsWith('K')) {
        p.legs[0].thigh = 64 * ext + 10;
        p.legs[0].shin = -6;
        p.arms[1].upper = 40;
      } else {
        p.arms[0].upper = 96 * ext + 10;
        p.arms[0].fore = 6;
      }
    } else if (id.startsWith('c')) {
      p.crouch = 30;
      p.pelvisY = BONES.hip - 30;
      p.legs[0].thigh = 60;
      p.legs[0].shin = -100;
      if (id.endsWith('HK')) {
        p.legs[0].thigh = 96 * ext;
        p.legs[0].shin = 0;
        p.lean = -14;
      } else if (id.endsWith('K')) {
        p.legs[0].thigh = 88 * ext;
        p.legs[0].shin = -8;
      } else {
        p.arms[0].upper = 30 + 60 * ext;
        p.arms[0].fore = 40 - 34 * ext;
      }
    } else if (id.endsWith('K')) {
      p.legs[0].thigh = 20 + 80 * ext;
      p.legs[0].shin = -8;
      p.legs[1].thigh = -18;
      p.lean = -4;
      p.arms[0].upper = 40;
      p.arms[1].upper = 26;
    } else {
      p.arms[0].upper = 30 + 62 * ext;
      p.arms[0].fore = 62 - 60 * ext;
      p.lean = 4 + 10 * ext;
      p.legs[0].thigh = 8;
    }
  }
  return p;
}

/* ---------------------------------------------------------------- drawing */

/**
 * Draw one fighter.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./sim.js').Fighter} f
 * @param {{x:number, groundY:number, scale:number, time:number, alpha?:number}} view
 */
export function drawFighter(ctx, f, view) {
  const pose = poseFor(f, view.time);
  const pal = f.def.palette;
  const s = view.scale;

  ctx.save();
  ctx.translate(view.x, view.groundY - f.y * s);
  ctx.scale(f.facing * s, s);
  ctx.globalAlpha = view.alpha ?? 1;

  // Contact shadow, drawn in world space before the body rotates.
  ctx.save();
  ctx.scale(1, 0.28);
  const shadowG = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  shadowG.addColorStop(0, 'rgba(6,4,10,0.55)');
  shadowG.addColorStop(1, 'rgba(6,4,10,0)');
  ctx.fillStyle = shadowG;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (pose.rootRot) {
    ctx.translate(0, -pose.pelvisY);
    ctx.rotate(pose.rootRot * D2R);
    ctx.translate(0, pose.pelvisY);
  }

  const pelvis = { x: 0, y: -pose.pelvisY };
  const chest = joint(pelvis, 180 - pose.lean, BONES.chest - BONES.hip);
  const neck = joint(chest, 180 - pose.lean, BONES.neck - BONES.chest);
  const headC = joint(neck, 180 - pose.lean - pose.head, BONES.head - BONES.neck);

  const shoulder = { x: chest.x + 1, y: chest.y + 2 };

  /** @param {{upper:number,fore:number}} arm */
  const armJoints = (arm) => {
    const elbow = joint(shoulder, 180 - arm.upper, BONES.upperArm);
    const wrist = joint(elbow, 180 - arm.upper - arm.fore, BONES.foreArm);
    return { elbow, wrist };
  };
  /** @param {{thigh:number,shin:number}} leg */
  const legJoints = (leg) => {
    const hip = { x: pelvis.x + (leg.back ? -3 : 3), y: pelvis.y + 2 };
    const knee = joint(hip, leg.thigh, BONES.thigh);
    const ankle = joint(knee, leg.thigh + leg.shin, BONES.shin);
    return { hip, knee, ankle };
  };

  const backLeg = legJoints(pose.legs[1]);
  const frontLeg = legJoints(pose.legs[0]);
  const backArm = armJoints(pose.arms[1]);
  const frontArm = armJoints(pose.arms[0]);

  const gi = pal.gi;
  const trim = pal.trim ?? shade(gi, 0.8);
  const skin = pal.skin;
  const skinDark = shade(skin, 0.78);

  // ---- rear limbs first (darker, tucked behind the body)
  limb(ctx, backLeg.hip, backLeg.knee, 15, 12, shade(gi, 0.82));
  limb(ctx, backLeg.knee, backLeg.ankle, 11, 8, shade(gi, 0.78));
  drawFoot(ctx, backLeg.ankle, shade(pal.belt ?? '#20181c', 0.9));
  limb(ctx, shoulder, backArm.elbow, 11, 9, shade(gi, 0.8));
  limb(ctx, backArm.elbow, backArm.wrist, 9, 7.5, shade(skin, 0.82));
  drawFist(ctx, backArm.wrist, shade(skin, 0.8), pal);

  // ---- torso: gi jacket with a lapel V and belt
  const torso = [
    { x: shoulder.x - 18, y: shoulder.y - 4 },
    { x: shoulder.x + 20, y: shoulder.y - 2 },
    { x: pelvis.x + 15, y: pelvis.y + 4 },
    { x: pelvis.x - 15, y: pelvis.y + 6 },
  ];
  poly(ctx, torso, gi, shade(gi, 0.74));
  // lapels
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 10, shoulder.y + 2);
  ctx.lineTo(chest.x + 2, chest.y - 24);
  ctx.lineTo(chest.x - 12, chest.y + 6);
  ctx.closePath();
  ctx.fillStyle = shade(trim, 0.92);
  ctx.fill();
  ctx.lineWidth = OUTLINE * 0.7;
  ctx.strokeStyle = '#100c12';
  ctx.stroke();
  // belt
  ctx.fillStyle = pal.belt ?? '#20181c';
  ctx.fillRect(pelvis.x - 16, pelvis.y - 6, 32, 9);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#100c12';
  ctx.strokeRect(pelvis.x - 16, pelvis.y - 6, 32, 9);

  // ---- front leg + arm
  limb(ctx, frontLeg.hip, frontLeg.knee, 16, 13, gi);
  limb(ctx, frontLeg.knee, frontLeg.ankle, 12, 9, gi);
  drawFoot(ctx, frontLeg.ankle, pal.belt ?? '#20181c');
  limb(ctx, shoulder, frontArm.elbow, 12, 10, gi);
  limb(ctx, frontArm.elbow, frontArm.wrist, 10, 8, skinDark ? skin : skin);
  drawFist(ctx, frontArm.wrist, skin, pal);

  // ---- head
  drawHead(ctx, headC, pose, pal, f);

  // ---- extras
  drawExtras(ctx, f, pose, { chest, shoulder, headC, pelvis });

  // ---- impact arcs while striking
  if (pose.speedLines) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#0b0810';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const r = 70 + i * 16;
      ctx.beginPath();
      ctx.arc(shoulder.x + 10, shoulder.y, r, -0.9, -0.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (pose.glow) {
    const g = ctx.createRadialGradient(frontArm.wrist.x, frontArm.wrist.y, 2, frontArm.wrist.x, frontArm.wrist.y, 46 * pose.glow);
    const col = f.def.specials.super.color ?? '#ffd166';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(frontArm.wrist.x, frontArm.wrist.y, 46 * pose.glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Hit flash: white silhouette on the frame damage lands.
  if (f.flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = Math.min(0.75, f.flash / 8);
    ctx.fillStyle = '#fff4e6';
    ctx.fillRect(-90, -240, 190, 280);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawFoot(ctx, ankle, bootColor) {
  ctx.save();
  ctx.translate(ankle.x, ankle.y);
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(16, 1);
  ctx.lineTo(15, 7);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fillStyle = bootColor;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = '#100c12';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawFist(ctx, wrist, skin, pal) {
  ctx.beginPath();
  ctx.arc(wrist.x + 2, wrist.y, BONES.fist * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = pal.gloves ? shade(pal.trim ?? skin, 0.9) : skin;
  ctx.fill();
  ctx.lineWidth = OUTLINE * 0.85;
  ctx.strokeStyle = '#100c12';
  ctx.stroke();
}

function drawHead(ctx, headC, pose, pal, f) {
  const r = BONES.headR;
  // skull + jaw, drawn as a rounded wedge facing +x
  ctx.save();
  ctx.translate(headC.x, headC.y);
  ctx.rotate((pose.lean + pose.head) * D2R);

  ctx.beginPath();
  ctx.moveTo(-r * 0.95, -r * 0.25);
  ctx.quadraticCurveTo(-r * 0.9, -r * 1.05, 0, -r * 1.08);
  ctx.quadraticCurveTo(r * 0.95, -r * 1.0, r * 0.98, -r * 0.1);
  ctx.quadraticCurveTo(r * 0.95, r * 0.5, r * 0.35, r * 0.92);
  ctx.quadraticCurveTo(-r * 0.2, r * 1.05, -r * 0.75, r * 0.5);
  ctx.closePath();
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = '#100c12';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // ear
  ctx.beginPath();
  ctx.arc(-r * 0.15, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = shade(pal.skin, 0.9);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();

  // brow + eye: two ink strokes read as a face at arcade scale
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#100c12';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(r * 0.18, -r * 0.22);
  ctx.lineTo(r * 0.62, -r * 0.14);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(r * 0.3, -r * 0.02);
  ctx.lineTo(r * 0.62, -r * 0.02);
  ctx.stroke();
  // mouth
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(r * 0.52, r * 0.5);
  ctx.lineTo(r * 0.78, r * 0.46);
  ctx.stroke();

  // hair silhouette per fighter
  drawHair(ctx, pal, f, r);
  ctx.restore();

  // headband / hat accessories drawn in head space
  const band = f.def.palette.accent;
  if (f.def.id === 'ryu' || f.def.id === 'ken' || f.def.id === 'akuma') {
    ctx.save();
    ctx.translate(headC.x, headC.y);
    ctx.rotate((pose.lean + pose.head) * D2R);
    ctx.fillStyle = band;
    ctx.fillRect(-r * 1.0, -r * 0.72, r * 2.0, r * 0.34);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#100c12';
    ctx.strokeRect(-r * 1.0, -r * 0.72, r * 2.0, r * 0.34);
    // trailing ribbon, animated
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, -r * 0.6);
    ctx.quadraticCurveTo(-r * 2.1, -r * 0.1 + Math.sin(pose.lean) * 4, -r * 2.6, r * 0.7);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = band;
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#100c12';
    ctx.stroke();
    ctx.restore();
  }
  if (f.def.id === 'bison') {
    ctx.save();
    ctx.translate(headC.x, headC.y);
    ctx.rotate((pose.lean + pose.head) * D2R);
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, -r * 0.55);
    ctx.lineTo(r * 1.15, -r * 0.55);
    ctx.lineTo(r * 0.9, -r * 1.25);
    ctx.lineTo(-r * 0.95, -r * 1.25);
    ctx.closePath();
    ctx.fillStyle = '#7a1f2b';
    ctx.fill();
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = '#100c12';
    ctx.stroke();
    ctx.fillStyle = '#d8c27a';
    ctx.fillRect(-r * 1.15, -r * 0.62, r * 2.3, r * 0.22);
    ctx.restore();
  }
}

function drawHair(ctx, pal, f, r) {
  ctx.fillStyle = pal.hair;
  ctx.strokeStyle = '#100c12';
  ctx.lineWidth = OUTLINE * 0.8;
  const style = f.def.id;
  ctx.beginPath();
  if (style === 'guile') {
    // flat-top
    ctx.moveTo(-r * 0.95, -r * 0.7);
    ctx.lineTo(-r * 0.7, -r * 1.9);
    ctx.lineTo(r * 0.85, -r * 1.9);
    ctx.lineTo(r * 0.95, -r * 0.75);
    ctx.closePath();
  } else if (style === 'chunli') {
    ctx.moveTo(-r, -r * 0.5);
    ctx.quadraticCurveTo(-r * 1.1, -r * 1.5, 0, -r * 1.35);
    ctx.quadraticCurveTo(r * 0.9, -r * 1.4, r * 0.85, -r * 0.5);
    ctx.quadraticCurveTo(0, -r * 0.95, -r, -r * 0.5);
  } else if (style === 'sagat' || style === 'zangief') {
    ctx.moveTo(-r * 0.95, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.6, -r * 1.2, r * 0.5, -r * 1.15);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.8, r * 0.8, -r * 0.4);
    ctx.quadraticCurveTo(0, -r * 0.9, -r * 0.95, -r * 0.55);
  } else {
    // spiky anime silhouette
    ctx.moveTo(-r * 0.98, -r * 0.4);
    const spikes = 5;
    for (let i = 0; i <= spikes; i += 1) {
      const a = Math.PI + (i / spikes) * Math.PI;
      const rad = i % 2 === 0 ? r * 1.65 : r * 1.05;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.95 - r * 0.25);
    }
    ctx.lineTo(r * 0.95, -r * 0.35);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (style === 'chunli') {
    // ox-horn buns
    for (const dx of [-0.55, 0.35]) {
      ctx.beginPath();
      ctx.arc(r * dx, -r * 1.55, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = pal.hair;
      ctx.fill();
      ctx.stroke();
    }
  }
  if (style === 'sagat') {
    // eye patch
    ctx.fillStyle = '#151018';
    ctx.fillRect(r * 0.16, -r * 0.3, r * 0.62, r * 0.3);
  }
}

function drawExtras(ctx, f, pose, j) {
  const id = f.def.id;
  if (id === 'bison') {
    // cape flowing behind
    ctx.beginPath();
    ctx.moveTo(j.shoulder.x - 16, j.shoulder.y);
    ctx.quadraticCurveTo(-70, j.pelvis.y, -58 + Math.sin(pose.lean) * 8, -6);
    ctx.lineTo(-16, j.pelvis.y + 6);
    ctx.closePath();
    ctx.fillStyle = f.def.palette.cape ?? '#5c1220';
    ctx.fill();
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = '#100c12';
    ctx.stroke();
  }
  if (f.state === 'dizzy') {
    // circling stars
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + pose.lean * 0.1;
      star(ctx, j.headC.x + Math.cos(a) * 26, j.headC.y - 30 + Math.sin(a) * 8, 5, '#ffd166');
    }
  }
}

function star(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#100c12';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/* ----------------------------------------------------------------- effects */

/** Ink impact burst. */
export function drawSpark(ctx, x, y, radius, color, t) {
  ctx.save();
  ctx.translate(x, y);
  const spikes = 9;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + t * 2;
    const rad = (i % 2 ? radius * 0.42 : radius) * (0.75 + Math.sin(t * 20 + i) * 0.25);
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.max(0, 0.9 - t * 2.2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#100c12';
  ctx.stroke();
  ctx.globalAlpha = Math.max(0, 0.75 - t * 3);
  ctx.fillStyle = '#fff6e6';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Speed-line / emphasis frame used for supers and KOs. */
export function drawFocusLines(ctx, w, h, intensity) {
  ctx.save();
  ctx.globalAlpha = 0.55 * intensity;
  ctx.strokeStyle = '#0b0810';
  for (let i = 0; i < 44; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r0 = Math.min(w, h) * (0.34 + Math.random() * 0.2);
    const r1 = Math.max(w, h) * 0.75;
    ctx.lineWidth = 1 + Math.random() * 4;
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0 * 0.8);
    ctx.lineTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1 * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export { BONES, joint, halftonePattern };
