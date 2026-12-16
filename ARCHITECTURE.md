# Architecture

RED HORIZON is a canvas game with a hard split between **simulation** and
**presentation**. Nothing in `src/fight/sim.js` knows that a canvas exists, and
nothing in the renderer decides game state.

```
input.js ──► sim.js (60 Hz, pure) ──► events ──► screen.js ──► art / stage / hud
                    ▲                                  │
                 ai.js ────────────────────────────────┘
```

## The simulation (`src/fight/sim.js`)

- `Match.step(inputA, inputB)` advances exactly one frame at 60 Hz. Inputs are
  `{dir, mask, press}` in numpad notation with the six buttons as a bitmask.
- Deterministic: all randomness comes from a seeded `mulberry32`, so a match is
  reproducible from its input stream. That is what makes the regression tests
  meaningful and leaves the door open for rollback netcode.
- State lives on two `Fighter` objects (`state`, `stateT`, `move`, `af`, `vx`,
  `vy`, `juggle`, `stun`, `guard`, `meter`). The renderer reads those fields and
  never writes them.
- Frame data comes from `data.js`: `startup / active / recovery`, damage,
  hitstun, blockstun, stun, hitstop, and a hitbox box in world units relative to
  a right-facing fighter. `worldBox()` mirrors it for the other side, so a hitbox
  can never be authored backwards.
- Events (`hit`, `block`, `parry`, `fireball`, `ko`, `roundStart`, …) are queued
  and drained by the screen, which turns them into sound and sparks. The sim
  never touches audio or pixels.

### Feel rules that matter

| System | Rule |
| --- | --- |
| Input buffer | a button pressed during recovery is remembered for 6 frames |
| Blocking | hold away; lows need down-back; overheads need standing; air block beats anything but lows |
| Parry | tapping toward the attack inside 6 frames negates it and builds meter |
| Hitstop | freezes both bodies but keeps buffering, so links still feel responsive |
| Combo scaling | every extra hit takes 9% damage, floored at 35% |
| Juggle | airborne hits decay; the sixth forces a knockdown |
| Walls | knockback above 520 u/s bounces the body off the corner |
| Dizzy | stun accumulates, decays, and at 34 points forces a mashable dizzy |

## The AI (`src/fight/ai.js`)

The CPU produces the same `{dir, mask, press}` packets a keyboard does — it can
only do what a player can do. Difficulty changes reaction frames and tendencies
(guard rate, aggression, anti-air rate), never the rules. Motion specials are
emitted as real multi-frame direction sequences, so the CPU is bound by the same
input parser as the player.

## Rendering (`src/fight/art.js`, `stage.js`, `hud.js`)

- Fighters are **2D skeletal figures**, not sprites: a pose function converts
  simulation state into joint angles, then limbs are drawn as tapered
  ink-outlined volumes with cel gradients, halftone shadow and motion arcs.
  Every frame is generated, so there is no sprite sheet and no frame stepping.
- Backdrops are painted procedurally (sky gradient, halftone sun, silhouette
  skyline, crowd, perspective ground) with parallax tied to the camera. If a
  painted panel is supplied at `stage.image`, it replaces the far layer.
- The screen owns a fixed-step accumulator: simulation always advances in 1/60 s
  steps while rendering happens once per `requestAnimationFrame`.
- HUD is canvas-drawn: health bars with a damage ghost, round pips, the timer
  and a three-segment super meter.

## Input (`src/core/input.js`)

Two players on one keyboard plus gamepads, normalised into button bitmasks.
`read(player)` returns one frame and clears that player's press queue, so a
button edge is consumed exactly once even when a frame runs several sim steps.

## Persistence (`src/core/save.js`)

`localStorage` is treated as untrusted input: every field is validated against a
defaults object that doubles as the schema, so a truncated or hand-edited save
degrades to defaults instead of breaking boot. The v3 schema migrates the old
3D build's record (`fighter.*`, `kart.*`) and deletes the retired modes.

## Tests

| Suite | What it protects |
| --- | --- |
| `tests/smoke.mjs` (288 checks) | Roster/frame-data invariants, hitbox geometry, blocking vs lows/overheads, throws, projectiles and clashes, supers, determinism, round flow, AI sanity |
| `tests/headless.mjs` (40 checks) | Mounts the real fight screen against a stub DOM/canvas and runs whole matches: render path, camera, event → audio, KO presentation, save migration and corrupt-save recovery |

`npm run check` = lint + typecheck + both suites + production build. CI runs the
same command on every push.

## Deliberate limits

- No netcode. The simulation is deterministic and input-driven, which is the
  prerequisite, but rollback needs a second pass.
- No bitmap art. Everything is drawn from code, which keeps the download at
  ~26 kB gzipped and makes restyling a code change rather than an asset pipeline.
- Single-lane 2D physics: no 3D depth, no ragdolls. That is the correct
  trade-off for an arcade fighter.
