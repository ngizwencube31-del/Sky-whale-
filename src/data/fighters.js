/**
 * Roster — Street Fighter cast (Capcom), rebuilt as real 3D rigs with frame-data
 * driven movesets. Move names, stages and tournament framing follow the games
 * and the 1994 animated movie (Shadaloo Grand Tournament).
 *
 * Unofficial fan project. Street Fighter and all characters are © Capcom.
 */

// @ts-check
/**
 * Frame data types. These mirror the fields `games/fighter.js` reads, so a
 * typo in a move definition is a type error instead of a silent no-op.
 *
 * @typedef {Object} ProjectileSpec
 * @property {number} speed   world units per second
 * @property {number} damage
 * @property {number} radius
 * @property {number} life    seconds before it expires
 * @property {string} color
 * @property {boolean} [big]
 *
 * @typedef {Object} MoveData
 * @property {string} id
 * @property {string} name
 * @property {string} anim
 * @property {'high'|'mid'|'low'|'overhead'} level
 * @property {string} sfx
 * @property {number} startup   frames before the hitbox appears
 * @property {number} active    frames the hitbox is live
 * @property {number} recovery  frames of lag after it ends
 * @property {number} damage
 * @property {number} hitstun   frames
 * @property {number} blockstun frames
 * @property {number} reach     world units
 * @property {number} yMin
 * @property {number} yMax
 * @property {number} knockback
 * @property {number} pushBlock
 * @property {number} meter     meter gained on hit
 * @property {ProjectileSpec} [projectile]
 * @property {boolean} [special]
 * @property {boolean} [superMove]
 * @property {boolean} [air]
 * @property {boolean} [knockdown]
 * @property {boolean} [launches]
 * @property {number} [advance]
 * @property {number} [hits]
 * @property {boolean} [pierce]
 * @property {number} [invulnStartup]
 */

/** @type {Record<string, MoveData>} */
const BASE_MOVES = {
  jab: {
    id: 'jab', name: 'Jab', anim: 'punch', level: 'mid', sfx: 'hit',
    startup: 4, active: 3, recovery: 7, damage: 5, hitstun: 13, blockstun: 9,
    reach: 1.3, yMin: 0.85, yMax: 1.85, knockback: 1.6, pushBlock: 1.1, meter: 5,
  },
  strong: {
    id: 'strong', name: 'Fierce Punch', anim: 'punchHeavy', level: 'mid', sfx: 'heavy',
    startup: 11, active: 4, recovery: 17, damage: 13, hitstun: 22, blockstun: 13,
    reach: 1.55, yMin: 0.8, yMax: 1.95, knockback: 4.2, pushBlock: 2.2, meter: 9,
  },
  kick: {
    id: 'kick', name: 'Roundhouse', anim: 'kick', level: 'mid', sfx: 'hit',
    startup: 7, active: 4, recovery: 12, damage: 9, hitstun: 16, blockstun: 10,
    reach: 1.6, yMin: 0.85, yMax: 1.75, knockback: 2.6, pushBlock: 1.5, meter: 6,
  },
  sweep: {
    id: 'sweep', name: 'Low Sweep', anim: 'kickLow', level: 'low', sfx: 'hit',
    startup: 9, active: 4, recovery: 20, damage: 8, hitstun: 20, blockstun: 11,
    reach: 1.5, yMin: 0.0, yMax: 0.55, knockback: 2.0, pushBlock: 1.4, meter: 7,
    knockdown: true,
  },
  airPunch: {
    id: 'airPunch', name: 'Jumping Punch', anim: 'punchAir', level: 'overhead', sfx: 'hit',
    startup: 5, active: 6, recovery: 8, damage: 8, hitstun: 16, blockstun: 10,
    reach: 1.35, yMin: 0.55, yMax: 2.1, knockback: 2.2, pushBlock: 1.2, meter: 6, air: true,
  },
  airKick: {
    id: 'airKick', name: 'Jumping Kick', anim: 'kickAir', level: 'overhead', sfx: 'hit',
    startup: 6, active: 8, recovery: 9, damage: 10, hitstun: 18, blockstun: 11,
    reach: 1.55, yMin: 0.45, yMax: 2.0, knockback: 2.8, pushBlock: 1.4, meter: 7, air: true,
  },
  projectile: {
    id: 'projectile', name: 'Hadoken', anim: 'fireball', level: 'mid', sfx: 'fireball',
    startup: 12, active: 3, recovery: 22, damage: 0, hitstun: 16, blockstun: 12,
    reach: 0, yMin: 0.9, yMax: 1.6, knockback: 0, pushBlock: 0, meter: 4, special: true,
    projectile: { speed: 9.2, damage: 9, radius: 0.32, life: 2.4, color: '#22e6ff' },
  },
  uppercut: {
    id: 'uppercut', name: 'Shoryuken', anim: 'uppercut', level: 'mid', sfx: 'shoryuken',
    startup: 5, active: 8, recovery: 24, damage: 14, hitstun: 26, blockstun: 12,
    reach: 1.25, yMin: 0.5, yMax: 2.35, knockback: 3.6, pushBlock: 1.2, meter: 10,
    special: true, invulnStartup: 3, launches: true,
  },
  rush: {
    id: 'rush', name: 'Tatsumaki Senpukyaku', anim: 'spinKick', level: 'mid', sfx: 'hit',
    startup: 9, active: 10, recovery: 19, damage: 12, hitstun: 22, blockstun: 12,
    reach: 1.75, yMin: 0.5, yMax: 2.0, knockback: 4.4, pushBlock: 2.4, meter: 9,
    special: true, advance: 3.4, hits: 2,
  },
  dash: {
    id: 'dash', name: 'Dash Strike', anim: 'dashStrike', level: 'mid', sfx: 'whiff',
    startup: 8, active: 6, recovery: 16, damage: 11, hitstun: 20, blockstun: 11,
    reach: 1.4, yMin: 0.7, yMax: 1.9, knockback: 3.0, pushBlock: 1.8, meter: 8,
    special: true, advance: 5.2, pierce: true,
  },
  super: {
    id: 'super', name: 'Shinku Hadoken', anim: 'super', level: 'mid', sfx: 'super',
    startup: 14, active: 6, recovery: 30, damage: 0, hitstun: 40, blockstun: 20,
    reach: 0, yMin: 0.6, yMax: 2.2, knockback: 0, pushBlock: 0, meter: 0,
    special: true, superMove: true,
    projectile: { speed: 13, damage: 30, radius: 0.55, life: 2.6, color: '#22e6ff', big: true },
  },
};

/** Per-character scaling of the shared move set. */
function moveset(def) {
  const moves = {};
  for (const [key, base] of Object.entries(BASE_MOVES)) {
    const move = { ...base, damage: Math.round(base.damage * def.mods.powerMul) };
    if (move.projectile) move.projectile = { ...base.projectile, damage: Math.round(base.projectile.damage * def.mods.powerMul) };
    moves[key] = move;
  }
  moves.projectile.name = def.moves.projectile.name;
  moves.projectile.projectile.color = def.moves.projectile.color;
  moves.projectile.projectile.speed = def.moves.projectile.speed;
  moves.uppercut.name = def.moves.uppercut.name;
  moves.rush.name = def.moves.rush.name;
  moves.dash.name = def.moves.dash.name;
  moves.super.name = def.moves.super.name;
  moves.super.projectile.color = def.moves.super.color;
  return moves;
}

const ROSTER = [
  {
    id: 'ryu',
    name: 'RYU',
    title: 'The World Warrior',
    style: 'Balanced Ansatsuken',
    bio: 'Balanced zoning and anti-air. Hadoken controls space, Shoryuken punishes every jump.',
    quote: 'The fight is everything.',
    ai: 'balanced',
    build: 'normal',
    height: 1.78,
    hair: 'spiky',
    headband: true,
    gloves: true,
    pants: true,
    colors: { skin: '#e8b48a', primary: '#f4f6ff', secondary: '#c8102e', accent: '#ffb02e', hair: '#171a24' },
    stats: { power: 3, speed: 3, defense: 3, technique: 4 },
    mods: { walkSpeed: 3.4, jumpPower: 6.6, health: 100, powerMul: 1, defenseMul: 1, meterGain: 1 },
    moves: {
      projectile: { name: 'Hadoken', color: '#4fc3ff', speed: 9.2 },
      uppercut: { name: 'Shoryuken' },
      rush: { name: 'Tatsumaki Senpukyaku' },
      dash: { name: 'Jodan Sokutogeri' },
      super: { name: 'Shinku Hadoken', color: '#4fc3ff' },
    },
  },
  {
    id: 'ken',
    name: 'KEN',
    title: 'The Flaming Dragon',
    style: 'Rushdown Ansatsuken',
    bio: 'Faster walk speed, stronger rushdown. Ken converts any touch into pressure.',
    quote: 'Try to keep up.',
    ai: 'rushdown',
    build: 'normal',
    height: 1.76,
    hair: 'spiky',
    gloves: true,
    pants: true,
    colors: { skin: '#f0c39b', primary: '#d5232d', secondary: '#141420', accent: '#ffb02e', hair: '#f2c14e' },
    stats: { power: 4, speed: 4, defense: 2, technique: 3 },
    mods: { walkSpeed: 3.8, jumpPower: 6.8, health: 96, powerMul: 1.05, defenseMul: 0.95, meterGain: 1.05 },
    moves: {
      projectile: { name: 'Hadoken', color: '#ff8a1a', speed: 10.2 },
      uppercut: { name: 'Shoryuken' },
      rush: { name: 'Tatsumaki Senpukyaku' },
      dash: { name: 'Shippu Jinraikyaku' },
      super: { name: 'Shinryuken', color: '#ff8a1a' },
    },
  },
  {
    id: 'chunli',
    name: 'CHUN-LI',
    title: 'The Strongest Woman in the World',
    style: 'Kick Specialist',
    bio: 'Fastest legs in the roster. Kikoken zones, Spinning Bird Kick closes, lightning legs punish.',
    quote: 'You are already too slow.',
    ai: 'rushdown',
    build: 'slim',
    height: 1.68,
    hair: 'buns',
    colors: {
      skin: '#f2cba6', primary: '#1f6fd0', secondary: '#ffd166', accent: '#ff2e93', hair: '#20222c', ribbon: '#ff2e93',
    },
    boots: true,
    gloves: false,
    pants: false,
    stats: { power: 2, speed: 5, defense: 2, technique: 5 },
    mods: { walkSpeed: 4.2, jumpPower: 7.4, health: 92, powerMul: 0.92, defenseMul: 0.92, meterGain: 1.12 },
    moves: {
      projectile: { name: 'Kikoken', color: '#9fe8ff', speed: 8.4 },
      uppercut: { name: 'Tenshokyaku' },
      rush: { name: 'Spinning Bird Kick' },
      dash: { name: 'Hyakuretsukyaku' },
      super: { name: 'Senretsukyaku', color: '#ff2e93' },
    },
  },
  {
    id: 'guile',
    name: 'GUILE',
    title: 'The Indomitable Wall',
    style: 'Defensive Charge',
    bio: 'Charge character. Sonic Boom recovers fast, Flash Kick deletes jump-ins, normals control the midrange.',
    quote: 'Go home.',
    ai: 'zoner',
    build: 'normal',
    height: 1.86,
    hair: 'flat',
    gloves: true,
    boots: true,
    pants: true,
    colors: { skin: '#d3a072', primary: '#3f7a3f', secondary: '#6b6f2a', accent: '#cbb26b', hair: '#e6d9a2' },
    stats: { power: 4, speed: 2, defense: 4, technique: 4 },
    mods: { walkSpeed: 3.0, jumpPower: 6.2, health: 104, powerMul: 1.08, defenseMul: 1.1, meterGain: 0.98 },
    moves: {
      projectile: { name: 'Sonic Boom', color: '#bff2ff', speed: 10.6 },
      uppercut: { name: 'Flash Kick' },
      rush: { name: 'Somersault Strike' },
      dash: { name: 'Spinning Backfist' },
      super: { name: 'Sonic Hurricane', color: '#bff2ff' },
    },
  },
  {
    id: 'zangief',
    name: 'ZANGIEF',
    title: 'The Red Cyclone',
    style: 'Grappler',
    bio: 'Largest health pool and damage in the roster. Banishing Flat closes the gap, lariat covers everything else.',
    quote: 'For Mother Russia.',
    ai: 'turtle',
    build: 'heavy',
    height: 1.95,
    hair: 'mohawk',
    gloves: false,
    boots: true,
    pants: false,
    colors: { skin: '#d9a87c', primary: '#c0392b', secondary: '#f2e6c9', accent: '#ffb02e', hair: '#2b2b33' },
    stats: { power: 5, speed: 1, defense: 5, technique: 2 },
    mods: { walkSpeed: 2.6, jumpPower: 5.6, health: 118, powerMul: 1.2, defenseMul: 1.18, meterGain: 0.9 },
    moves: {
      projectile: { name: 'Banishing Flat', color: '#7dff6b', speed: 8.0 },
      uppercut: { name: 'Double Lariat' },
      rush: { name: 'Siberian Suplex' },
      dash: { name: 'Running Bear Hug' },
      super: { name: 'Final Atomic Buster', color: '#7dff6b' },
    },
  },
  {
    id: 'sagat',
    name: 'SAGAT',
    title: 'The Emperor of Muay Thai',
    style: 'Long-Range Zoner',
    bio: 'Tiger Shot high and low, Tiger Uppercut for the sky, Tiger Knee to close. Longest limbs in the game.',
    quote: 'Kneel.',
    ai: 'zoner',
    build: 'heavy',
    height: 1.98,
    hair: 'bald',
    mask: false,
    gloves: true,
    boots: true,
    pants: false,
    colors: { skin: '#b07a52', primary: '#d9a03c', secondary: '#8a5a1a', accent: '#ff2e93', hair: '#b07a52' },
    stats: { power: 5, speed: 2, defense: 4, technique: 3 },
    mods: { walkSpeed: 2.9, jumpPower: 6.0, health: 110, powerMul: 1.16, defenseMul: 1.1, meterGain: 0.94 },
    moves: {
      projectile: { name: 'Tiger Shot', color: '#ffb02e', speed: 9.8 },
      uppercut: { name: 'Tiger Uppercut' },
      rush: { name: 'Tiger Raid' },
      dash: { name: 'Tiger Knee' },
      super: { name: 'Tiger Cannon', color: '#ffb02e' },
    },
  },
  {
    id: 'bison',
    name: 'M. BISON',
    title: 'The Shadaloo Emperor',
    style: 'Boss All-Rounder',
    bio: 'Tournament final boss. Psycho Crusher travels full screen, Scissor Kicks control the floor.',
    quote: 'This is the day Shadaloo takes everything.',
    ai: 'boss',
    build: 'normal',
    height: 1.84,
    hair: 'flat',
    cape: true,
    capeColor: '#7d0a2e',
    emblem: true,
    gloves: true,
    boots: true,
    pants: true,
    colors: { skin: '#d9b08c', primary: '#b01030', secondary: '#141420', accent: '#b026ff', hair: '#22131f', glow: '#b026ff' },
    stats: { power: 4, speed: 3, defense: 4, technique: 4 },
    mods: { walkSpeed: 3.3, jumpPower: 6.6, health: 106, powerMul: 1.12, defenseMul: 1.08, meterGain: 1 },
    moves: {
      projectile: { name: 'Psycho Crusher', color: '#b026ff', speed: 11 },
      uppercut: { name: 'Devil Reverse' },
      rush: { name: 'Scissor Kicks' },
      dash: { name: 'Psycho Charge' },
      super: { name: 'Knee Press Nightmare', color: '#b026ff' },
    },
  },
  {
    id: 'akuma',
    name: 'AKUMA',
    title: 'Master of the Fist',
    style: 'Glass Cannon',
    bio: 'Highest damage output, lowest health. Zanku Hadoken controls the air, Shun Goku Satsu ends rounds.',
    quote: 'Die a thousand deaths.',
    ai: 'counter',
    build: 'slim',
    height: 1.8,
    hair: 'ponytail',
    mask: false,
    gloves: true,
    boots: false,
    pants: true,
    colors: { skin: '#c9a486', primary: '#2b2f3a', secondary: '#6b1f2b', accent: '#b026ff', hair: '#b03030' },
    stats: { power: 5, speed: 4, defense: 1, technique: 5 },
    mods: { walkSpeed: 3.6, jumpPower: 7.2, health: 88, powerMul: 1.22, defenseMul: 0.86, meterGain: 1.2 },
    moves: {
      projectile: { name: 'Zanku Hadoken', color: '#b026ff', speed: 8.8 },
      uppercut: { name: 'Goshoryuken' },
      rush: { name: 'Tatsumaki Zankukyaku' },
      dash: { name: 'Ashura Senku' },
      super: { name: 'Shun Goku Satsu', color: '#b026ff' },
    },
  },
];

export const FIGHTERS = ROSTER.map((def) => ({
  ...def,
  moveset: moveset(def),
  speed: def.mods.walkSpeed,
  jump: def.mods.jumpPower,
  maxHealth: def.mods.health,
}));

export const fighterById = (id) => FIGHTERS.find((f) => f.id === id) || FIGHTERS[0];

export const DEFAULT_FIGHTER = 'ryu';

export const STAGES = [
  {
    id: 'storm',
    name: 'Thunderstorm Wasteland',
    subtitle: 'Storm Front · Movie Intro',
    accent: '#22e6ff',
    sky: ['#0a1024', '#1b2447', '#0a0d1a'],
    blurb: 'Rain, lightning and broken stone. The opening fight of the Shadaloo tournament.',
  },
  {
    id: 'castle',
    name: 'Suzaku Castle',
    subtitle: 'Sunset Rooftop',
    accent: '#ffb02e',
    sky: ['#3a0d2a', '#a83b1e', '#ffb46b'],
    blurb: 'Wooden planks, a temple bell and falling petals. Ryu\'s home stage.',
  },
  {
    id: 'coliseum',
    name: 'Shadaloo Arena',
    subtitle: 'Grand Tournament Final',
    accent: '#b026ff',
    sky: ['#07020f', '#22063a', '#4a0b66'],
    blurb: 'Bison\'s throne room. Neon rings, psycho power and a very short walk to the exit.',
  },
  {
    id: 'harbor',
    name: 'Shadaloo Docks',
    subtitle: 'Harbour District · Night',
    accent: '#7dff6b',
    sky: ['#04121a', '#0c3340', '#1c6b6f'],
    blurb: 'Lanterns, salt air and crate-lined corners. Where Shadaloo moves its cargo.',
  },
];

export const stageById = (id) => STAGES.find((s) => s.id === id) || STAGES[0];
