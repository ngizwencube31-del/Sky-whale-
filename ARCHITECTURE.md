# Architecture

SkyWhale Arcade is a client-only Three.js app. There is no server, no asset
pipeline and no framework: `index.html` boots `src/main.js`, which builds an
`App` that owns an `Engine`, an `Input`, an `AudioEngine` and a `Save` object.

```
main.js  →  App (router + persistence)
             ├── Engine      renderer, camera, fixed-step loop, screen stack
             ├── Input       keyboard + gamepad → named actions, per-tick edges
             ├── AudioEngine procedural music and SFX (Web Audio)
             └── screens     TitleScene | HubScene | FighterGame | KartGame | BrawlerGame
```

## The loop

`Engine._loop` accumulates real time and runs **fixed 60 Hz simulation steps**,
then renders once. A variable refresh rate therefore cannot change frame data,
kart physics or AI reaction times.

Each step is:

```js
input.pollGamepad();
screen.update(1 / 60);
input.endTick();          // clears the "pressed" edge for the next step
```

`input.endTick()` is the important line: `wasPressed()` is true for exactly one
simulation tick. Forgetting it makes every press latch forever, which is why it
lives in the engine and not in each game.

## Screen lifecycle

Screens are created and destroyed constantly (every match, race and menu), so
they share one contract, implemented by `src/core/game.js`:

```text
mount(engine) → build() → update(dt)* → [pause/resume]* → unmount() → teardown()
```

* `build()` constructs the scene, entities and HUD.
* `step(dt)` is the simulation. It never runs while paused or disposed.
* `teardown()` releases mode-specific objects; the base class then clears the
  HUD, stops music and frees GPU resources.
* `pause()`/`resume()` are handled by the base class, which stops and restarts
  the mode's music track (`this.musicTrack`).

### Game-flow timing

All "wait 1.6 s then show results" delays use `this.after(seconds, fn)` — a
**simulation timer**, not `setTimeout`. Consequences:

* pausing pauses the countdown, so results never pop over the pause sheet;
* quitting to the hub cancels every pending transition;
* headless tests can drive a full match by stepping `update(1/60)`.

`setTimeout` in game code is a bug. The only remaining uses are UI CSS timers
(`ui.js`) and audio note scheduling.

## Ownership and GPU resources

Three.js never frees a geometry or material automatically, and this project
builds a new scene per match. `src/core/dispose.js` walks the scene on unmount
and disposes geometries, materials and textures.

Two caches are intentionally shared across screens and must survive teardown:

* `engine.js` → `shared.mats` (via `mat()` / `glowMat()`)
* `render/character.js` → `geomCache` (capsules and boxes reused by every rig)

Both expose identity checks (`isSharedMaterial`, `isSharedGeometry`) that the
disposer uses to skip them. Adding a new cache means adding a matching check.

## Data-driven fighters

`src/data/fighters.js` is the single source of truth: stats, modifiers, costume
flags, per-character move renames and the shared frame data (`BASE_MOVES`).
`fighter.js` has no character-specific branches; it reads move `startup`,
`active`, `recovery`, `hitstun`, `blockstun`, `level`, `reach`, `knockdown`,
`projectile` and `superMove` fields.

Adding a fighter is a data change plus an ending card in `systems/arcade.js`.

## Persistence

`src/core/save.js` treats localStorage as untrusted: `load()` parses, migrates
older versions, then re-sanitises every field against `DEFAULTS`, which doubles
as the schema. Unknown keys are dropped, wrong types fall back to defaults, and
a corrupt payload degrades to a fresh save instead of throwing on boot.

## Rendering pipeline

The high quality preset renders through `EffectComposer` (render → UnrealBloom →
OutputPass) so emissive trim, projectiles and neon stages bloom. The composer
renders into a 4×MSAA half-float target — the context `antialias` flag only
covers the default framebuffer, so edge quality would otherwise collapse the
moment bloom is enabled. The low preset skips the composer entirely and disables
shadows; the passes follow whichever scene the active screen owns.

Image-based lighting is generated once at boot from `RoomEnvironment` through
`PMREMGenerator` and assigned to `scene.environment` (plus a quality-scaled
`environmentIntensity`), so PBR materials pick up soft studio reflections
instead of reading as directionally-lit plastic. Character rigs are smooth-shaded
`MeshStandardMaterial` with per-surface roughness/metalness, higher-segment
primitives, sculpted faces/hands, and a floor-locked contact blob that keeps
fighters planted when the shadow map is too soft to read. Ground textures take
the adapter's maximum anisotropy (clamped to 8).

### Art assets (`public/assets`, CC0)

`src/render/assets.js` is the only module that talks to the network, and it
follows one rule: **nothing blocks a frame.**

- **Lighting.** A scene opts into a mood with `scene.userData.env`
  (`'studio'` default, `'neon'` for the lobby). `Engine.setEnvironment()` loads
  the matching 1k RADIANCE HDR, filters it through `PMREMGenerator` once per
  preset, and swaps `scene.environment`. Until it arrives — or if the file is
  missing, offline, or the GPU rejects it — the procedural `RoomEnvironment`
  stays in place, so the first frame is always lit.
- **Materials.** `surface(material, kind)` registers a material for a PBR map
  set (`fabric`, `leather`, `metal`, `concrete`) and patches it in when the
  textures land. Fighter albedo stays data-driven per character; the maps supply
  weave, grain and brushed-metal response. Tiles are shared per
  `(kind, repeat)` so ten rigs still cost one upload per map.
- **Headless.** Every entry point no-ops without a `document`, which is what lets
  the Node test harness build rigs and stages with no DOM and no GPU.

All third-party art is CC0 (Poly Haven) and byte-verified against the mirror
manifest — see `public/assets/CREDITS.md`.

## Types

`npm run typecheck` runs `tsc` over the pure domain logic (save schema, ladder,
bracket, roster frame data) using JSDoc typedefs. It is deliberately scoped: the
goal is catching data and schema mistakes, not annotating three.js call sites.

## Tests

Two suites run headless in Node — no browser or GPU required:

| Suite | What it protects |
| --- | --- |
| `tests/smoke.mjs` | Roster/frame-data invariants, ladder + bracket simulation, rig/pose maths, FX pooling, balance spread |
| `tests/headless.mjs` | Mounts the real games, title and hub against a stubbed DOM and steps them: input edges, simulation timers, save migration, resource disposal, hits, laps, waves and KOs |

`npm run check` = lint + typecheck + both suites + production build. GitHub Actions runs the
same command on every push.

## Deliberate limits

* No physics engine: fighters and brawlers use axis-aligned distance checks in a
  lane, karts follow a spline. That is the correct trade-off for arcade feel.
* No asset files: every texture is a canvas, every sound an oscillator, every
  model primitives. The build stays self-contained and offline-capable.
* Menus are DOM, the game is WebGL. That keeps text crisp and accessible
  (real `<button>`s, focus rings, keyboard navigation) without a UI framework.
