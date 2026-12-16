// @ts-check
/**
 * Eight-entrant single-elimination tournament ladder.
 * Pure logic (no DOM) so it can be simulated, saved and unit-tested.
 */
import { FIGHTERS, fighterById } from '../data/fighters.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ratingOf(def, rng = Math.random) {
  const s = def.stats;
  const base = s.power * 1.3 + s.speed * 1.15 + s.defense * 1.15 + s.technique * 1.4;
  return base + rng() * 6;
}

function entrant(def, isPlayer) {
  return {
    id: def.id,
    name: def.name,
    title: def.title,
    color: def.colors.secondary,
    accent: def.colors.accent,
    isPlayer,
  };
}

export class Tournament {
  constructor(playerId, seed = (Date.now() & 0xfffffff), difficulty = 1) {
    this.playerId = playerId;
    this.seed = seed;
    this.difficulty = difficulty;
    this.rng = mulberry32(seed);
    this.round = 0;
    this.champion = null;
    this.playerOut = false;
    this.rounds = [];
    this._build();
  }

  _build() {
    const others = FIGHTERS.filter((f) => f.id !== this.playerId);
    // Shuffle the field with the tournament seed so rematches differ.
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    const player = fighterById(this.playerId);
    const field = [player, ...others.slice(0, 7)];
    // Player enters in a random quarter of the bracket.
    const slot = Math.floor(this.rng() * 8);
    const ordered = field.slice();
    const pIdx = ordered.findIndex((f) => f.id === this.playerId);
    [ordered[pIdx], ordered[slot]] = [ordered[slot], ordered[pIdx]];

    const matches = [];
    for (let i = 0; i < 8; i += 2) {
      matches.push({
        a: entrant(ordered[i], ordered[i].id === this.playerId),
        b: entrant(ordered[i + 1], ordered[i + 1].id === this.playerId),
        winner: null,
        score: null,
      });
    }
    this.rounds = [matches];
  }

  get currentMatches() { return this.rounds[this.round] || []; }

  get playerMatch() {
    return this.currentMatches.find((m) => !m.winner && (m.a.isPlayer || m.b.isPlayer)) || null;
  }

  get playerAlive() {
    if (this.champion) return this.champion.isPlayer;
    return this.rounds.flat().some((m) => (m.a.isPlayer || m.b.isPlayer) && (!m.winner || m.winner === (m.a.isPlayer ? 'a' : 'b')));
  }

  get isFinal() { return this.round === 2; }

  opponentOf(match) {
    if (!match) return null;
    return match.a.isPlayer ? match.b : match.a;
  }

  /** Player result: true/false. Simulates the rest of the round, then advances. */
  reportPlayerResult(playerWon, score = '2-0') {
    const match = this.playerMatch;
    if (!match) return this.snapshot();
    const playerSide = match.a.isPlayer ? 'a' : 'b';
    match.winner = playerWon ? playerSide : (playerSide === 'a' ? 'b' : 'a');
    match.score = score;
    if (!playerWon) this.playerOut = true;
    for (const m of this.currentMatches) {
      if (m !== match && !m.winner) this._simulate(m);
    }
    this._advanceRound();
    return this.snapshot();
  }

  /** Auto-resolve the whole round (used when the player is eliminated). */
  simulateRound() {
    for (const m of this.currentMatches) if (!m.winner) this._simulate(m);
    this._advanceRound();
    return this.snapshot();
  }

  _simulate(match) {
    const ra = ratingOf(fighterById(match.a.id), this.rng);
    const rb = ratingOf(fighterById(match.b.id), this.rng);
    const total = ra + rb;
    const aWins = this.rng() < ra / total;
    match.winner = aWins ? 'a' : 'b';
    match.score = `${2}-${this.rng() < 0.55 ? 0 : 1}`;
  }

  _advanceRound() {
    const winners = this.currentMatches.map((m) => (m.winner === 'a' ? m.a : m.b));
    if (winners.length === 1) {
      this.champion = winners[0];
      return;
    }
    const next = [];
    for (let i = 0; i < winners.length; i += 2) {
      next.push({ a: winners[i], b: winners[i + 1], winner: null, score: null });
    }
    this.rounds.push(next);
    this.round++;
  }

  snapshot() {
    return {
      round: this.round,
      rounds: this.rounds,
      champion: this.champion,
      playerOut: this.playerOut,
      seed: this.seed,
      playerId: this.playerId,
      difficulty: this.difficulty,
    };
  }

  static fromSnapshot(snap) {
    const t = Object.create(Tournament.prototype);
    Object.assign(t, snap);
    t.rng = mulberry32(snap.seed || 1);
    return t;
  }
}

export const ROUND_NAMES = ['QUARTER-FINALS', 'SEMI-FINALS', 'GRAND FINAL'];
