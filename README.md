# RED HORIZON — The Grand Tournament

A 2D manga-style arcade fighting game. Six buttons, motion inputs, parries,
throws, supers and juggle physics — rendered as ink-and-halftone characters
drawn entirely in code, with no sprite sheets and no runtime dependencies.

Unofficial fan project. Street Fighter and its characters are © Capcom; this is
a non-commercial tribute, not an official product.

## Play

```bash
npm install
npm run dev      # http://localhost:5173
```

Or build the static bundle (`npm run build`) and open `dist/index.html` — it is a
pure client-side canvas app, so it runs from a file server (or a USB stick) with
no backend.

## Modes

- **ARCADE** — six fights up the ladder, ending with M. Bison at Shadaloo Castle.
- **VERSUS** — two players, one keyboard.

## Controls

| | Player 1 | Player 2 |
| --- | --- | --- |
| Move / jump / crouch | `W A S D` | arrow keys |
| Punches (light/medium/heavy) | `J` `K` `L` | numpad `1` `2` `3` |
| Kicks (light/medium/heavy) | `U` `I` `O` | numpad `4` `5` `6` |
| Pause | `Esc` | `Esc` |

Gamepads work too: X/Y/RB = punches, A/B/RT = kicks.

**Specials** (facing right; mirror when facing left):

| Input | Move |
| --- | --- |
| `↓ ↘ →` + punch | projectile |
| `→ ↓ ↘` + punch | dragon punch (invincible start-up) |
| `↓ ↙ ←` + kick | rush special |
| `↓ ↘ → ↓ ↘ →` + punch | SUPER (costs one bar) |

**Defence:** hold back to block, down-back to crouch-block lows, tap forward just
before a hit to **parry**. `LP+LK` point blank throws; press throw while grabbed
to tech.

## Mechanics (the union of every era, on purpose)

- Six attacking buttons with per-stance frame data (18 normals per fighter).
- Hitstun/blockstun, guard meter and guard break, dizzy with mash-out.
- Combo scaling, juggle decay with a five-hit cap, wall bounce, ground bounce.
- Air blocking and chain combos (Alpha), parries (Third Strike), EX specials
  and super meter (Super Turbo through SF4), throws with a tech window.
- Deterministic 60 Hz simulation: the same inputs always produce the same match.

## The cast

Ryu · Ken · Chun-Li · Guile · Zangief · Sagat · M. Bison · Akuma — each with its
own walk speed, jump arc, health, damage multiplier and four named specials.

## Development

```bash
npm run lint        # eslint
npm run typecheck   # tsc over the pure logic (data, sim, AI, save)
npm test            # 288 data/sim checks + 40 headless render checks
npm run check       # all of the above + production build
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the module map and the reasoning
behind the simulation/rendering split.

## Repository layout

```
src/
  main.js          boot + fatal-error banner
  app.js           menus, arcade ladder, results, save wiring
  styles.css       the whole UI
  core/
    input.js       keyboard + gamepad → six-button frames
    audio.js       Web Audio synth (every sound is generated)
    save.js        validated, versioned localStorage
  fight/
    data.js        roster, stages, frame data, moveset builder
    sim.js         deterministic fighting simulation (no rendering)
    ai.js          CPU opponent that emits human-shaped inputs
    art.js         manga ink character renderer
    stage.js       parallax backdrops
    hud.js         health bars, timer, super meter
    screen.js      fixed-step loop, camera, effects, event → audio
tests/             smoke (logic) + headless (render pipeline)
```
