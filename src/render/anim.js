/**
 * Animation layer: procedural poses on the joint rig.
 *
 * A pose is a plain object of Euler triples per joint plus a few root offsets.
 * Poses are blended by weight, which lets the game lean a punch over a walk
 * cycle, add breathing to a guard, and ease in/out of hit reactions.
 */

const JOINTS = ['spine', 'chest', 'head', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'hipL', 'kneeL', 'ankL', 'hipR', 'kneeR', 'ankR'];

export function blankPose() {
  const p = { hipsY: 0, hipsZ: 0, rootX: 0, spin: 0 };
  for (const j of JOINTS) p[j] = [0, 0, 0];
  return p;
}

export function copyPose(p) {
  const out = { hipsY: p.hipsY, hipsZ: p.hipsZ, rootX: p.rootX, spin: p.spin };
  for (const j of JOINTS) out[j] = p[j].slice();
  return out;
}

export function blendPoses(a, b, w) {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const out = { hipsY: a.hipsY + (b.hipsY - a.hipsY) * w, hipsZ: a.hipsZ + (b.hipsZ - a.hipsZ) * w, rootX: a.rootX + (b.rootX - a.rootX) * w, spin: a.spin + (b.spin - a.spin) * w };
  for (const j of JOINTS) {
    out[j] = [0, 0, 0];
    for (let i = 0; i < 3; i++) out[j][i] = a[j][i] + (b[j][i] - a[j][i]) * w;
  }
  return out;
}

export function applyPose(rig, pose) {
  const j = rig.joints;
  for (const key of JOINTS) {
    const v = pose[key];
    const jt = j[key];
    if (jt) jt.rotation.set(v[0], v[1], v[2]);
  }
  const baseHips = 0.92 * rig.rootScale;
  j.hips.position.y = baseHips + pose.hipsY * rig.rootScale;
  j.hips.position.z = (pose.hipsZ || 0) * rig.rootScale;
  rig.root.rotation.x = pose.rootX || 0;
  // Spin is applied relative to the fighter's facing yaw.
  rig.root.rotation.y = (rig.facingYaw || 0) + (pose.spin || 0);
  rig.root.rotation.order = 'YXZ';
}

// ------------------------------------------------------------------ utilities
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeIn = (t) => Math.pow(clamp01(t), 3);
export const easeInOut = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
/** Rises from 0 to 1 over [0, up], holds, then returns to 0 by `down`. */
export function pulse(t, up = 0.28, down = 0.62) {
  if (t <= 0 || t >= 1) return 0;
  if (t < up) return easeOut(t / up);
  if (t < down) return 1;
  return 1 - easeIn((t - down) / (1 - down));
}
export function lerpAngle(a, b, t) { return a + (b - a) * t; }

// ------------------------------------------------------------------- stances
export function poseIdle(t, variant = 0) {
  const p = blankPose();
  const breathe = Math.sin(t * 2.3);
  const shift = Math.sin(t * 1.35 + variant) * 0.5;
  p.hipsY = -0.035 + breathe * 0.013;
  p.spine = [-0.055, 0.12 * breathe, 0.02 * shift];
  p.chest = [-0.03, 0.05 * breathe, 0];
  p.head = [0.02, 0.1 * shift, 0.02 * breathe];

  p.hipL = [-0.2, 0.06, 0.05];
  p.kneeL = [0.26 + breathe * 0.02, 0, 0];
  p.ankL = [-0.08, 0, 0];
  p.hipR = [0.14, -0.06, -0.05];
  p.kneeR = [0.3, 0, 0];
  p.ankR = [-0.12, 0, 0];

  // Guard: lead hand out, rear hand tight to the chin.
  p.shL = [-0.72 + breathe * 0.03, 0.18, 0.2];
  p.elL = [-1.42, 0, -0.15];
  p.wrL = [0.1, 0, 0];
  p.shR = [-0.5 + breathe * 0.03, -0.12, -0.3];
  p.elR = [-1.72, 0, 0.12];
  p.wrR = [0.05, 0, 0];
  return p;
}

export function poseWalk(t, forward = 1, speed = 1) {
  const p = poseIdle(t * 0.6);
  const ph = t * 9.5 * (0.7 + speed * 0.5);
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  p.hipsY = -0.05 + Math.abs(c) * 0.035;
  p.spine = [-0.08 - 0.05 * forward, s * 0.06, 0];
  p.chest = [0.02, -s * 0.12, 0];
  p.head = [0.04, s * 0.05, 0];

  p.hipL = [-0.55 * s - 0.08, 0.05, 0.04];
  p.kneeL = [0.35 + Math.max(0, -s) * 0.7, 0, 0];
  p.ankL = [-0.15 + s * 0.12, 0, 0];
  p.hipR = [0.55 * s - 0.08, -0.05, -0.04];
  p.kneeR = [0.35 + Math.max(0, s) * 0.7, 0, 0];
  p.ankR = [-0.15 - s * 0.12, 0, 0];

  p.shL = [-0.55 + s * 0.35, 0.2, 0.18];
  p.elL = [-1.25, 0, -0.1];
  p.shR = [-0.5 - s * 0.35, -0.15, -0.28];
  p.elR = [-1.5, 0, 0.1];
  return p;
}

export function poseRun(t) {
  const p = poseWalk(t, 1, 2.4);
  p.spine = [-0.28, 0, 0];
  p.hipsY = -0.02 + Math.abs(Math.cos(t * 15)) * 0.07;
  p.shL[0] = -0.9 + Math.sin(t * 15) * 0.7;
  p.shR[0] = -0.9 - Math.sin(t * 15) * 0.7;
  p.elL[0] = -1.7;
  p.elR[0] = -1.7;
  return p;
}

export function poseCrouch(t) {
  const p = poseIdle(t);
  p.hipsY = -0.4;
  p.spine = [-0.3, 0, 0];
  p.chest = [-0.06, 0, 0];
  p.head = [0.22, 0, 0];
  p.hipL = [-1.15, 0.1, 0.1];
  p.kneeL = [1.85, 0, 0];
  p.ankL = [-0.7, 0, 0];
  p.hipR = [-0.85, -0.1, -0.1];
  p.kneeR = [1.6, 0, 0];
  p.ankR = [-0.65, 0, 0];
  p.shL = [-1.0, 0.2, 0.3];
  p.elL = [-1.6, 0, -0.2];
  p.shR = [-0.8, -0.2, -0.4];
  p.elR = [-1.9, 0, 0.2];
  return p;
}

export function poseJump(t, rising = true) {
  const p = blankPose();
  p.hipsY = 0.02;
  p.spine = [-0.12, 0, 0];
  p.chest = [-0.05, 0, 0];
  p.head = [0.06, 0, 0];
  if (rising) {
    p.hipL = [-0.75, 0.1, 0.06];
    p.kneeL = [1.35, 0, 0];
    p.ankL = [-0.35, 0, 0];
    p.hipR = [-0.2, -0.1, -0.06];
    p.kneeR = [0.75, 0, 0];
    p.ankR = [-0.3, 0, 0];
    p.shL = [-1.5, 0.2, 0.55];
    p.elL = [-0.5, 0, 0];
    p.shR = [-1.1, -0.2, -0.55];
    p.elR = [-0.8, 0, 0];
  } else {
    p.hipL = [-0.35, 0.08, 0.05];
    p.kneeL = [0.55, 0, 0];
    p.ankL = [-0.15, 0, 0];
    p.hipR = [-0.5, -0.08, -0.05];
    p.kneeR = [0.7, 0, 0];
    p.ankR = [-0.2, 0, 0];
    p.shL = [-0.9, 0.2, 0.4];
    p.elL = [-0.9, 0, 0];
    p.shR = [-0.9, -0.2, -0.4];
    p.elR = [-0.9, 0, 0];
  }
  return p;
}

export function poseBlock(t) {
  const p = poseCrouch(t * 0.7);
  p.hipsY = -0.16;
  p.spine = [-0.16, 0.12, 0];
  p.chest = [0.06, 0.18, 0];
  p.head = [0.1, 0.1, 0];
  p.shL = [-1.65, 0.5, 0.42];
  p.elL = [-2.15, 0, -0.35];
  p.wrL = [0.2, 0, 0];
  p.shR = [-1.55, -0.5, -0.42];
  p.elR = [-2.25, 0, 0.35];
  p.hipL = [-0.65, 0.12, 0.06];
  p.kneeL = [1.05, 0, 0];
  p.ankL = [-0.4, 0, 0];
  p.hipR = [-0.35, -0.12, -0.06];
  p.kneeR = [0.85, 0, 0];
  p.ankR = [-0.45, 0, 0];
  return p;
}

// -------------------------------------------------------------------- attacks
function guardPose(t) { return poseIdle(t); }

/** Straight punch. `rear` swaps which arm throws it. */
export function posePunch(t, { rear = false, heavy = false, low = false, air = false } = {}) {
  const p = guardPose(t * 0.5);
  const amt = pulse(t, 0.22, heavy ? 0.5 : 0.46);
  const twist = (rear ? -1 : 1) * amt * (heavy ? 0.7 : 0.42);
  p.spine = [-0.06 - amt * 0.06, twist, 0];
  p.chest = [-amt * 0.05, twist * 0.8, 0];
  p.head = [0.02, -twist * 0.5, 3.14]; // head faces forward relative to torso twist
  p.head = [0.02, -twist * 0.5, 0];

  const sh = rear ? 'shR' : 'shL';
  const el = rear ? 'elR' : 'elL';
  const wr = rear ? 'wrR' : 'wrL';
  const side = rear ? -1 : 1;

  p[sh] = [-1.55 * amt - 0.3, 0.1 * side, 0.18 * side];
  p[el] = [-1.65 + 1.52 * amt, 0, 0];
  p[wr] = [0.1, 0, 0];
  // Rear guard hand stays up.
  if (rear) {
    p.shL = [-0.75, 0.2, 0.22];
    p.elL = [-1.5, 0, -0.12];
  } else {
    p.shR = [-0.55, -0.15, -0.34];
    p.elR = [-1.85, 0, 0.14];
  }

  if (low) {
    p.hipsY -= 0.22 * amt;
    p.hipL = [-0.9, 0.1, 0.06];
    p.kneeL = [1.4, 0, 0];
    p.hipR = [-0.55, -0.1, -0.06];
    p.kneeR = [1.1, 0, 0];
  } else {
    p.hipL = [-0.3 - amt * 0.2, 0.06, 0.05];
    p.kneeL = [0.34, 0, 0];
    p.hipR = [0.16 + amt * 0.2, -0.06, -0.05];
    p.kneeR = [0.36, 0, 0];
  }
  if (air) {
    p.hipL = [-0.9, 0.1, 0.06];
    p.kneeL = [1.5, 0, 0];
    p.hipR = [-0.3, -0.1, -0.06];
    p.kneeR = [0.9, 0, 0];
  }
  p.hipsY -= amt * 0.02;
  return p;
}

export function poseKick(t, { rear = true, low = false, air = false, spin = false } = {}) {
  const p = guardPose(t * 0.5);
  const amt = pulse(t, 0.24, 0.55);
  const dir = rear ? -1 : 1;
  p.hipsY = -0.04 - amt * 0.04;
  p.spine = [0.12 * amt, -0.35 * amt * (rear ? 1 : -1), 0.08 * amt * dir];
  p.chest = [0.1 * amt, -0.25 * amt * (rear ? 1 : -1), 0];
  p.head = [0.02, 0.2 * amt * (rear ? 1 : -1), 0];

  if (low) {
    p.hipR = [-0.55 - amt * 0.55, -0.1, -0.05];
    p.kneeR = [0.7 - amt * 0.55, 0, 0];
    p.ankR = [-0.35, 0, 0];
    p.hipL = [-0.35, 0.08, 0.04];
    p.kneeL = [1.1, 0, 0];
    p.hipsY -= 0.24 * amt;
  } else {
    p.hipR = [-1.15 * amt, -0.08, -0.1];
    p.kneeR = [1.25 - amt * 1.15, 0, 0];
    p.ankR = [-0.15, 0, 0];
    p.hipL = [-0.2 + amt * 0.25, 0.08, 0.05];
    p.kneeL = [0.35, 0, 0];
  }

  // Counter-balance arms
  p.shL = [-1.15, 0.3, 0.5];
  p.elL = [-1.1, 0, 0];
  p.shR = [-0.6, -0.2, -0.5];
  p.elR = [-1.3, 0, 0];
  if (spin) {
    p.spin = 0;
    p.hipR = [-1.4, 0, 0];
    p.kneeR = [0.15, 0, 0];
    p.hipL = [-0.1, 0.1, 0];
    p.kneeL = [0.5, 0, 0];
    p.shL = [-0.9, 0.5, 1.1];
    p.shR = [-0.9, -0.5, -1.1];
  }
  if (air) {
    p.hipR = [-1.3, 0, 0];
    p.kneeR = [0.2, 0, 0];
    p.hipL = [-0.5, 0.1, 0];
    p.kneeL = [1.4, 0, 0];
  }
  return p;
}

export function poseUppercut(t) {
  const p = poseCrouch(t);
  const amt = pulse(t, 0.2, 0.7);
  p.spine = [-0.35 + amt * 0.5, 0.3 * amt, 0];
  p.chest = [-0.1 + amt * 0.25, 0.2 * amt, 0];
  p.head = [0.1 - amt * 0.2, 0, 0];
  p.shR = [-0.9 - amt * 2.1, -0.2, -0.2 + amt * 0.2];
  p.elR = [-1.8 + amt * 1.7, 0, 0];
  p.shL = [-0.9, 0.3, 0.35];
  p.elL = [-1.5, 0, 0];
  p.hipsY = -0.35 + amt * 0.42;
  p.hipL = [-0.9, 0.1, 0.06];
  p.kneeL = [1.6 - amt * 1.1, 0, 0];
  p.hipR = [0.1, -0.1, -0.06];
  p.kneeR = [0.5, 0, 0];
  return p;
}

export function poseFireball(t) {
  const p = poseCrouch(t * 0.8);
  const charge = pulse(t, 0.2, 0.32);
  const release = pulse(t, 0.34, 0.6);
  p.hipsY = -0.22 + release * 0.12;
  p.spine = [-0.1, -0.4 * charge + 0.55 * release, 0];
  p.chest = [0, -0.3 * charge + 0.4 * release, 0];
  p.head = [0.02, 0.15 * release, 0];
  // Hands travel from the hip to a two-handed palm thrust.
  const push = release;
  p.shL = [-0.6 - push * 1.0, 0.35 - 0.25 * push, 0.2];
  p.elL = [-1.9 + push * 1.75, 0, -0.1];
  p.shR = [-0.3 - push * 1.1, -0.4 + 0.25 * push, -0.2];
  p.elR = [-2.1 + push * 1.9, 0, 0.1];
  p.wrL = [0.2 - push * 0.4, 0, 0];
  p.wrR = [0.2 - push * 0.4, 0, 0];
  return p;
}

export function poseDashStrike(t) {
  const p = poseIdle(t * 0.4);
  const amt = pulse(t, 0.18, 0.6);
  p.hipsZ = amt * 0.25;
  p.spine = [-0.42 * amt, 0.2 * amt, 0];
  p.chest = [-0.2 * amt, 0, 0];
  p.head = [0.3 * amt, 0, 0];
  p.shR = [-1.9 * amt - 0.4, -0.2, -0.3];
  p.elR = [-0.2 * amt - 0.9, 0, 0];
  p.shL = [-0.5, 0.4, 0.4];
  p.elL = [-1.6, 0, 0];
  p.hipL = [-0.95 * amt, 0.1, 0.05];
  p.kneeL = [1.2 * amt + 0.2, 0, 0];
  p.hipR = [0.7 * amt, -0.1, -0.05];
  p.kneeR = [0.3 + 0.4 * amt, 0, 0];
  return p;
}

export function poseHit(t, { heavy = false } = {}) {
  const p = poseIdle(t * 0.3);
  const amt = Math.max(0, 1 - t) * (heavy ? 1.25 : 1);
  p.spine = [0.28 * amt, 0.2 * amt, 0.1 * amt];
  p.chest = [0.24 * amt, 0.15 * amt, 0];
  p.head = [0.45 * amt, -0.2 * amt, 0.15 * amt];
  p.hipsY = -0.05 - 0.06 * amt;
  p.shL = [-0.3, 0.5, 0.9 * amt];
  p.elL = [-0.9, 0, 0];
  p.shR = [-0.2, -0.5, -0.9 * amt];
  p.elR = [-1.0, 0, 0];
  p.hipL = [-0.35, 0.1, 0.1];
  p.kneeL = [0.5, 0, 0];
  p.hipR = [0.3, -0.1, -0.1];
  p.kneeR = [0.4, 0, 0];
  return p;
}

export function poseKO(t) {
  const p = poseIdle(0);
  const fall = Math.min(1, t * 2.2);
  p.rootX = -1.35 * fall;
  p.hipsY = -0.15 - 0.55 * fall;
  p.spine = [0.2, 0, 0];
  p.chest = [0.15, 0, 0];
  p.head = [0.3, 0.3, 0];
  p.shL = [-0.4, 0.6, 1.4];
  p.elL = [-0.5, 0, 0];
  p.shR = [-0.3, -0.6, -1.5];
  p.elR = [-0.4, 0, 0];
  p.hipL = [-0.9, 0.2, 0.1];
  p.kneeL = [0.9, 0, 0];
  p.hipR = [-0.5, -0.2, -0.1];
  p.kneeR = [0.5, 0, 0];
  return p;
}

export function poseVictory(t) {
  const p = poseIdle(t);
  const b = Math.sin(t * 3.4) * 0.5 + 0.5;
  p.hipsY = -0.02 + b * 0.05;
  p.spine = [-0.06, 0, 0];
  p.chest = [-0.1, 0, 0];
  p.head = [-0.1, 0, 0];
  p.shL = [-1.2 - b * 0.6, 0.4, 1.9];
  p.elL = [-0.4, 0, 0];
  p.shR = [-1.2 - b * 0.6, -0.4, -1.9];
  p.elR = [-0.4, 0, 0];
  p.hipL = [-0.15, 0.12, 0.06];
  p.kneeL = [0.2, 0, 0];
  p.hipR = [-0.05, -0.12, -0.06];
  p.kneeR = [0.2, 0, 0];
  return p;
}

export function poseTaunt(t) {
  const p = poseIdle(t);
  p.shL = [-0.2, 0.6, 1.3];
  p.elL = [-1.9, 0, 0];
  p.wrL = [0, 0, Math.sin(t * 6) * 0.4];
  p.head = [-0.1, 0.2, 0];
  return p;
}

export function poseCharge(t) {
  const p = poseCrouch(t * 0.5);
  const s = Math.sin(t * 22) * 0.5 + 0.5;
  p.hipsY = -0.3;
  p.spine = [0.18, 0, 0];
  p.chest = [0.1, 0, 0];
  p.head = [-0.05, 0, 0];
  p.shL = [-0.5, 0.4, 1.5 + s * 0.2];
  p.elL = [-1.2, 0, 0];
  p.shR = [-0.5, -0.4, -1.5 - s * 0.2];
  p.elR = [-1.2, 0, 0];
  return p;
}

/** Seated pose used by karts and the arcade hub's pilot. */
export function poseSit(t) {
  const p = blankPose();
  p.hipsY = -0.1;
  p.spine = [-0.12, 0, 0];
  p.chest = [-0.05, 0, 0];
  p.head = [0.02, 0, 0];
  p.hipL = [-1.35, 0.18, 0.12];
  p.kneeL = [1.25, 0, 0];
  p.ankL = [-0.1, 0, 0];
  p.hipR = [-1.35, -0.18, -0.12];
  p.kneeR = [1.25, 0, 0];
  p.ankR = [-0.1, 0, 0];
  p.shL = [-1.05, 0.25, 0.25];
  p.elL = [-1.35, 0, 0];
  p.shR = [-1.05, -0.25, -0.25];
  p.elR = [-1.35, 0, 0];
  return p;
}
