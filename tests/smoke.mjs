/**
 * Headless smoke tests for the pure game logic.
 * Run with: npm run smoke
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { FIGHTERS, fighterById, STAGES, stageById } from '../src/data/fighters.js';
import { Tournament, mulberry32, ROUND_NAMES } from '../src/systems/tournament.js';
import { buildLadder, endingFor, ENDINGS } from '../src/systems/arcade.js';
import { buildCharacter } from '../src/render/character.js';
import { ASSET_PATHS } from '../src/render/assets.js';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as A from '../src/render/anim.js';
import { FX } from '../src/render/fx.js';

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// ---------------------------------------------------------------- roster data
ok(FIGHTERS.length === 8, `expected 8 fighters, got ${FIGHTERS.length}`);
const ids = new Set();
for (const f of FIGHTERS) {
  ids.add(f.id);
  ok(/^[a-z]+$/.test(f.id), `${f.id}: id must be lowercase letters`);
  ok(f.name && f.title && f.style, `${f.id}: missing name/title/style`);
  ok(f.stats && ['power', 'speed', 'defense', 'technique'].every((k) => f.stats[k] > 0), `${f.id}: bad stats`);
  ok(f.mods && f.mods.health > 0 && f.mods.walkSpeed > 0, `${f.id}: bad mods`);
  const moves = Object.values(f.moveset || {});
  ok(moves.length >= 10, `${f.id}: moveset too small (${moves.length})`);
  ok(f.colors && f.colors.primary && f.colors.secondary, `${f.id}: missing colours`);
  ok(typeof f.bio === 'string' && f.bio.length > 20, `${f.id}: missing bio`);
  for (const m of moves) {
    ok(m.id && m.name, `${f.id}: move missing id/name`);
    const dmg = m.projectile ? m.projectile.damage : m.damage;
    ok(dmg > 0 && dmg < 60, `${f.id}/${m.id}: damage out of range (${dmg})`);
    ok(m.startup + m.active + m.recovery > 0, `${f.id}/${m.id}: zero-length move`);
    ok(m.reach > 0 || m.projectile, `${f.id}/${m.id}: no reach and no projectile`);
    ok(Number.isFinite(m.hitstun) && m.hitstun > 0, `${f.id}/${m.id}: bad hitstun`);
  }
  ok(moves.some((m) => m.superMove), `${f.id}: no super`);
  ok(moves.some((m) => m.projectile), `${f.id}: no projectile`);
  const idsSet = new Set(moves.map((m) => m.id));
  ok(idsSet.size === moves.length, `${f.id}: duplicate move ids`);
  ok(moves.every((m) => m.name.length > 0), `${f.id}: unnamed move`);
}
ok(ids.size === 8, 'fighter ids must be unique');
ok(fighterById('bison').name.toLowerCase() === 'm. bison', 'boss lookup failed');
ok(FIGHTERS.every((f) => STAGES.every((s) => s.id !== f.id)), 'stage ids must not collide with fighter ids');
ok(stageById('coliseum').id === 'coliseum', 'coliseum stage lookup failed');

ok(STAGES.length >= 4, 'expected at least 4 stages');
for (const s of STAGES) {
  ok(s.id && s.name, 'stage missing id/name');
  ok(!('shadaloo' === s.id), 'legacy shadaloo stage id must be gone');
}

// ------------------------------------------------------------------- ladder
for (let seed = 0; seed < 40; seed++) {
  const ladder = buildLadder('ryu', seed * 977 + 1);
  ok(ladder.length === 7, `ladder should have 7 fights, got ${ladder.length}`);
  ok(ladder[ladder.length - 1].id === 'bison', 'boss must close the ladder');
  ok(new Set(ladder.map((e) => e.id)).size === 7, 'ladder opponents must be unique');
  ok(!ladder.some((e) => e.id === 'ryu'), 'player must not fight themselves');
  const diffs = ladder.map((e) => e.difficulty);
  ok(diffs[diffs.length - 1] >= diffs[0], 'difficulty should ramp');
  ok(ladder.every((e) => STAGES.some((s) => s.id === e.stage)), 'ladder stages must exist');
}
for (const f of FIGHTERS) {
  const e = endingFor(f.id);
  ok(Array.isArray(e) && e.length >= 1 && e.every((line) => line.length > 8), `${f.id}: bad ending card`);
}
ok(Object.keys(ENDINGS).length === 8, 'every fighter needs an ending');

// ---------------------------------------------------------------- tournament
let playerTitles = 0;
for (let seed = 0; seed < 60; seed++) {
  const t = new Tournament('chunli', seed * 7919 + 3, seed % 4);
  ok(t.rounds.length === 1 && t.currentMatches.length === 4, 'bracket must open with 4 matches');
  ok(t.currentMatches.some((m) => m.a.isPlayer || m.b.isPlayer), 'player must be in the bracket');
  let guard = 0;
  while (!t.champion && guard++ < 20) {
    if (t.playerMatch) t.reportPlayerResult(t.playerAlive && seed % 2 === 0 ? true : false, '2-0');
    else t.simulateRound();
  }
  ok(t.champion, 'tournament must produce a champion');
  ok(t.champion.id && t.champion.name, 'champion must be a real entrant');
  ok(t.rounds.length === 3, `tournament should be 3 rounds, got ${t.rounds.length}`);
  ok(t.rounds.every((r) => r.length && r.every((m) => m.winner)), 'all matches must resolve');
  if (t.champion.isPlayer) playerTitles++;
  const snap = t.snapshot();
  const t2 = Tournament.fromSnapshot(JSON.parse(JSON.stringify(snap)));
  ok(t2.champion.id === t.champion.id, 'snapshot round-trip lost the champion');
  ok(t2.playerId === 'chunli', 'snapshot lost the player id');
}
ok(playerTitles > 0, 'player should be able to win a tournament');

const rng = mulberry32(1234);
const seq = [rng(), rng(), rng()];
ok(seq.every((v) => v >= 0 && v < 1), 'rng must stay in [0,1)');
ok(mulberry32(1234)() === seq[0], 'rng must be deterministic');
ok(ROUND_NAMES.length === 3, 'round names');

// --------------------------------------------------------------- character rig
const rig = buildCharacter(fighterById('ryu'));
ok(rig.root && rig.joints, 'rig missing root/joints');
const jointNames = Object.keys(rig.joints);
ok(jointNames.length >= 15, `expected a full skeleton, got ${jointNames.length} joints`);
ok(rig.rootScale > 0, 'rig needs a scale');
const poses = {
  idle: A.poseIdle(0.3), walk: A.poseWalk(0.4, 1, 1), run: A.poseRun(0.5),
  crouch: A.poseCrouch(0.2), jump: A.poseJump(0.3, true), block: A.poseBlock(0.5),
  punch: A.posePunch(0.5), kick: A.poseKick(0.5), uppercut: A.poseUppercut(0.5),
  fireball: A.poseFireball(0.6), dash: A.poseDashStrike(0.5), hit: A.poseHit(0.5),
  ko: A.poseKO(1.2), victory: A.poseVictory(0.8), sit: A.poseSit(0.5),
};
for (const [name, pose] of Object.entries(poses)) {
  for (const key of Object.keys(pose)) {
    const v = pose[key];
    if (Array.isArray(v)) ok(v.length === 3 && v.every(Number.isFinite), `${name}.${key} must be 3 finite numbers`);
    else ok(Number.isFinite(v), `${name}.${key} must be finite`);
  }
  A.applyPose(rig, pose);
  ok(Object.values(rig.joints).every((j) => Number.isFinite(j.rotation.x)), `${name} produced NaN rotation`);
}
const blended = A.blendPoses(poses.idle, poses.kick, 0.5);
ok(Object.keys(blended).length >= Object.keys(poses.idle).length, 'blend lost channels');
rig.setFlash(1);
rig.update(1 / 60);
rig.setGlow(true);
rig.setGlow(false);
rig.dispose();
ok(!rig.root.parent, 'dispose should detach the rig');

// ---------------------------------------------------------------------- effects
const scene = new THREE.Scene();
const fx = new FX(scene, { max: 8 });
fx.burst(new THREE.Vector3(0, 1, 0), '#fff', { count: 30, power: 6 });
fx.shock(new THREE.Vector3(0, 0, 0), '#ff0', { scale: 2 });
fx.update(1 / 60);
fx.update(1.5);
fx.dispose();
ok(scene.children.length === 0, 'FX dispose should leave the scene clean');

// ------------------------------------------------------------------- balance
const avg = (k) => FIGHTERS.reduce((s, f) => s + f.stats[k], 0) / FIGHTERS.length;
for (const key of ['power', 'speed', 'defense', 'technique']) {
  const values = FIGHTERS.map((f) => f.stats[key]);
  const mean = avg(key);
  const spread = Math.max(...values) - Math.min(...values);
  ok(mean > 2 && mean < 8, `${key} mean out of range (${mean})`);
  ok(spread <= 6, `${key} spread is too wide (${spread})`);
}
const hp = FIGHTERS.map((f) => f.mods.health);
ok(Math.max(...hp) - Math.min(...hp) <= 300, `health spread too wide (${Math.min(...hp)}..${Math.max(...hp)})`);

// Every declared CC0 asset must actually exist and be non-trivial: a bad path
// would otherwise degrade to the procedural fallback and only show up visually.
const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
ok(ASSET_PATHS.length >= 9, `asset manifest looks empty (${ASSET_PATHS.length})`);
for (const path of ASSET_PATHS) {
  const file = join(publicDir, path);
  ok(existsSync(file), `missing asset: ${path}`);
  ok(statSync(file).size > 8192, `suspiciously small asset: ${path}`);
}

console.log(`✓ ${checks} checks passed · ${FIGHTERS.length} fighters · ${STAGES.length} stages`);
