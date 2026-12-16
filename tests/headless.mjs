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
const { Input } = await import('../src/core/input.js');
const { Game } = await import('../src/core/game.js');
const { disposeScene } = await import('../src/core/dispose.js');
const { mat } = await import('../src/core/engine.js');
const { save } = await import('../src/core/save.js');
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
/** Mount a fight with the CPU brain switched off, so mechanics are testable. */
function combatLab(opts = {}) {
  const input = fakeInput();
  const app = { input, audio, save: { data: {} } };
  const game = new FighterGame(app, {
    p1: 'ryu', p2: 'ken', stage: 'castle', difficulty: 1, onEnd: noop, ...opts,
  });
  game.mount(fakeEngine());
  game._aiIntent = () => ({ moveX: 0, crouch: false, jump: false, block: false, attack: null });
  for (let i = 0; i < 70; i++) { game.update(DT); input.endFrame(); } // skip the intro
  game.p1.x = -0.6; game.p2.x = 0.7;
  return { game, input };
}

run('fighter: mounts, lands hits, reports state', () => {
  const { game, input } = combatLab();
  if (game.phase !== 'fight') throw new Error(`phase should be fight, got ${game.phase}`);
  const startHp = game.p2.hp;
  input.press('punch');
  tick(game, input, 30);
  if (game.p2.hp >= startHp) throw new Error('jab did not connect in range');
  if (game.p1.totalHits < 1) throw new Error('hit counter did not move');
  if (!Number.isFinite(game.p1.hp) || !Number.isFinite(game.p2.x)) throw new Error('simulation produced NaN');
  game.pause(); game.resume(); game.unmount();
});

run('fighter: KO ends the round', () => {
  const { game, input } = combatLab({ p1: 'akuma', p2: 'ryu' });
  game.p2.hp = 1;
  let ended = false;
  game.opts.onEnd = () => { ended = true; };
  input.press('kick');
  tick(game, input, 90);
  if (game.wins[0] < 1 && !ended) throw new Error(`KO never registered (phase ${game.phase}, wins ${game.wins})`);
  game.unmount();
});

run('fighter: attack buffer survives recovery', () => {
  const { game, input } = combatLab();
  const p1 = game.p1;
  game.p2.x = -6; game.p2.hp = 999; // keep it out of the way
  const move = p1.def.moveset.strong;
  game._startAttack(p1, 'strong', move);
  p1.attackFrame = move.startup + move.active + move.recovery - 3;
  input.press('kick');
  tick(game, input, 12);
  if (p1.moveId !== 'kick') throw new Error(`buffered kick did not start (moveId ${p1.moveId})`);
  game.unmount();
});

run('fighter: special cancels a connected normal', () => {
  const { game, input } = combatLab();
  const p1 = game.p1;
  p1.meter = 100;
  const jab = p1.def.moveset.jab;
  game._startAttack(p1, 'jab', jab);
  p1.attackFrame = jab.startup;
  tick(game, input, 3);
  if (p1.hitCount < 1) throw new Error('setup jab did not connect');
  input.press('special');
  tick(game, input, 3);
  if (p1.moveId !== 'super') throw new Error(`cancel did not fire (moveId ${p1.moveId})`);
  if (p1.meter !== 0) throw new Error('super did not spend the meter');
  game.unmount();
});

run('fighter: counter-hits and combo scaling', () => {
  const { game } = combatLab();
  const p1 = game.p1, p2 = game.p2;
  const jab = p1.def.moveset.jab;

  p2.state = 'attack';
  p2.attack = p2.def.moveset.strong;
  p2.attackFrame = 1;                     // still in startup
  p2.blocking = false;
  let hp = p2.hp;
  game._applyHit(p1, p2, jab);
  if (p1.counters !== 1) throw new Error('counter-hit was not detected');
  const counterDamage = hp - p2.hp;

  // Reset and land a clean (non-counter) first hit for comparison.
  p1.counters = 0; p1.combo = 0; p2.state = 'idle'; p2.attack = null; p2.hp = 100;
  hp = p2.hp;
  game._applyHit(p1, p2, jab);
  const baseDamage = hp - p2.hp;
  if (counterDamage <= baseDamage) throw new Error(`counter (${counterDamage}) should beat base (${baseDamage})`);

  // Second hit of a combo is scaled down (use a big move so rounding is visible).
  const strong = p1.def.moveset.strong;
  p1.combo = 0; p2.hp = 200; p2.maxHp = 200;
  game._applyHit(p1, p2, strong);
  const first = 200 - p2.hp;
  const secondBefore = p2.hp;
  p2.state = 'idle'; p2.attack = null;
  game._applyHit(p1, p2, strong);
  const second = secondBefore - p2.hp;
  if (second >= first) throw new Error(`combo scaling missing (${first} then ${second})`);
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

run('kart: start boost and rival item use', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: { lastFighter: 'ryu' } } };
  const game = new KartGame(app, { track: 'sunset', laps: 2, difficulty: 2, onEnd: noop });
  game.mount(fakeEngine());
  input.press('up');
  tick(game, input, 60 * 4);
  if (game.phase !== 'race') throw new Error(`phase stuck at ${game.phase}`);
  if (!(game.player.boost > 0)) throw new Error('holding throttle at GO did not grant a start boost');

  const rival = game.rivals[0];
  const box = game.boxes[0];
  box.active = true;
  box.mesh.visible = true;
  box.respawn = 0;
  rival.item = 'none';
  rival.itemT = 0;
  // `u` is derived from `dist`, so reposition via the authoritative value.
  rival.dist = box.u * game.track.length;
  rival.u = box.u;
  rival.prevU = box.u;
  rival.lateral = box.lateral;
  tick(game, input, 3);
  if (rival.item === 'none') throw new Error('rival did not collect an item box');
  rival.itemT = 0;
  tick(game, input, 2);
  if (rival.item !== 'none') throw new Error('rival never used the item it picked up');
  if (!Number.isFinite(game.playerPosition)) throw new Error('positions broke');
  game.unmount();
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

run('brawler: dodge grants invulnerability on cooldown', () => {
  const input = fakeInput();
  const app = { input, audio, save: { data: { lastFighter: 'ryu' } } };
  const game = new BrawlerGame(app, { fighter: 'ryu', difficulty: 1, onEnd: noop });
  game.mount(fakeEngine());
  game.enemies.length = 0;
  game.spawnQueue.length = 0;
  tick(game, input, 90);                 // clear the intro
  if (game.phase !== 'fight') throw new Error(`phase stuck at ${game.phase}`);
  const hp = game.player.hp;
  input.press('drift');
  game.update(DT);
  input.endFrame();
  if (game.player.invuln <= 0) throw new Error('dodge did not grant i-frames');
  game._hurtPlayer(10);
  if (game.player.hp !== hp) throw new Error('took damage during dodge i-frames');
  if (game.player.dodgeCd <= 0) throw new Error('dodge cooldown not started');
  game.unmount();
});

// ---------------------------------------------------------- input edge clock
run('input: presses are one-shot per tick', () => {
  const input = new Input();
  const key = (code) => ({ code, preventDefault: noop, metaKey: false, ctrlKey: false, altKey: false });
  input._onKeyDown(key('KeyJ'));
  if (!input.wasPressed('punch')) throw new Error('keydown was not registered');
  if (!input.isDown('punch')) throw new Error('keydown did not latch the key');
  input._onKeyDown(key('KeyJ'));           // OS key repeat must be ignored
  input.endTick();
  if (input.wasPressed('punch')) throw new Error('press edge survived endTick');
  if (!input.isDown('punch')) throw new Error('endTick cleared a held key');
  input._onKeyDown(key('KeyJ'));           // fresh press after release
  input._onKeyUp(key('KeyJ'));
  input._onKeyDown(key('KeyJ'));
  if (!input.wasPressed('punch')) throw new Error('re-press was swallowed');
  input.endTick();
  if (input.x !== 0) throw new Error('axis should be neutral');
  input.destroy();
});

// --------------------------------------------------------- lifecycle + timers
run('game: timers pause, fire and die with the screen', () => {
  class Probe extends Game {
    build() { this.steps = 0; }
    step(dt) { this.steps += dt; }
  }
  const probe = new Probe({ input: fakeInput(), audio }, {});
  probe.mount(fakeEngine());
  let fired = 0;
  probe.after(0.5, () => { fired++; });
  tick(probe, null, 24);                 // 0.4s
  if (fired !== 0) throw new Error('timer fired early');
  probe.pause();
  tick(probe, null, 120);                // paused time must not count
  if (fired !== 0) throw new Error('timer advanced while paused');
  probe.resume();
  tick(probe, null, 12);                 // 0.2s more
  if (fired !== 1) throw new Error(`timer did not fire after resume (${fired})`);
  let late = 0;
  probe.after(0.5, () => { late++; });
  probe.unmount();
  if (!probe._disposed) throw new Error('unmount did not dispose the game');
  probe.update(DT);
  if (late !== 0) throw new Error('timer survived teardown');
});

run('dispose: frees owned GPU resources but keeps shared ones', () => {
  const scene = new THREE.Scene();
  const sharedMaterial = mat('#123456');
  let sharedDisposed = false;
  const original = sharedMaterial.dispose.bind(sharedMaterial);
  sharedMaterial.dispose = () => { sharedDisposed = true; original(); };
  const ownedGeo = new THREE.BoxGeometry(1, 1, 1);
  const ownedMat = new THREE.MeshStandardMaterial();
  let ownedDisposed = false;
  ownedMat.dispose = () => { ownedDisposed = true; };
  scene.add(new THREE.Mesh(ownedGeo, ownedMat));
  scene.add(new THREE.Mesh(ownedGeo, sharedMaterial));
  disposeScene(scene);
  if (!ownedDisposed) throw new Error('owned material was not released');
  if (sharedDisposed) throw new Error('shared material was released');
  if (scene.children.length) throw new Error('disposeScene left children behind');
  sharedMaterial.dispose = original;
});

// ------------------------------------------------------------------ save file
run('save: corrupt, partial and legacy payloads degrade safely', () => {
  localStorage.setItem(save.key, '{not json');
  const fresh = save.load();
  if (fresh.coins !== 0 || fresh.lastFighter !== 'ryu') throw new Error('corrupt save did not fall back to defaults');

  localStorage.setItem(save.key, JSON.stringify({
    coins: 'lots',                 // wrong type -> default
    kart: { wins: 4 },             // partial object -> merge
    lastFighter: 'guile',
    mystery: true,                 // unknown key -> dropped
  }));
  const partial = save.load();
  if (partial.coins !== 0) throw new Error('bad coin type was accepted');
  if (partial.kart.wins !== 4) throw new Error('partial section was not preserved');
  if (partial.kart.races !== 0) throw new Error('missing defaults were not restored');
  if (partial.lastFighter !== 'guile') throw new Error('valid value was rejected');
  if ('mystery' in partial) throw new Error('unknown key leaked into the save');
  if (partial.version !== save.version) throw new Error('save version was not stamped');

  localStorage.setItem(save.key, JSON.stringify({ version: 1, coins: 12, story: { chapter: 3 } }));
  const legacy = save.load();
  if (legacy.coins !== 12) throw new Error('migrated save lost coins');
  if ('story' in legacy) throw new Error('legacy story section survived migration');
  if (!legacy.tournament || legacy.tournament.snapshot !== null) throw new Error('tournament section was not migrated');

  save.data.coins = 10;
  save.addCoins(-50);
  if (save.data.coins !== 0) throw new Error('coins went negative');
  save.addCoins(NaN);
  if (!Number.isFinite(save.data.coins)) throw new Error('NaN coins were persisted');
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
