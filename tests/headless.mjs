/**
 * Headless integration harness: stubs the DOM/canvas/audio surfaces just enough
 * to mount each game, step its simulation and catch runtime errors in CI
 * without a browser. Run with: node tests/headless.mjs
 */
import * as THREE from 'three';

// ------------------------------------------------------------------ DOM stubs
const noop = () => {};
function makeCtx() {
  const grad = { addColorStop: noop };
  return new Proxy({}, {
    get(_t, prop) {
      if (prop === 'canvas') return { width: 1, height: 1 };
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop === 'createPattern') return () => ({});
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'getContext') return () => makeCtx();
      return noop;
    },
    set() { return true; },
  });
}
function makeEl(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(), style: {}, dataset: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    children: [], innerHTML: '', textContent: '', width: 0, height: 0,
    appendChild: (c) => c, removeChild: noop, remove: noop,
    addEventListener: noop, removeEventListener: noop, setAttribute: noop,
    getContext: () => makeCtx(),
    querySelector: () => makeEl(), querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 1280, height: 720, left: 0, top: 0 }),
    focus: noop, blur: noop, click: noop, contains: () => false,
  };
  return el;
}
globalThis.document = {
  createElement: (tag) => makeEl(tag),
  getElementById: () => makeEl(),
  querySelector: () => makeEl(),
  querySelectorAll: () => [],
  body: makeEl('body'),
  documentElement: makeEl('html'),
  addEventListener: noop, removeEventListener: noop,
  readyState: 'complete',
};
globalThis.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: noop, removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
};
globalThis.localStorage = {
  _s: new Map(),
  getItem(k) { return this._s.has(k) ? this._s.get(k) : null; },
  setItem(k, v) { this._s.set(k, String(v)); },
  removeItem(k) { this._s.delete(k); },
};
// Keep the harness deterministic and free of dangling timers.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn) => { globalThis.__pending = fn; return 0; };

const { FighterGame } = await import('../src/games/fighter.js');
const { KartGame } = await import('../src/games/kart.js');
const { BrawlerGame } = await import('../src/games/brawler.js');
const { fighterById } = await import('../src/data/fighters.js');
const { TitleScene } = await import('../src/screens/title.js');
const { HubScene } = await import('../src/screens/hub.js');

// ---------------------------------------------------------------- fake services
function fakeInput() {
  const down = new Set();
  const pressed = new Set();
  return {
    down, pressed,
    x: 0, y: 0,
    isDown: (a) => down.has(a),
    wasPressed: (a) => pressed.has(a),
    press(a) { down.add(a); pressed.add(a); this.sync(); },
    release(a) { down.delete(a); this.sync(); },
    sync() {
      this.x = (down.has('right') ? 1 : 0) - (down.has('left') ? 1 : 0);
      this.y = (down.has('up') ? 1 : 0) - (down.has('down') ? 1 : 0);
    },
    clear() { down.clear(); pressed.clear(); this.x = 0; this.y = 0; },
    endFrame() { pressed.clear(); },
    matchMotion: () => false,
    update: noop,
  };
}
const audio = {
  playMusic: noop, stopMusic: noop, sfx: noop, ensure: noop, current: null,
};
function fakeEngine() {
  const scene = new THREE.Scene();
  return {
    camera: new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 300),
    scene, timeScale: 1, shake: noop,
    setScreen: noop, render: noop, resize: noop,
  };
}

const results = [];
function run(name, fn) {
  try {
    fn();
    results.push([name, true, '']);
  } catch (err) {
    results.push([name, false, err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)]);
  }
}

const DT = 1 / 60;
const tick = (game, input, n, onTick) => {
  for (let i = 0; i < n; i++) {
    onTick?.(i);
    game.update(DT);
    input?.endFrame?.();
  }
};

// -------------------------------------------------------------------- fighter
run('fighter: boots, fights, reports', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: { difficulty: 1 } } };
  let ended = null;
  const game = new FighterGame(app, {
    p1: 'ryu', p2: 'ken', stage: 'castle', difficulty: 1,
    title: 'TEST', onEnd: (r) => { ended = r; },
  });
  game.mount(fakeEngine());
  const startHp = game.p2.hp;
  tick(game, input, 900, (i) => {
    if (i % 24 === 0) { input.press('light'); }
    if (i % 24 === 3) { input.press('heavy'); }
    if (i % 90 < 30) input.press('right'); else input.release('right');
  });
  if (!Number.isFinite(game.p1.hp)) throw new Error('player hp went NaN');
  if (game.p2.hp === startHp) throw new Error('no damage was dealt to the CPU in 15s');
  if (!['intro', 'fight', 'roundEnd', 'ko', 'matchEnd'].includes(game.phase)) throw new Error(`bad phase ${game.phase}`);
  game.pause(); game.resume(); game.unmount();
  if (ended !== null) throw new Error('onEnd fired unexpectedly');
});

run('fighter: KO ends the round', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: {} } };
  const game = new FighterGame(app, { p1: 'akuma', p2: 'ryu', stage: 'storm', difficulty: 0, onEnd: noop });
  game.mount(fakeEngine());
  input.press('right');
  tick(game, input, 600, (i) => {
    if (i === 40) game.p2.hp = 1;          // one clean hit should finish it
    if (i % 12 === 0) input.press('heavy'); // keep swinging
  });
  if (game.wins[0] < 1 && game.phase !== 'roundEnd' && game.phase !== 'matchEnd') {
    throw new Error(`KO never registered (phase ${game.phase}, wins ${game.wins})`);
  }
  game.unmount();
});

// ----------------------------------------------------------------------- kart
run('kart: counts down, drives, laps', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: { lastFighter: 'ryu' } } };
  const game = new KartGame(app, { track: 'skyway', laps: 2, difficulty: 1, mode: 'gp', onEnd: noop });
  game.mount(fakeEngine());
  const startU = game.player.u;
  input.press('up');
  tick(game, input, 60 * 8);
  if (game.phase !== 'race') throw new Error(`phase stuck at ${game.phase}`);
  if (game.player.speed <= 1) throw new Error(`kart did not accelerate (${game.player.speed})`);
  if (game.player.u === startU) throw new Error('kart did not move along the track');
  if (!Number.isFinite(game.player.lateral)) throw new Error('lateral went NaN');
  if (!Number.isFinite(game.track.length) || game.track.length < 50) throw new Error('bad track length');
  // Force a full lap wrap.
  game.player.dist = game.track.length * 1.02;
  game.player.prevU = 0.99;
  game.player.u = 0.01;
  tick(game, input, 5);
  if (game.player.lap < 2) throw new Error(`lap did not increment (${game.player.lap})`);
  // Drift + item
  input.press('drift'); input.press('right');
  tick(game, input, 60);
  input.release('drift'); input.release('right');
  game.player.item = 'shell';
  input.press('action');
  tick(game, input, 12);
  game.pause(); game.resume(); game.unmount();
});

// -------------------------------------------------------------------- brawler
run('brawler: spawns, fights, waves', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: { lastFighter: 'zangief' } } };
  const game = new BrawlerGame(app, { fighter: 'zangief', difficulty: 1, onEnd: noop });
  game.mount(fakeEngine());
  tick(game, input, 60 * 6, (i) => {
    if (i % 18 === 0) input.press('punch');
    if (i % 40 === 0) input.press('kick');
    if (i % 200 < 100) input.press('right'); else input.release('right');
  });
  if (!game.enemies.length) throw new Error('no enemies spawned');
  if (!Number.isFinite(game.player.hp) || game.player.hp <= 0) throw new Error(`player hp invalid (${game.player.hp})`);
  if (!Number.isFinite(game.player.x) || !Number.isFinite(game.player.z)) throw new Error('player position NaN');
  if (game.wave < 1) throw new Error('wave counter broke');
  if (game.score < 0) throw new Error('score broke');
  // Simulate a cleared wave.
  for (const e of game.enemies) { e.hp = 0; e.koTime = 3; }
  game.spawnQueue = [];
  tick(game, input, 60 * 3);
  if (game.wave < 2) throw new Error(`wave did not advance (${game.wave})`);
  game.pause(); game.resume(); game.unmount();
});

// -------------------------------------------------------------- title and hub
run('title: builds the 3D backdrop', () => {
  const app = { audio, input: fakeInput(), save: { data: { lastFighter: 'ryu' } } };
  const scene = new TitleScene(app);
  scene.mount(fakeEngine());
  for (let i = 0; i < 180; i++) scene.update(DT);
  if (!scene.fighters.length) throw new Error('no poster fighters');
  if (!Number.isFinite(scene.whale.position.y)) throw new Error('whale position NaN');
  scene.unmount();
});

run('hub: lobby builds and stations are reachable', () => {
  const input = fakeInput();
  const app = { audio, input, save: { data: { lastFighter: 'chunli' } } };
  let entered = null;
  const hub = new HubScene(app, { fighter: 'chunli', onStation: (id) => { entered = id; } });
  hub.mount(fakeEngine());
  if (!hub.lobby.stations.length) throw new Error('no stations in the lobby');
  const ids = hub.lobby.stations.map((s) => s.id);
  for (const want of ['fighter', 'kart', 'brawler', 'tournament']) {
    if (!ids.includes(want)) throw new Error(`missing station: ${want}`);
  }
  // Walk for a bit, then stand on a cabinet and interact.
  input.press('up');
  for (let i = 0; i < 120; i++) { hub.update(DT); input.endFrame(); }
  input.release('up');
  const target = hub.lobby.stations.find((s) => s.id === 'fighter');
  hub.player.x = target.position.x;
  hub.player.z = target.position.z;
  hub.cooldown = 0;
  input.press('action');
  hub.update(DT);
  input.endFrame();
  if (entered !== 'fighter') throw new Error(`interaction did not fire (got ${entered})`);
  hub.unmount();
});

// ---------------------------------------------------------------------- report
let failed = 0;
for (const [name, pass, err] of results) {
  console.log(`${pass ? '✓' : '✗'} ${name}${pass ? '' : `\n    ${err}`}`);
  if (!pass) failed++;
}
if (failed) {
  console.error(`\n${failed} headless test(s) failed`);
  process.exit(1);
}
console.log(`\n✓ ${results.length} headless game tests passed`);
realSetTimeout(() => {}, 0);
process.exit(0);
