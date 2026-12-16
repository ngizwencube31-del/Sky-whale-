/**
 * Headless integration tests.
 *
 * Mounts the real fight screen against a stub DOM/canvas and drives it frame by
 * frame: the renderer, the camera, the HUD and the event → audio pipeline all
 * have to survive a whole match without a browser.
 */
import assert from 'node:assert/strict';

let checks = 0;
function ok(cond, message) {
  assert.ok(cond, message);
  checks += 1;
}

/* ------------------------------------------------------------- DOM stubs */
function makeCtx() {
  const gradient = { addColorStop() {} };
  const base = {
    canvas: { width: 1280, height: 720 },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createPattern: () => ({}),
    measureText: () => ({ width: 12 }),
    getImageData: () => ({ data: [] }),
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
}

function makeCanvas() {
  const ctx = makeCtx();
  return {
    width: 0, height: 0, style: {}, className: '',
    getContext: () => ctx,
    remove() {}, addEventListener() {},
  };
}

const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? makeCanvas() : { style: {}, appendChild() {}, addEventListener() {} }),
  getElementById: () => ({ style: {}, innerHTML: '', classList: { add() {}, remove() {} }, appendChild() {}, addEventListener() {}, querySelectorAll: () => [] }),
  body: { classList: { add() {}, remove() {} }, appendChild() {} },
  readyState: 'complete',
  addEventListener() {},
};

globalThis.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  getGamepads: () => [],
};
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

/* --------------------------------------------------------------- imports */
const { FightScreen } = await import('../src/fight/screen.js');
const { Match } = await import('../src/fight/sim.js');
const { Brain } = await import('../src/fight/ai.js');
const { fighterById, ROSTER, STAGES } = await import('../src/fight/data.js');
const { save } = await import('../src/core/save.js');

const container = { appendChild() {}, innerHTML: '' };
let audioCalls = 0;
const app = {
  input: { pollGamepads() {}, read: () => ({ dir: 5, mask: 0, press: 0 }) },
  audio: { sfx() { audioCalls += 1; }, playMusic() {} },
};

/* ------------------------------------------------------- screen lifecycle */
{
  const screen = new FightScreen(app, { p1: 'ryu', p2: 'ken', tier: 2, seed: 77, stage: 'dohyo' });
  screen.mount(container);
  ok(screen.alive, 'screen must mount a canvas');
  ok(screen.canvas.width > 0 && screen.canvas.height > 0, 'canvas must be sized');

  for (let i = 0; i < 240; i += 1) {
    screen.step();
    if (i % 8 === 0) screen.render();
  }
  ok(screen.match.phase !== 'intro', 'the match must leave the intro');
  ok(screen.match.timeLeft < 99 * 60, 'the round timer must run down');
  ok(audioCalls > 0, 'simulation events must reach the audio layer');
  ok(Number.isFinite(screen.cam.x) && Number.isFinite(screen.cam.zoom), 'camera must stay finite');

  // Force a KO at the simulation level and make sure the presentation path
  // (banner, focus lines, white flash, result hand-off) survives.
  screen.match.p2.health = 0;
  for (let i = 0; i < 60; i += 1) { screen.step(); screen.render(); }
  ok(screen.match.phase === 'ko' || screen.match.phase === 'roundEnd' || screen.match.phase === 'matchEnd', `KO presentation reached (${screen.match.phase})`);

  screen.pause();
  screen.render();
  ok(screen.paused, 'pause must stop the loop clock');
  screen.resume();
  ok(!screen.paused, 'resume must restart it');

  screen.destroy();
  ok(!screen.alive, 'destroy must release the canvas');
}

/* ------------------------------------------------- full CPU match to a KO */
{
  const m = new Match({ p1: fighterById('ryu'), p2: fighterById('bison'), seed: 4242, roundsToWin: 1 });
  const a = new Brain(m, 0, 3, () => m.rng());
  const b = new Brain(m, 1, 2, () => m.rng());
  let frames = 0;
  while (!m.finished && frames < 60 * 90) {
    m.step(a.update(), b.update());
    frames += 1;
  }
  ok(m.finished || frames === 60 * 90, 'a CPU match must finish or hit the time limit');
  ok(m.p1.x >= -560 && m.p1.x <= 560 && m.p2.x >= -560 && m.p2.x <= 560, 'fighters must stay inside the stage');
  ok(Number.isFinite(m.p1.y) && Number.isFinite(m.p2.y), 'vertical physics must stay finite');
  ok(m.p1.health >= 0 && m.p2.health >= 0, 'health must clamp at zero');
  if (m.finished) {
    ok([0, 1].includes(m.result.winner), 'a finished match must have a winner');
    ok(m.result.wins[0] === m.roundsToWin || m.result.wins[1] === m.roundsToWin, 'the winner must hold the required rounds');
  }
}

/* --------------------------------------------------------------- roster */
{
  ok(ROSTER.length === 8 && STAGES.length === 4, 'roster and stage tables must be intact');
  const seen = new Set();
  for (const f of ROSTER) {
    const m = new Match({ p1: f, p2: ROSTER[0], seed: 1 });
    m.step({ dir: 6, mask: 0, press: 0 }, { dir: 4, mask: 0, press: 0 });
    ok(!seen.has(f.id), `${f.id} instantiated twice?`);
    seen.add(f.id);
    ok(m.p1.def.id === f.id, `${f.id} must build its own fighter`);
  }
}

/* ---------------------------------------------------------- save migration */
{
  storage.set('skywhale-arcade-v2', JSON.stringify({
    version: 2,
    coins: 640,
    fighter: { wins: 12, losses: 4, unlocked: ['akuma'], bestStreak: 5 },
    settings: { music: 0.3, sfx: 0.8, mute: false, quality: 'low', hints: true },
    lastFighter: 'guile',
  }));
  const data = save.load();
  ok(data.version === 3, 'the save schema must migrate to v3');
  ok(data.coins === 640, 'coins must survive the rename');
  ok(data.career.wins === 12 && data.career.losses === 4, 'career record must survive the rename');
  ok(data.lastFighter === 'guile', 'last fighter must survive the rename');
  ok(data.kart === undefined && data.brawler === undefined, 'retired modes must be dropped from the save');
  ok(storage.get('redhorizon-v1'), 'the migrated save must be written under the new key');
}

/* ---------------------------------------------------------- corrupt saves */
{
  // Corrupt main save with a healthy legacy save: recover the legacy progress.
  storage.set('redhorizon-v1', '{ this is not json');
  const recovered = save.load();
  ok(recovered.career.wins === 12, 'a corrupt new save must fall back to the legacy one');

  // Nothing readable at all: clean defaults, never a crash.
  storage.delete('skywhale-arcade-v2');
  storage.set('redhorizon-v1', '{ this is not json');
  const data = save.load();
  ok(data.career.wins === 0, 'a corrupt save with no fallback must reset to defaults');
  ok(data.version === 3, 'defaults must carry the current version');
}

/* -------------------------------------------------------- app shell boot */
{
  // The real App, menus and ladder flow, all against the stub DOM. This is the
  // path the browser takes on load, so a typo in a menu handler fails CI.
  const { App } = await import('../src/app.js');
  const shell = new App();
  shell.boot();
  ok(shell.mode === 'title', 'the app must boot into the title screen');
  shell.showSelect('arcade');
  ok(shell.mode === 'select', 'arcade must open the character select');
  ok(shell.cursor >= 0, 'the select cursor must be valid');
  shell.pickFighter('chunli');
  ok(shell.mode === 'fight' && !!shell.screen, 'picking a fighter must start a match');
  ok(shell.screen.match.p1.def.id === 'chunli', 'the chosen fighter must be player 1');
  ok(shell.screen.match.p2.def.id === 'ken', 'the ladder must start against Ken');

  for (let i = 0; i < 180; i += 1) {
    shell.screen.step();
    if (i % 30 === 0) shell.screen.render();
  }
  ok(shell.screen.match.phase !== 'intro', 'the ladder match must be running');

  shell.onFightEnd({ winner: 0, wins: [2, 0], perfect: false, rounds: 2, time: 900 });
  ok(shell.mode === 'result', 'finishing a fight must show the result screen');
  ok(save.data.career.wins >= 1, 'a win must be recorded in the career save');

  shell.nextLadderFight();
  ok(shell.ladderIndex === 1 && shell.mode === 'fight', 'the ladder must advance to fight two');
  ok(shell.screen.match.p2.def.id === 'chunli', 'fight two must be Chun-Li');
  shell.teardownFight();
  shell.showTitle();
  ok(shell.mode === 'title' && !shell.screen, 'returning to the title must release the match');
}

console.log(`✓ ${checks} headless checks passed`);
