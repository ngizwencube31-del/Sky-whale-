# SkyWhale Arcade — 3D Tournament Edition 🕹️🐳

A browser arcade that boots straight into a **3D lobby** where you walk up to a cabinet
and play. Three games share the same cast, the same save file and the same tournament
ladder. Everything — models, stages, textures, music, sound — is generated from code at
runtime: there are no image, audio or model files in the repo.

Built with **Three.js** + **Vite**, no backend, no external assets, ~180 kB gzipped.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/ (works offline from a USB stick)
npm test         # logic + headless game-simulation tests
npm run lint     # ESLint
npm run typecheck  # tsc --checkJs over the domain logic (save, ladder, bracket)
npm run check    # lint + types + tests + production build (what CI runs)
```

Menus are keyboard-navigable (`↑`/`↓` or `W`/`S` to move, `Enter` to select) and the
graphics preset in Settings drops resolution and shadows for weaker machines.

---

## The games

| Mode | What it is |
| --- | --- |
| **Arcade Ladder** | Seven opponents, rising difficulty, boss at the end. The flagship solo mode. |
| **Grand Tournament** | An eight-entrant single-elimination bracket. Win three matches for the belt. |
| **Versus** | Pick both fighters, a stage and a CPU level. Two-out-of-three rounds, 60-second timer. |
| **Sky Kart** | Six-kart, three-lap race on three circuits with drift-boost, item boxes and shells. |
| **Street Brawl** | Eight-wave side-scrolling beat-'em-up with a boss, health drops and combo scoring. |

### Fighter engine

* Fixed 60 Hz simulation, decoupled from rendering — identical frame data on 60/120/144 Hz.
* Per-move startup / active / recovery frames, hitstun, blockstun, hitstop, pushback, KO.
* Hit levels (high / mid / low / overhead), sweep knockdowns, air normals, launched states.
* Quarter-circle, dragon-punch and charge-style motion detection from a directional buffer.
* Super meter, cinematic super freezes, projectile trades, wall/ring behaviour and a
  camera that pushes in on the action.
* Four CPU personalities (rushdown, zoner, grappler, counter) across four difficulty tiers.

### Kart engine

* Catmull-Rom circuits with kerbs, guard rails and scenery, built procedurally.
* Drift charge into mini / super / ultra turbo, mushroom boosts, shell and banana items.
* Five CPU rivals with rubber-banding, live position sorting, lap and best-lap timing.

### Brawler engine

* Lane-based 2.5D movement, jump, punch / kick / heavy / special combo chains.
* Four enemy archetypes with telegraphed attacks, a charging boss, health pickups and score.

---

## The cast

Street Fighter roster, framed around the **Shadaloo Grand Tournament** of the 1994
animated movie: **Ryu, Ken, Chun-Li, Guile, Zangief, Sagat, M. Bison, Akuma**.

Each fighter is a real jointed 3D rig (hips → spine → chest → arms/legs) assembled from
primitives, with per-character build, hair, costume, gloves, boots, cape and emblem, plus a
frame-data moveset, AI profile and arcade ending card. Four stages: **Suzaku Castle**,
**Thunderstorm Wasteland**, **Shadaloo Arena**, **Shadaloo Docks**.

> Unofficial fan project. Street Fighter and all characters are © Capcom. Original game
> code, art and audio in this repository are generated procedurally.

---

## Controls

| Action | Keyboard | Pad |
| --- | --- | --- |
| Move / lane | `WASD` / arrows | D-pad, left stick |
| Punch / kick / heavy | `J` `K` `L` | X / B / Y |
| Special / super | `I` | RB / RT |
| Confirm / interact / jump | `Space` / `Enter` | A |
| Drift (kart) | `Shift` | — |
| Pause | `Esc` | Start |
| Mute / fullscreen | `M` / `F` | — |

Gamepads are auto-detected (standard mapping). The hub is walkable: `WASD` to move,
`E` or `Space` at a cabinet to play, `Esc` to go back.

---

## Art assets

All external art is **CC0 (public domain)** and ships in `public/assets`:
Poly Haven HDRIs for photographic image-based lighting and real PBR map sets
(cotton weave, leather grain, brushed metal, worn concrete) that are layered over
the procedural — and still fully per-fighter — colour schemes. Assets stream in
after the first frame, and the game falls back to procedural lighting and shading
if they are unavailable, so nothing here is a hard dependency. Attribution and
provenance: [`public/assets/CREDITS.md`](public/assets/CREDITS.md).

## Repository layout

```text
index.html              app shell: canvas, HUD layer, menu layer, boot screen
src/main.js             entry point + crash banner
src/app.js              router: title, hub, selects, VS card, results, pause
src/core/               engine, input, game lifecycle, Web Audio synth, UI, save, disposal
src/render/             character rig, pose library, stages, particles/impact FX
src/data/fighters.js    roster, frame data, stages
src/games/              fighter.js, kart.js, brawler.js
src/systems/            tournament bracket, arcade ladder + endings
src/screens/            animated title scene, walkable 3D hub
tests/                  smoke tests (logic) and headless game simulation
ARCHITECTURE.md         loop, lifecycle, resource ownership, testing strategy
```

### Tests

`npm test` runs two suites:

* `tsc` (JSDoc types) validates the roster frame data, save schema and bracket logic.
* `tests/smoke.mjs` — roster/frame-data validation, ladder and bracket simulation
  (60 seeded tournaments), rig and pose sanity, FX pooling, balance spread.
* `tests/headless.mjs` — mounts all three games (plus the title and hub) against a stubbed
  DOM and steps their simulations for thousands of frames, asserting input edges, pause-safe
  timers, save migration, GPU disposal, and that hits, laps, waves and KOs actually happen.

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the loop, lifecycle contract and resource rules.

---

## Legacy: the bootable USB distro

The repository still contains the original **SkyWhale Arcade OS** project this app grew out
of — a Ventoy-bootable Debian live image that runs 100% in RAM, with RetroArch/EmulationStation
configs, gamepad udev rules, ISO build scripts and the player's manual.

```text
SPECIFICATION.md        full OS/architecture specification
USER_GUIDE.md           hardware and player's manual
docs/                   strategy guide
library/                game catalogue
configs/                ventoy, retroarch, es-de, udev
scripts/                build-iso.sh, create-persistence.sh, library tooling
games/                  original pygame prototypes of the three arcade games
web_arcade/             v1 browser prototype (single-file canvas engine)
```

See [`SPECIFICATION.md`](SPECIFICATION.md) and [`USER_GUIDE.md`](USER_GUIDE.md) for the
distro details. The v2 app above supersedes `web_arcade/`.
