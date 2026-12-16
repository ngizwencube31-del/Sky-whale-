// @ts-check
/**
 * Persistent progress.
 *
 * localStorage is untrusted input: it can be edited, truncated by a full disk,
 * or written by an older build. Everything read from it is validated against
 * DEFAULTS, which doubles as the schema, so a corrupt save degrades to defaults
 * instead of crashing the game on boot.
 */

const KEY = 'redhorizon-v1';
const LEGACY_KEY = 'skywhale-arcade-v2';
const VERSION = 3;

const DEFAULTS = {
  version: VERSION,
  coins: 0,
  settings: { music: 0.42, sfx: 0.75, mute: false, quality: 'high', hints: true },
  career: { wins: 0, losses: 0, clears: 0, bestStreak: 0 },
  tutorial: { fighter: false },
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

/**
 * Bring an older payload forward. The 3D "Sky Whale Arcade" build stored its
 * career under `fighter.*`; keep the player's wins, coins and character.
 */
function migrate(data) {
  const next = { ...data };
  if (!Number.isFinite(next.version)) next.version = 1;
  if (next.version < 3) {
    const old = isPlainObject(next.fighter) ? next.fighter : {};
    next.career = {
      ...DEFAULTS.career,
      wins: Number.isFinite(old.wins) ? old.wins : 0,
      losses: Number.isFinite(old.losses) ? old.losses : 0,
      clears: Number.isFinite(next.kart?.wins) ? 0 : 0,
      bestStreak: Number.isFinite(old.bestStreak) ? old.bestStreak : 0,
    };
    next.tutorial = { fighter: !!(next.tutorial && next.tutorial.fighter) };
    delete next.fighter;
    delete next.kart;
    delete next.brawler;
    delete next.tournament;
    next.version = 3;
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
    // Fall back to the previous build's save so nobody loses their progress.
    if (!readStorage()) {
      try {
        const legacy = localStorage.getItem(LEGACY_KEY);
        if (legacy) localStorage.setItem(KEY, legacy);
      } catch { /* private mode: nothing to migrate */ }
    }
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
