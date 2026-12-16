// @ts-check
/**
 * Persistent progress.
 *
 * localStorage is untrusted input: it can be edited, truncated by a full disk,
 * or written by an older build. Everything read from it is validated against
 * DEFAULTS, which doubles as the schema, so a corrupt save degrades to defaults
 * instead of crashing the game on boot.
 */

const KEY = 'skywhale-arcade-v2';
const VERSION = 2;

const DEFAULTS = {
  version: VERSION,
  coins: 0,
  settings: { music: 0.42, sfx: 0.75, mute: false, quality: 'high', hints: true },
  fighter: { wins: 0, losses: 0, unlocked: [], bestStreak: 0 },
  tournament: {
    active: false, round: 0, seed: 0, bracket: null, snapshot: null,
    champion: null, wins: 0,
  },
  kart: { bestTimes: {}, wins: 0, races: 0 },
  brawler: { bestScore: 0, stagesCleared: 0, wins: 0 },
  tutorial: { fighter: false, kart: false, brawler: false },
  lastFighter: 'ryu',
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Copy only known keys, keep the default when a type does not match, and recurse
 * into nested objects. Unknown keys from newer/older builds are dropped.
 */
function sanitize(defaults, incoming) {
  if (!isPlainObject(incoming)) return clone(defaults);
  const out = clone(defaults);
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = incoming[key];
    if (value === undefined) continue;
    if (isPlainObject(fallback)) out[key] = sanitize(fallback, value);
    else if (Array.isArray(fallback)) out[key] = Array.isArray(value) ? value.slice() : clone(fallback);
    else if (typeof value === typeof fallback) out[key] = value;
  }
  return out;
}

/** Bring an older payload forward. Unknown versions are treated as current. */
function migrate(data) {
  const next = { ...data };
  if (!Number.isFinite(next.version)) next.version = 1;
  if (next.version < 2) {
    // v1 kept story progress and no tournament snapshot; both are optional now.
    delete next.story;
    next.tournament = { ...DEFAULTS.tournament, ...(isPlainObject(next.tournament) ? next.tournament : {}) };
    next.version = 2;
  }
  return next;
}

function readStorage() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch (err) {
    console.warn('[save] unreadable save, starting fresh:', err.message);
    return null;
  }
}

export const save = {
  data: clone(DEFAULTS),
  key: KEY,
  version: VERSION,

  load() {
    const raw = readStorage();
    this.data = raw ? sanitize(DEFAULTS, migrate(raw)) : clone(DEFAULTS);
    this.data.version = VERSION;
    return this.data;
  },

  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch (err) {
      console.warn('[save] could not persist progress:', err.message);
      return false;
    }
  },

  reset() {
    this.data = clone(DEFAULTS);
    this.write();
  },

  addCoins(amount) {
    const current = Number.isFinite(this.data.coins) ? this.data.coins : 0;
    this.data.coins = Math.max(0, current + (Number(amount) || 0));
    this.write();
    return this.data.coins;
  },

  unlockFighter(id) {
    const unlocked = this.data.fighter.unlocked;
    if (!Array.isArray(unlocked) || unlocked.includes(id)) return false;
    unlocked.push(id);
    this.write();
    return true;
  },
};
