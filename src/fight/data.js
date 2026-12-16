/**
 * RED HORIZON — roster, frame data and stage definitions.
 *
 * Frame data is authored in the units a fighting game actually cares about:
 * 60 Hz frames, damage, hitstun/blockstun, and a hitbox box in world units
 * relative to a right-facing fighter with its feet at (0, 0).
 *
 * Unofficial fan project. Street Fighter and all characters © Capcom.
 */

/** Bit order for the six attack buttons. Also the order the sim reads them in. */
export const BUTTONS = ['LP', 'MP', 'HP', 'LK', 'MK', 'HK'];
export const BTN = { LP: 1, MP: 2, HP: 4, LK: 8, MK: 16, HK: 32 };
export const PUNCHES = BTN.LP | BTN.MP | BTN.HP;
export const KICKS = BTN.LK | BTN.MK | BTN.HK;

/** 1 = towards the opponent. Mirrors into numpad notation per side. */
export const FORWARD = 1;

export const FPS = 60;
export const ROUND_TIME = 99;
export const ROUNDS_TO_WIN = 2;

/** Fighters are ~180 units tall; the stage is 1120 units wide. */
export const STAGE_HALF = 560;

export const PHYSICS = {
  gravity: 2400,
  jumpVy: 900,
  walkAccel: 2600,
  groundFriction: 2100,
  airFriction: 260,
  pushHalf: 44,
  maxJuggle: 5,
  dizzyThreshold: 34,
  dizzyDecay: 0.18,      // stun points bled per frame
  guardBreakStun: 90,
  hitstopMax: 14,
  wallBounce: 520,
  throwRange: 96,
  throwTechWindow: 8,
  parryWindow: 6,
};

/* ------------------------------------------------------------------ normals */

/**
 * Shared normal-attack template. `reach` is the horizontal distance from the
 * fighter's centre to the hitbox's outer edge; `h`/`y` place the box vertically.
 * @typedef {Object} Move
 */

const normals = {
  LP: { startup: 3, active: 2, recovery: 6, damage: 22, hitstun: 14, blockstun: 10, stun: 5, hitstop: 6, reach: 96, y: 118, h: 38, push: 34, meter: 4, level: 'mid' },
  MP: { startup: 6, active: 3, recovery: 11, damage: 48, hitstun: 17, blockstun: 12, stun: 8, hitstop: 8, reach: 116, y: 112, h: 44, push: 48, meter: 6, level: 'mid' },
  HP: { startup: 10, active: 4, recovery: 17, damage: 84, hitstun: 21, blockstun: 15, stun: 12, hitstop: 11, reach: 132, y: 108, h: 50, push: 66, meter: 9, level: 'mid' },
  LK: { startup: 4, active: 2, recovery: 8, damage: 26, hitstun: 14, blockstun: 10, stun: 5, hitstop: 6, reach: 104, y: 86, h: 40, push: 36, meter: 4, level: 'mid' },
  MK: { startup: 8, active: 3, recovery: 13, damage: 54, hitstun: 18, blockstun: 12, stun: 9, hitstop: 9, reach: 126, y: 78, h: 44, push: 52, meter: 6, level: 'mid' },
  HK: { startup: 12, active: 4, recovery: 19, damage: 92, hitstun: 22, blockstun: 15, stun: 13, hitstop: 12, reach: 142, y: 104, h: 46, push: 72, meter: 9, level: 'mid', knockdown: true },
};

const crouchNormals = {
  LP: { startup: 3, active: 2, recovery: 7, damage: 20, hitstun: 13, blockstun: 10, stun: 5, hitstop: 6, reach: 92, y: 62, h: 30, push: 30, meter: 4, level: 'mid' },
  MP: { startup: 6, active: 3, recovery: 12, damage: 44, hitstun: 16, blockstun: 12, stun: 8, hitstop: 8, reach: 110, y: 56, h: 32, push: 44, meter: 6, level: 'low' },
  HP: { startup: 9, active: 4, recovery: 18, damage: 78, hitstun: 22, blockstun: 14, stun: 12, hitstop: 11, reach: 118, y: 74, h: 46, push: 58, meter: 9, level: 'mid', antiAir: true },
  LK: { startup: 4, active: 2, recovery: 9, damage: 22, hitstun: 13, blockstun: 10, stun: 5, hitstop: 6, reach: 100, y: 42, h: 26, push: 30, meter: 4, level: 'low' },
  MK: { startup: 8, active: 3, recovery: 14, damage: 50, hitstun: 17, blockstun: 12, stun: 9, hitstop: 9, reach: 120, y: 36, h: 28, push: 48, meter: 6, level: 'low' },
  HK: { startup: 10, active: 4, recovery: 22, damage: 86, hitstun: 24, blockstun: 15, stun: 13, hitstop: 12, reach: 148, y: 30, h: 30, push: 58, meter: 9, level: 'low', knockdown: true },
};

const airNormals = {
  LP: { startup: 3, active: 6, recovery: 4, damage: 26, hitstun: 16, blockstun: 11, stun: 6, hitstop: 7, reach: 100, y: 96, h: 44, push: 26, meter: 5, level: 'overhead' },
  MP: { startup: 5, active: 6, recovery: 5, damage: 50, hitstun: 19, blockstun: 13, stun: 9, hitstop: 9, reach: 116, y: 88, h: 48, push: 34, meter: 7, level: 'overhead' },
  HP: { startup: 7, active: 8, recovery: 6, damage: 80, hitstun: 22, blockstun: 15, stun: 12, hitstop: 11, reach: 128, y: 80, h: 54, push: 44, meter: 9, level: 'overhead' },
  LK: { startup: 4, active: 8, recovery: 5, damage: 30, hitstun: 17, blockstun: 12, stun: 6, hitstop: 7, reach: 112, y: 60, h: 52, push: 28, meter: 5, level: 'overhead' },
  MK: { startup: 6, active: 8, recovery: 6, damage: 54, hitstun: 20, blockstun: 13, stun: 9, hitstop: 9, reach: 126, y: 54, h: 56, push: 36, meter: 7, level: 'overhead' },
  HK: { startup: 8, active: 10, recovery: 7, damage: 84, hitstun: 23, blockstun: 15, stun: 12, hitstop: 11, reach: 140, y: 48, h: 60, push: 46, meter: 9, level: 'overhead' },
};

/**
 * Expand a table row into a full move.
 * @param {string} id
 * @param {any} row
 * @param {object} extra
 */
function normal(id, row, extra = {}) {
  return {
    id,
    name: id,
    kind: 'normal',
    stun: 0,
    hitstop: 7,
    meter: 5,
    level: 'mid',
    push: 40,
    chip: 0,
    air: false,
    knockdown: false,
    ...row,
    box: { x: PHYSICS.pushHalf - 6, y: row.y, w: row.reach - (PHYSICS.pushHalf - 6), h: row.h },
    ...extra,
  };
}

/** Six standing, six crouching and six jumping normals, keyed for the sim. */
export const NORMALS = (() => {
  /** @type {Record<string, Move>} */
  const out = {};
  for (const b of BUTTONS) {
    out[`s${b}`] = normal(`s${b}`, normals[b], { stance: 'stand' });
    out[`c${b}`] = normal(`c${b}`, crouchNormals[b], { stance: 'crouch' });
    out[`j${b}`] = normal(`j${b}`, airNormals[b], { stance: 'air' });
  }
  return out;
})();

/* ------------------------------------------------------------------ roster */

/**
 * @typedef {Object} FighterDef
 * @property {string} id
 * @property {string} name
 * @property {string} [title]
 * @property {string} style
 * @property {string} quote
 * @property {string} [bio]
 * @property {'balanced'|'rushdown'|'zoner'|'grappler'|'trickster'} ai
 * @property {'normal'|'slim'|'heavy'} build
 * @property {Object} palette  ink colours: skin, gi, trim, hair, accent, belt
 * @property {Object} mods     walk/jump/health/power multipliers
 * @property {Object} specials names + colours for the four special inputs
 */

/** @type {FighterDef[]} */
export const ROSTER = [
  {
    id: 'ryu', name: 'RYU', title: 'The Eternal Wanderer', style: 'Ansatsuken', ai: 'balanced', build: 'normal',
    quote: 'The fight is everything.',
    bio: 'Balanced zoning and anti-air. Hadoken controls space, Shoryuken punishes jumps.',
    palette: { skin: '#e8b591', gi: '#f4f1e6', trim: '#c9c4b2', hair: '#241a16', accent: '#e03a3a', belt: '#241a16' },
    mods: { walk: 1, jump: 1, health: 1000, power: 1, defense: 1, meter: 1 },
    specials: {
      projectile: { name: 'HADOKEN', color: '#8fe6ff', speed: 460 },
      dp: { name: 'SHORYUKEN', color: '#ffd166' },
      rush: { name: 'TATSUMAKI', color: '#8fe6ff' },
      super: { name: 'SHINKU HADOKEN', color: '#4fc3ff' },
    },
  },
  {
    id: 'ken', name: 'KEN', title: 'The Flaming Dragon', style: 'Rushdown Ansatsuken', ai: 'rushdown', build: 'normal',
    quote: 'Try to keep up.',
    bio: 'Faster walk and jump, heavier confirms. Pressure until the wall breaks.',
    palette: { skin: '#f0c39b', gi: '#d5232d', trim: '#a3181f', hair: '#f2c14e', accent: '#ffb02e', belt: '#241a16' },
    mods: { walk: 1.1, jump: 1.04, health: 970, power: 1.05, defense: 0.96, meter: 1.05 },
    specials: {
      projectile: { name: 'HADOKEN', color: '#ffb066', speed: 500 },
      dp: { name: 'SHORYUKEN', color: '#ffd166' },
      rush: { name: 'TATSUMAKI', color: '#ff8a3d' },
      super: { name: 'SHINRYUKEN', color: '#ff8a1a' },
    },
  },
  {
    id: 'chunli', name: 'CHUN-LI', title: 'Strongest Woman in the World', style: 'Kick Specialist', ai: 'rushdown', build: 'slim',
    quote: 'You are already too slow.',
    bio: 'Fastest legs in the cast. Kikoken zones, Spinning Bird Kick escapes, legs punish.',
    palette: { skin: '#f2cba6', gi: '#2f6fd0', trim: '#ffd166', hair: '#20222c', accent: '#ff2e93', belt: '#ffd166' },
    mods: { walk: 1.12, jump: 1.08, health: 930, power: 0.93, defense: 0.94, meter: 1.12 },
    specials: {
      projectile: { name: 'KIKOKEN', color: '#9fe8ff', speed: 420 },
      dp: { name: 'TENSOKYAKU', color: '#ff9ecb' },
      rush: { name: 'SPINNING BIRD KICK', color: '#9fe8ff' },
      super: { name: 'SENRETSUKYAKU', color: '#ff2e93' },
    },
  },
  {
    id: 'guile', name: 'GUILE', title: 'The American Hero', style: 'Charge Zoner', ai: 'zoner', build: 'heavy',
    quote: 'Go home and be a family man.',
    bio: 'Charge specials. Sonic Boom halves the screen, Flash Kick deletes jump-ins.',
    palette: { skin: '#e0a878', gi: '#3f7a4a', trim: '#d8d2bd', hair: '#e8d27a', accent: '#c9302c', belt: '#241a16' },
    mods: { walk: 0.94, jump: 0.98, health: 1010, power: 1.02, defense: 1.05, meter: 1 },
    specials: {
      projectile: { name: 'SONIC BOOM', color: '#a8d8ff', speed: 540 },
      dp: { name: 'FLASH KICK', color: '#ffe38a' },
      rush: { name: 'SPINNING BACK KNUCKLE', color: '#a8d8ff' },
      super: { name: 'SONIC HURRICANE', color: '#7fc4ff' },
    },
  },
  {
    id: 'zangief', name: 'ZANGIEF', title: 'The Red Cyclone', style: 'Grappler', ai: 'grappler', build: 'heavy',
    quote: 'For mother Russia!',
    bio: 'No fireball. Walks you into the corner and deletes 40% with a command grab.',
    palette: { skin: '#dda57f', gi: '#b8322c', trim: '#e8c66a', hair: '#a8352a', accent: '#e8c66a', belt: '#e8c66a' },
    mods: { walk: 0.9, jump: 0.92, health: 1120, power: 1.16, defense: 1.1, meter: 0.92 },
    specials: {
      projectile: { name: 'NO PROJECTILE', color: '#b8322c', speed: 0 },
      dp: { name: 'DOUBLE LARIAT', color: '#ffb02e' },
      rush: { name: 'SPINNING PILE DRIVER', color: '#ff6b3d' },
      super: { name: 'FINAL ATOMIC BUSTER', color: '#ff3d2e' },
    },
  },
  {
    id: 'sagat', name: 'SAGAT', title: 'The King of Muay Thai', style: 'Long-Range Zoner', ai: 'zoner', build: 'heavy',
    quote: 'You are not worthy of my fist.',
    bio: 'Longest limbs in the game. Tiger Shot from range, Tiger Uppercut up close.',
    palette: { skin: '#c98f63', gi: '#2b2b38', trim: '#c9a24a', hair: '#1b1b24', accent: '#c9a24a', belt: '#c9a24a' },
    mods: { walk: 0.96, jump: 0.96, health: 1080, power: 1.12, defense: 1.06, meter: 0.98 },
    specials: {
      projectile: { name: 'TIGER SHOT', color: '#ffcf7a', speed: 500 },
      dp: { name: 'TIGER UPPERCUT', color: '#ffcf7a' },
      rush: { name: 'TIGER KNEE', color: '#ffa64d' },
      super: { name: 'TIGER CANNON', color: '#ff9a3d' },
    },
  },
  {
    id: 'bison', name: 'M. BISON', title: 'The Shadaloo Emperor', style: 'Psycho Power', ai: 'trickster', build: 'heavy',
    quote: 'I am the one who rules the world.',
    bio: 'Boss. Psycho Crusher closes any gap, Devil Reverse crosses up, Scissor Kick eats lows.',
    palette: { skin: '#e6b48f', gi: '#7a1f2b', trim: '#d8c27a', hair: '#1b1b24', accent: '#b026ff', belt: '#d8c27a', cape: '#5c1220' },
    mods: { walk: 1.04, jump: 1.02, health: 1040, power: 1.1, defense: 1.04, meter: 1.06 },
    specials: {
      projectile: { name: 'PSYCHO SHOT', color: '#c77dff', speed: 470 },
      dp: { name: 'DEVIL REVERSE', color: '#c77dff' },
      rush: { name: 'PSYCHO CRUSHER', color: '#b026ff' },
      super: { name: 'KNEE PRESS NIGHTMARE', color: '#d24dff' },
    },
  },
  {
    id: 'akuma', name: 'AKUMA', title: 'The Master of the Fist', style: 'Glass Cannon', ai: 'trickster', build: 'normal',
    quote: 'Die a thousand deaths.',
    bio: 'Secret boss. Highest damage and stun, lowest health. One mistake ends the round.',
    palette: { skin: '#dda57f', gi: '#2a2430', trim: '#8a1f2b', hair: '#b8322c', accent: '#ff2e3d', belt: '#8a1f2b' },
    mods: { walk: 1.08, jump: 1.06, health: 880, power: 1.22, defense: 0.9, meter: 1.1 },
    specials: {
      projectile: { name: 'GOZANKEN', color: '#c77dff', speed: 520 },
      dp: { name: 'GOU SHORYUKEN', color: '#ff5a3d' },
      rush: { name: 'TATSUMAKI ZANKUKYAKU', color: '#ff2e3d' },
      super: { name: 'SHUN GOKU SATSU', color: '#ff2e3d' },
    },
  },
];

/** @param {string} id */
export function fighterById(id) {
  return ROSTER.find((f) => f.id === id) ?? ROSTER[0];
}

/* ------------------------------------------------------------------ stages */

/** @typedef {Object} StageDef */
export const STAGES = [
  {
    id: 'dohyo', name: 'SUNSET DOHYO', back: 'assets/stages/dohyo.jpg',
    sky: ['#2a1230', '#c2412c', '#f0a24a'], haze: '#ffb066', accent: '#ff5a3d',
    motif: 'temple', crowd: true,
  },
  {
    id: 'harbor', name: 'NIGHT HARBOR', back: 'assets/stages/harbor.jpg',
    sky: ['#050b1c', '#122a4c', '#2c5a7a'], haze: '#5bb8d6', accent: '#39d6ff',
    motif: 'docks', crowd: false,
  },
  {
    id: 'castle', name: 'SHADALOO CASTLE', back: 'assets/stages/castle.jpg',
    sky: ['#0a0410', '#2a0a3c', '#5c1250'], haze: '#b026ff', accent: '#d24dff',
    motif: 'fortress', crowd: false,
  },
  {
    id: 'coliseum', name: 'BRICK COLISEUM', back: 'assets/stages/coliseum.jpg',
    sky: ['#1a0f0a', '#4a2418', '#8a4a2a'], haze: '#e8a05a', accent: '#ffb02e',
    motif: 'arena', crowd: true,
  },
];

export function stageById(id) {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

/* ------------------------------------------------------- per-fighter specials */

/**
 * Resolve a fighter's four special moves into full frame data. Values are tuned
 * per archetype: zoners get faster projectiles, grapplers get slower but bigger
 * hits, and the boss gets the best numbers in the cast.
 * @param {FighterDef} def
 */
export function buildMoveset(def) {
  const p = def.mods.power;
  /** @type {Record<string, Move>} */
  const moves = {};

  const projectile = {
    id: 'projectile', name: def.specials.projectile.name, kind: 'special', cmd: 'qcf',
    startup: 11, active: 3, recovery: 24, damage: 0, chip: 10, hitstun: 18, blockstun: 14,
    stun: 6, hitstop: 8, meter: 8, level: 'mid', push: 40,
    box: { x: 46, y: 100, w: 40, h: 40 },
    projectile: {
      speed: def.specials.projectile.speed,
      damage: Math.round(52 * p),
      radius: 26,
      life: 2.6,
      color: def.specials.projectile.color,
    },
  };
  moves.projectile = projectile;

  moves.dp = {
    id: 'dp', name: def.specials.dp.name, kind: 'special', cmd: 'dp',
    startup: 4, active: 8, recovery: 26, damage: Math.round(96 * p), chip: 12,
    hitstun: 26, blockstun: 14, stun: 12, hitstop: 12, meter: 10, level: 'mid',
    push: 26, knockdown: true, launches: true, invuln: 6, moveX: 150, riseVy: 300,
    box: { x: 26, y: 96, w: 104, h: 96 },
  };

  moves.rush = {
    id: 'rush', name: def.specials.rush.name, kind: 'special', cmd: 'qcb',
    startup: 9, active: 12, recovery: 22, damage: Math.round(74 * p), chip: 10,
    hitstun: 22, blockstun: 13, stun: 10, hitstop: 10, meter: 9, level: 'mid',
    push: 60, moveX: 300, knockdown: def.id === 'zangief',
    hits: def.id === 'chunli' ? 3 : 1,
    box: { x: 40, y: 70, w: 110, h: 80 },
  };

  moves.super = {
    id: 'super', name: def.specials.super, kind: 'super', cmd: 'qcfqcf', superCost: 100,
    startup: 8, active: 16, recovery: 32, damage: Math.round(260 * p), chip: 26,
    hitstun: 30, blockstun: 18, stun: 20, hitstop: 14, meter: 0, level: 'mid',
    push: 70, hits: 5, knockdown: true, invuln: 10, moveX: 120,
    box: { x: 30, y: 60, w: 150, h: 120 },
  };

  moves.super.name = def.specials.super.name ?? 'SUPER';
  moves.super.color = def.specials.super.color;
  moves.projectile.color = def.specials.projectile.color;

  for (const move of Object.values(moves)) {
    if (typeof move.name !== 'string') move.name = String(move.name);
  }
  return moves;
}

/** Command inputs, in numpad notation (forward = 6). */
export const COMMANDS = {
  qcf: [2, 3, 6],
  qcb: [2, 1, 4],
  dp: [6, 2, 3],
  qcfqcf: [2, 3, 6, 2, 3, 6],
  chargeB: ['charge4'],
  chargeD: ['charge2'],
};
