// @ts-check
/**
 * Arcade Mode: the Shadaloo tournament ladder.
 * Seven opponents, rising difficulty, classic arcade structure. Presentation is
 * deliberately terse — VS card, match, result — with no invented narrative.
 */
import { FIGHTERS, fighterById, STAGES } from '../data/fighters.js';
import { mulberry32 } from './tournament.js';

export const LADDER_LABELS = ['ROUND 1', 'ROUND 2', 'ROUND 3', 'ROUND 4', 'QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
const LADDER_STAGES = ['castle', 'harbor', 'storm', 'harbor', 'castle', 'storm', 'coliseum'];
const LADDER_DIFFICULTY = [0, 0, 1, 1, 2, 2, 3];

const strength = (f) => f.stats.power + f.stats.speed + f.stats.defense + f.stats.technique;

export function buildLadder(playerId, seed = (Date.now() & 0xffffff)) {
  const rng = mulberry32(seed);
  const others = FIGHTERS.filter((f) => f.id !== playerId);
  // Sort by overall strength, then add a little seed-based jitter so runs differ.
  const jittered = others
    .map((f) => ({ f, key: strength(f) + rng() * 5 }))
    .sort((a, b) => a.key - b.key)
    .map((e) => e.f);
  // Boss always closes the ladder.
  const bossIdx = jittered.findIndex((f) => f.id === 'bison');
  if (bossIdx >= 0) {
    const [boss] = jittered.splice(bossIdx, 1);
    jittered.push(boss);
  } else if (jittered.length) {
    jittered.push(jittered.shift());
  }
  return jittered.map((f, i) => ({
    id: f.id,
    name: f.name,
    title: f.title,
    label: LADDER_LABELS[Math.min(i, LADDER_LABELS.length - 1)],
    stage: LADDER_STAGES[Math.min(i, LADDER_STAGES.length - 1)],
    difficulty: LADDER_DIFFICULTY[Math.min(i, LADDER_DIFFICULTY.length - 1)],
  }));
}

/** Classic arcade ending cards: short, in-world, no fabricated plot. */
export const ENDINGS = {
  ryu: ['Ryu wins the Shadaloo tournament.', 'He leaves the belt on the stage and walks out before the crowd settles. The fight was the point.'],
  ken: ['Ken takes the belt and the prize money.', 'He spends the night signing autographs, then books a flight home to his family.'],
  chunli: ['Chun-Li closes the Shadaloo file for good.', 'The evidence from the tournament floor finishes what she started years ago.'],
  guile: ['Guile wins on Shadaloo soil.', 'He flies home, hands the trophy to his daughter, and does not talk about it again.'],
  zangief: ['Zangief lifts the trophy over his head.', 'Somewhere in the crowd, the Red Cyclone fan club sets off fireworks.'],
  sagat: ['Sagat defeats the entire bracket.', 'He does not celebrate. He leaves to find the next strong opponent.'],
  bison: ['Bison wins his own tournament.', 'Shadaloo takes the arena, the broadcast and the belt. Nobody is surprised.'],
  akuma: ['Akuma ends the tournament.', 'He does not take the belt. He was only interested in the fight.'],
};

export const endingFor = (id) => ENDINGS[id] || [fighterById(id).name + ' takes the tournament.'];
export const stageForRound = (i) => STAGES.find((s) => s.id === LADDER_STAGES[Math.min(i, LADDER_STAGES.length - 1)]) || STAGES[0];
