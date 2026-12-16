# SkyWhale Arcade — Project Plan

**Version:** 0.1 (draft for review)
**Date:** 2026-12-16
**Status:** Planning

---

## 1. Concept

SkyWhale Arcade is a bootable retro gaming console that lives entirely on a USB
flash drive. Like Tails for privacy, it boots into a self-contained Linux system,
runs entirely in RAM, and leaves the host PC untouched. Game saves, ROMs and
settings persist on the USB stick itself — not on the computer.

## 2. How it works (user experience)

1. Plug in the Ventoy USB stick and boot the PC from USB.
2. SkyWhale Arcade boots in ~20–30 seconds into a console-style menu
   (EmulationStation) — no desktop, no clutter.
3. Pick a game with the controller and play. Everything runs in RAM.
4. Power off. Saves are written back to the USB persistence partition
   automatically.
5. The host PC's hard drive is never touched.

## 3. Technical design

### 3.1 Base system

- Debian 12 "Bookworm" Live (amd64), built with `live-build`
- Runs from RAM (squashfs image), nothing installed to the host
- GRUB2 bootloader; hybrid ISO that boots directly from Ventoy

### 3.2 Frontend & emulation

- **EmulationStation-DE (ES-DE)** — console UI, metadata/art scraping,
  attract mode, per-game help screens
- **RetroArch + libretro cores:**

| System | Core |
|---|---|
| Arcade / Neo Geo | MAME 2010 / FBNeo |
| NES | Mesen / Nestopia |
| SNES | SNES9x / bsnes |
| Genesis / Mega Drive | Genesis Plus GX |
| PlayStation 1 | DuckStation / PCSX-ReARMed |
| Nintendo 64 | ParaLLEl N64 / Mupen64Plus |
| Game Boy / GBA | mGBA / Gambatte |
| Nintendo DS / PSP | MelonDS / PPSSPP (Phase 2) |

### 3.3 Persistence (the "Tails" part)

- Ventoy persistence image (ext4) on the USB stick, configured via `ventoy.json`
- Stores: ROMs, save games, RetroArch/ES-DE configs, controller profiles
- Phase 2 option: LUKS-encrypted persistence (password-protected saves)
- The live system is read-only except for the persistence mount, so the host
  disk is guaranteed untouched

### 3.4 Controller support

- Linux `evdev` + `xpad` drivers with auto-detection
- Pre-built profiles: 8BitDo (XInput + DInput modes), Xbox 360/One,
  PlayStation (DualShock/DualSense), Data Frog-style pads
- Bluetooth pairing via BlueZ, done in the first-run wizard
- On-screen remapping inside ES-DE for any other pad

### 3.5 Display & audio

- HDMI/DisplayPort up to 1080p, integer scaling, optional CRT shaders
- ALSA/PipeWire audio with per-system volume

## 4. Game library

### 4.1 Legal approach (important)

We cannot ship copyrighted ROMs (Nintendo, Capcom, Sega, Sony titles). Instead,
SkyWhale Arcade ships with:

- A curated set of **free/open-source games** that work out of the box, and
- A **"bring your own ROMs"** system: clearly labelled folders on the
  persistence partition where you drop ROMs you legally own (dumped from your
  own cartridges/discs). ES-DE then lists and scrapes them automatically.

### 4.2 Bundled free games (playable immediately)

| Game | Style |
|---|---|
| SuperTuxKart | Kart racing (Mario Kart-style) |
| OpenTyrian | Vertical shoot-'em-up |
| CaveStory | Platform adventure |
| SuperTux | Platformer |
| Chocolate Doom | FPS (shareware episode) |
| Open Surge | Sonic-style platformer |
| Xonotic | Arena FPS |

### 4.3 Supported legendary titles (you add your own dumps)

- **Arcade:** Street Fighter II, Super Street Fighter II Turbo, Street Fighter
  Alpha 3, Marvel vs. Capcom, The King of Fighters '98, Metal Slug,
  Cadillacs & Dinosaurs, TMNT
- **SNES:** Super Mario World, Super Mario Kart, Street Fighter II Turbo,
  Chrono Trigger, Donkey Kong Country, Mortal Kombat II
- **N64:** Mario Kart 64, Super Mario 64, GoldenEye 007, Ocarina of Time,
  Super Smash Bros.
- **Genesis:** Sonic the Hedgehog 2, Streets of Rage 2, Mortal Kombat,
  Gunstar Heroes
- **PS1:** Tekken 3, Resident Evil 2, Metal Gear Solid, Gran Turismo 2,
  Crash Bandicoot 3
- **GBA:** Pokémon FireRed, Advance Wars, Mario Kart: Super Circuit,
  Metroid Fusion
- **Neo Geo:** The King of Fighters '97, Samurai Shodown II, Fatal Fury Special

## 5. User guide

- **In-system manual:** ES-DE help screens + a control card for every game
- **GUIDE.pdf / GUIDE.html** on the USB: quick start, controller charts,
  per-game controls, troubleshooting (no sound, controller not detected,
  black screen, etc.)
- **First-run setup wizard:** language, display, controller pairing,
  ROM folder check

## 6. Build & release

- Repo holds: live-build config, package lists, ES-DE/RetroArch configs,
  controller profiles, guide source
- GitHub Actions CI builds the ISO on each release tag
- Release artifacts: `.iso` + SHA256 checksums, versioned
  (e.g. `skywhale-arcade-1.0.iso`)
- Target ISO size: under 2.5 GB

## 7. Ventoy setup (end user)

1. Format the USB with Ventoy (official tool).
2. Copy `skywhale-arcade.iso` onto the USB.
3. Create a persistence image (e.g. 16 GB ext4) and add the `ventoy.json` entry.
4. Boot, select SkyWhale Arcade — done. Saves persist automatically.

## 8. Roadmap

- **Phase 1 (MVP):** bootable ISO, ES-DE + RetroArch, 6 systems, free games,
  BYO-ROM folders, 8BitDo/Xbox/PS controller profiles, guide v1
- **Phase 2:** full system list, CRT shaders, netplay, Bluetooth wizard,
  encrypted persistence, attract mode
- **Phase 3:** polish — custom boot splash, arcade-cabinet mode, updates,
  more free games

## 9. Open questions

1. **Controller:** exact model? (8BitDo ___ / Data Frog ___ / other)
2. **Target PC:** what will you run it on? (old laptop / modern desktop) —
   affects N64/PS1 performance choices
3. **USB size:** 16 GB / 32 GB / 64 GB+ — affects recommended persistence size
4. **Display:** HDMI TV / monitor / old CRT?
