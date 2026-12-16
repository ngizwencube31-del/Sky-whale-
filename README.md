# SkyWhale Arcade 🕹️🐳

> **A bootable, high-performance retro gaming OS that runs 100% in RAM from a USB flash drive.**  
> Built for Ventoy, optimized for the Dell Latitude 5400 and modern x86_64 PCs, and designed with zero host-disk footprint — like Tails, but for legendary arcade and console gaming.

---

## Highlights

- ⚡ **100% Volatile RAM Execution (`toram`):** Boots into system memory for instant loading, sub-frame input latency, and zero wear on internal drives.
- 💾 **Plug-and-Play USB Persistence:** Saves, high-score NVRAM, save states, and ROMs persist inside an ext4 container on your 16 GB+ USB drive (`skywhale-persistence.dat`).
- 🎮 **Universal 1-to-4 Player Subsystem:** Native auto-configuration for the **Data Frog S80**, Microsoft Xbox controllers (360/One/Series), Sony DualShock 4/DualSense, 8BitDo, and generic USB arcade pads.
- 🥊 **Complete Golden Era Library Support:** Full speed 60 FPS emulation for:
  - **Every Street Fighter release** (SF1 through 3rd Strike, Alpha 1-3, MvC, Capcom vs SNK 2)
  - **Mario Series** (Super Mario Kart, Mario Kart 64, GBA Super Circuit, SMW, Mario 64, Smash Bros)
  - **Tekken 3D Series** (Tekken 1, 2, 3, Tekken Advance)
  - **Arcade Co-Op Classics** (Cadillacs & Dinosaurs, Punisher, TMNT: Turtles in Time, Metal Slug 1-5, Sunset Riders)
  - **Epic Single-Player Adventures** (Chrono Trigger, Castlevania: SOTN, Final Fantasy VII, Resident Evil 2, Metal Gear Solid)
- 📖 **Comprehensive Player's Manual:** Built-in strategies, move lists, 10-hit combos, fatality inputs, and control cards for single-player and 2-to-4 player head-to-head matches.

---

## Repository Structure

```text
├── SPECIFICATION.md                 # Complete technical architecture & OS specification
├── USER_GUIDE.md                    # Master player's manual & hardware guide
├── docs/
│   └── MASTER_STRATEGY_GUIDE.md     # Deep-dive competitive move lists, combos & secret guides
├── library/
│   └── GAME_CATALOG.md              # Definitive Golden Era games compatibility manifest
├── configs/
│   ├── ventoy/
│   │   └── ventoy.json              # Ventoy persistence & auto-boot configuration
│   ├── retroarch/
│   │   ├── retroarch.cfg            # Sub-frame latency & multi-player 1P-4P configuration
│   │   └── autoconfig/              # Autoconfig profiles for Data Frog S80, Xbox, PS, 8BitDo
│   ├── es-de/
│   │   └── es_systems.xml           # EmulationStation-DE retro system definitions
│   └── udev/
│       └── 99-gamepads.rules        # Low-latency gamepad udev polling rules
└── scripts/
    ├── build-iso.sh                 # Debian Live-Build ISO generation script
    ├── create-persistence.sh        # 12 GB ext4 Ventoy persistence generator (16 GB USB)
    ├── install-free-games.sh        # Legal open-source ports & games installer
    ├── library-manager.py           # Automated gamelist.xml metadata & database generator
    └── verify-roms.sh               # ROM library & BIOS integrity diagnostic validator
```

---

## Quick Start (Deploying to a 16 GB Flash Drive)

1. **Install Ventoy** onto your 16 GB USB drive using [ventoy.net](https://www.ventoy.net/).
2. **Generate the persistence container:**
   ```bash
   sh scripts/create-persistence.sh
   ```
3. **Build or copy the ISO:**
   ```bash
   sudo sh scripts/build-iso.sh
   ```
4. Copy `skywhale-arcade-1.0.iso`, `skywhale-persistence.dat`, and `/configs/ventoy/ventoy.json` (inside `/ventoy/`) to the USB drive.
5. Plug into your PC (e.g. Dell Latitude 5400), tap **F12** at startup, select the USB drive, and enjoy!

---

## Universal Hotkeys (In-Game)

Hold **`Select`** on Player 1's controller:
- `Select + Start` (Twice) ➔ **Quit to Menu**
- `Select + X` ➔ **RetroArch Quick Menu**
- `Select + R1` / `L1` ➔ **Save / Load State**
- `Select + L2` ➔ **Rewind Gameplay**
- `Select + R2` ➔ **Fast Forward**

---

## Master Documentation Reference

- **[Master Strategy Guide & Move Lists (docs/MASTER_STRATEGY_GUIDE.md)](./docs/MASTER_STRATEGY_GUIDE.md):** Complete character moves for Ryu, Ken, Chun-Li, Akuma, Jin Kazama, King, Mario Kart track shortcuts, and Metal Slug secrets.
- **[Game Catalog Manifest (library/GAME_CATALOG.md)](./library/GAME_CATALOG.md):** Full list of supported 1-Player, 2-Player VS, and 4-Player co-op titles.
- **[Comprehensive Player's Manual (USER_GUIDE.md)](./USER_GUIDE.md):** Controller connection guide, Ventoy installation steps, and troubleshooting.
