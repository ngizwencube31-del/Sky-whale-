/**
 * Smoke tests: roster/frame-data invariants and the fighting simulation.
 * Runs in plain Node — no DOM, no canvas, no GPU.
 */
import assert from 'node:assert/strict';
import {
  ROSTER, STAGES, NORMALS, BUTTONS, PHYSICS, buildMoveset, fighterById,
} from '../src/fight/data.js';
import { Match, EMPTY_INPUT, numpad, hurtbox, worldBox } from '../src/fight/sim.js';

let checks = 0;
function ok(cond, message) {
  assert.ok(cond, message);
  checks += 1;
}

const INPUT = (o = {}) => ({ dir: 5, mask: 0, press: 0, ...o });
const run = (m, n, a = EMPTY_INPUT, b = EMPTY_INPUT) => { for (let i = 0; i < n; i += 1) m.step(a, b); };

/* ------------------------------------------------------------------ data */
ok(ROSTER.length === 8, `expected 8 fighters, got ${ROSTER.length}`);
ok(new Set(ROSTER.map((f) => f.id)).size === ROSTER.length, 'duplicate fighter ids');

for (const f of ROSTER) {
  ok(typeof f.name === 'string' && f.name.length > 1, `${f.id}: missing name`);
  ok(f.palette.skin && f.palette.gi && f.palette.hair, `${f.id}: incomplete palette`);
  ok(f.mods.health > 500 && f.mods.health < 2000, `${f.id}: implausible health ${f.mods.health}`);

  const set = buildMoveset(f);
  for (const key of ['projectile', 'dp', 'rush', 'super']) {
    const mv = set[key];
    ok(!!mv, `${f.id}: missing ${key}`);
    ok(mv.startup >= 1 && mv.active >= 1 && mv.recovery >= 0, `${f.id}/${key}: bad frame counts`);
    ok(mv.box.w > 0 && mv.box.h > 0, `${f.id}/${key}: empty hitbox`);
    ok(mv.damage >= 0, `${f.id}/${key}: negative damage`);
  }
  ok(set.super.superCost === 100, `${f.id}: super must cost one bar`);
  ok(set.projectile.projectile === undefined || set.projectile.projectile.speed >= 0, `${f.id}: bad projectile speed`);
}

ok(STAGES.length === 4, `expected 4 stages, got ${STAGES.length}`);
ok(new Set(STAGES.map((s) => s.id)).size === STAGES.length, 'duplicate stage ids');

// 18 normals per character: 6 buttons × stand/crouch/air.
ok(Object.keys(NORMALS).length === 18, `expected 18 normals, got ${Object.keys(NORMALS).length}`);
for (const b of BUTTONS) {
  for (const prefix of ['s', 'c', 'j']) {
    const mv = NORMALS[`${prefix}${b}`];
    ok(!!mv, `missing normal ${prefix}${b}`);
    ok(mv.startup >= 1 && mv.active >= 1, `${prefix}${b}: bad frames`);
    ok(mv.hitstun > mv.blockstun, `${prefix}${b}: hitstun must exceed blockstun`);
    ok(mv.box.x + mv.box.w <= 220, `${prefix}${b}: hitbox reach is absurd`);
  }
}
ok(NORMALS.cHK.level === 'low' && NORMALS.cHK.knockdown, 'sweep must be a low knockdown');
ok(NORMALS.jHK.level === 'overhead', 'jumping heavy must be an overhead');

// Heavier buttons must hit harder than lighter ones in the same stance.
for (const prefix of ['s', 'c', 'j']) {
  ok(NORMALS[`${prefix}LP`].damage < NORMALS[`${prefix}MP`].damage, `${prefix}: LP must be lighter than MP`);
  ok(NORMALS[`${prefix}MP`].damage < NORMALS[`${prefix}HP`].damage, `${prefix}: MP must be lighter than HP`);
}

/* ------------------------------------------------------------- geometry */
ok(numpad(0, 0) === 5, 'neutral direction must be 5');
ok(numpad(1, 0) === 6 && numpad(-1, 0) === 4, 'horizontal numpad mapping');
ok(numpad(0, -1) === 8 && numpad(0, 1) === 2, 'vertical numpad mapping');
ok(numpad(1, 1) === 3 && numpad(-1, 1) === 1, 'diagonal numpad mapping');

/* ------------------------------------------------------------------- sim */
{
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 5 });
  ok(m.phase === 'intro', 'match must start with an intro');
  run(m, 54);
  ok(m.phase === 'fight', 'intro must hand over to the fight');

  const before = m.p2.health;
  m.p1.x = 0; m.p2.x = 110;
  run(m, 1, INPUT({ press: 1, mask: 1 }));
  run(m, 16);
  ok(m.p2.health < before, 'a jab must damage a standing opponent');
  ok(m.p1.meter > 0, 'landing a hit must build meter');
}

{
  // Blocking: holding away stops normals entirely.
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 6 });
  run(m, 54);
  m.p1.x = 0; m.p2.x = 110; m.p2.state = 'idle';
  const hp = m.p2.health;
  run(m, 1, INPUT({ press: 1, mask: 1 }), INPUT({ dir: 6 }));
  run(m, 14, EMPTY_INPUT, INPUT({ dir: 6 }));
  ok(m.p2.health === hp, 'a blocked normal must deal no damage');
  ok(m.p2.state === 'blockstun', 'blocking must put the defender in blockstun');
  ok(m.p2.guard < 100, 'blocking must spend guard meter');
}

{
  // Low hits beat standing block; crouch-block stops them.
  for (const [defence, shouldHit] of [[6, true], [3, false]]) {
    const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 7 });
    run(m, 54);
    m.p1.x = 0; m.p2.x = 110; m.p2.state = 'idle';
    const hp = m.p2.health;
    run(m, 1, INPUT({ dir: 2, press: 32, mask: 32 }), INPUT({ dir: defence }));
    run(m, 20, INPUT({ dir: 2 }), INPUT({ dir: defence }));
    const hit = m.p2.health < hp;
    ok(hit === shouldHit, `sweep vs defence ${defence} should ${shouldHit ? 'hit' : 'be blocked'}`);
  }
}

{
  // Throws: point blank, and techable.
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 8 });
  run(m, 54);
  m.p1.x = 0; m.p2.x = 60; m.p2.state = 'idle'; m.p1.state = 'idle';
  const hp = m.p2.health;
  m.step(INPUT({ press: 1 | 8, mask: 1 | 8 }), EMPTY_INPUT);
  ok(m.p2.health < hp, 'a point-blank throw must connect');
  ok(m.p2.state === 'knockdown', 'a throw must knock down');
}

{
  // Projectiles spawn, travel, and cancel each other.
  for (const side of [0, 1]) {
    const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ryu'), seed: 9 + side });
    const feed = (inp) => m.step(side === 0 ? inp : EMPTY_INPUT, side === 1 ? inp : EMPTY_INPUT);
    run(m, 54);
    // Player 2 faces left, so the motion mirrors: 2-1-4 instead of 2-3-6.
    const mirror = (d) => (side === 0 ? d : d === 3 ? 1 : d === 6 ? 4 : d);
    for (const d of [2, 3, 6]) feed(INPUT({ dir: mirror(d) }));
    feed(INPUT({ dir: mirror(6), press: 4, mask: 4 }));
    for (let i = 0; i < 13; i += 1) feed(EMPTY_INPUT);
    const shot = m.projectiles.find((p) => p.owner === side);
    ok(!!shot, `player ${side + 1} fireball should spawn`);
    const x0 = shot.x;
    feed(EMPTY_INPUT);
    ok(shot.x !== x0, 'a fireball must travel');
  }

  // Two fireballs fired at each other cancel out.
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ryu'), seed: 20 });
  const feed = (side, inp) => m.step(side === 0 ? inp : EMPTY_INPUT, side === 1 ? inp : EMPTY_INPUT);
  run(m, 54);
  for (const side of [0, 1]) {
    const mirror = (d) => (side === 0 ? d : d === 3 ? 1 : d === 6 ? 4 : d);
    for (const d of [2, 3, 6]) feed(side, INPUT({ dir: mirror(d) }));
    feed(side, INPUT({ dir: mirror(6), press: 4, mask: 4 }));
    for (let i = 0; i < 13; i += 1) feed(side, EMPTY_INPUT);
  }
  for (let i = 0; i < 90; i += 1) m.step(EMPTY_INPUT, EMPTY_INPUT);
  ok(m.projectiles.length === 0, 'projectiles must expire or clash, never leak');
}

{
  // Supers cost a full bar and never fire without one.
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 10 });
  run(m, 54);
  m.p1.x = 0; m.p2.x = 120;
  for (const d of [2, 3, 6, 2, 3, 6]) m.step(INPUT({ dir: d }), EMPTY_INPUT);
  m.step(INPUT({ dir: 6, press: 4, mask: 4 }), EMPTY_INPUT);
  ok(m.p1.move?.kind !== 'super', 'super must not come out at zero meter');
  run(m, 46); // let the whiffed attempt recover before buffering again

  m.p1.meter = 100;
  m.p1.state = 'idle'; m.p1.move = null;
  for (const d of [2, 3, 6, 2, 3, 6]) m.step(INPUT({ dir: d }), EMPTY_INPUT);
  m.step(INPUT({ dir: 6, press: 4, mask: 4 }), EMPTY_INPUT);
  ok(m.p1.move?.kind === 'super', 'super must come out with a full bar');
  ok(m.p1.meter === 0, 'super must spend the bar');
}

{
  // Determinism: identical inputs produce identical state.
  const hash = () => {
    const m = new Match({ p1: fighterById('chunli'), p2: fighterById('zangief'), seed: 42 });
    for (let i = 0; i < 400; i += 1) {
      const a = INPUT({ dir: 5 + (i % 4 === 0 ? 1 : 0), press: i % 23 === 0 ? 4 : 0, mask: 0 });
      const b = INPUT({ dir: 5 - (i % 5 === 0 ? 1 : 0), press: i % 31 === 0 ? 16 : 0, mask: 0 });
      m.step(a, b);
    }
    return [m.p1.x, m.p1.y, m.p2.x, m.p2.y, m.p1.health, m.p2.health].map((v) => v.toFixed(4)).join(',');
  };
  ok(hash() === hash(), 'the same input stream must produce the same match');
}

{
  // A full round: KO ends the round, and two rounds end the match.
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('ken'), seed: 11 });
  run(m, 54);
  m.p2.health = 1;
  m.p1.x = 0; m.p2.x = 100; m.p2.state = 'idle';
  run(m, 1, INPUT({ press: 4, mask: 4 }));
  run(m, 20);
  ok(m.phase === 'ko', 'a killing blow must enter the KO phase');
  run(m, 260);
  ok(m.wins[0] === 1, 'the round must be awarded to the winner');
  ok(m.round === 2 || m.phase === 'matchEnd', 'the match must advance to round 2');
}

/* -------------------------------------------------------------------- AI */
{
  const { Brain } = await import('../src/fight/ai.js');
  const m = new Match({ p1: fighterById('guile'), p2: fighterById('akuma'), seed: 12 });
  const b1 = new Brain(m, 0, 2, () => m.rng());
  const b2 = new Brain(m, 1, 3, () => m.rng());
  for (let i = 0; i < 900 && !m.finished; i += 1) m.step(b1.update(), b2.update());
  ok(Number.isFinite(m.p1.x) && Number.isFinite(m.p2.x), 'AI drove a fighter to a non-finite position');
  ok(m.p1.health >= 0 && m.p2.health >= 0, 'health must never go negative');
  ok(m.p1.x > -561 && m.p1.x < 561, 'AI walked out of the stage');
}

/* ---------------------------------------------------------- hurt/hitboxes */
{
  const m = new Match({ p1: fighterById('sagat'), p2: fighterById('chunli'), seed: 13 });
  const f = m.p1;
  f.x = 0; f.facing = 1;
  const hb = worldBox(f, { x: 40, y: 100, w: 60, h: 40 });
  ok(hb.x === 40 && hb.w === 60, 'a right-facing hitbox must project forward');
  f.facing = -1;
  const mirrored = worldBox(f, { x: 40, y: 100, w: 60, h: 40 });
  ok(mirrored.x === -100, 'a left-facing hitbox must mirror around the body');
  ok(hurtbox(f).h > 100, 'a standing hurtbox must be tall');
  f.state = 'crouch';
  ok(hurtbox(f).h < 110, 'a crouching hurtbox must be short');
}

ok(PHYSICS.gravity > 0 && PHYSICS.jumpVy > 0, 'gravity and jump velocity must be positive');

console.log(`✓ ${checks} checks passed · ${ROSTER.length} fighters · ${STAGES.length} stages · ${Object.keys(NORMALS).length} normals`);
