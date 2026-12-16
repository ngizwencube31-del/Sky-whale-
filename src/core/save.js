/** Persistent progress in localStorage, versioned and defensive about corruption. */

const KEY = 'skywhale-arcade-v2';

const DEFAULTS = {
  version: 2,
  coins: 0,
  settings: { music: 0.42, sfx: 0.75, mute: false, quality: 'high', hints: true },
  story: { chapter: 0, completed: false, seenIntro: false },
  fighter: { wins: 0, losses: 0, unlocked: [], bestStreak: 0 },
  tournament: { active: false, round: 0, seed: 0, bracket: null, snapshot: null, champion: null, wins: 0 },
  kart: { bestTimes: {}, wins: 0, races: 0 },
  brawler: { bestScore: 0, stagesCleared: 0, wins: 0 },
  tutorial: { fighter: false, kart: false, brawler: false },
  lastFighter: 'ryu',
};

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function merge(base, incoming) {
  if (!incoming || typeof incoming !== 'object') return base;
  for (const [k, v] of Object.entries(incoming)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      base[k] = merge(base[k], v);
    } else if (v !== undefined) {
      base[k] = v;
    }
  }
  return base;
}

export const save = {
  data: clone(DEFAULTS),

  load() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) merge(this.data, JSON.parse(raw));
    } catch (err) {
      console.warn('Save file unreadable, starting fresh.', err);
      this.data = clone(DEFAULTS);
    }
    return this.data;
  },

  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('Could not persist progress (storage disabled?)', err);
    }
  },

  reset() {
    this.data = clone(DEFAULTS);
    this.write();
  },

  addCoins(n) {
    this.data.coins = Math.max(0, (this.data.coins || 0) + n);
    this.write();
    return this.data.coins;
  },

  unlockFighter(id) {
    const list = this.data.fighter.unlocked;
    if (!list.includes(id)) {
      list.push(id);
      this.write();
      return true;
    }
    return false;
  },
};
