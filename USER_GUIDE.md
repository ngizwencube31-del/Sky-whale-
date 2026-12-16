# SkyWhale Arcade — Comprehensive Player's Manual & Game Guide

**Edition:** Golden Era Arcade & Console Collector's Edition  
**Platform:** SkyWhale Arcade Live OS (Ventoy Bootable Edition)  
**Supported Hardware:** Universal x86_64 PC / Laptop (Optimized for Dell Latitude 5400 & Intel/AMD/Nvidia Graphics)  

---

## Table of Contents

1. [Quick Start & Ventoy USB Setup (16 GB Drive)](#chapter-1-quick-start--ventoy-usb-setup)
2. [Controller Setup & Input Mapping Guide](#chapter-2-controller-setup--input-mapping-guide)
   - [Data Frog S80 Wireless / Wired Gamepad](#21-data-frog-s80-controller-guide)
   - [Xbox Wireless / Wired Controllers (360, One, Series X/S)](#22-xbox-controllers)
   - [Sony PlayStation Controllers (DualShock 3/4, DualSense PS5)](#23-playstation-controllers)
   - [8BitDo & Generic USB Gamepads](#24-8bitdo--generic-usb-gamepads)
   - [Universal System Hotkeys Reference](#25-universal-hotkey-combos)
3. [System Navigation & Features](#chapter-3-system-navigation--features)
4. [Master Strategy & Move Guides for Legendary Games](#chapter-4-master-strategy--move-guides)
   - [The Street Fighter Series (SFII Turbo, Alpha 3, 3rd Strike)](#41-street-fighter-series-master-guide)
   - [The Mario Kart Series (SNES, N64, GBA)](#42-mario-kart-series-master-guide)
   - [Legendary Arcade Beat 'Em Ups & Run-and-Guns](#43-legendary-arcade-beat-em-ups--run-and-guns)
     - *Cadillacs & Dinosaurs, The Punisher, TMNT: Turtles in Time, Metal Slug Series, Sunset Riders*
   - [Arcade & 3D Fighting Legends](#44-fighting-game-legends)
     - *The King of Fighters '98/2002, Tekken 3, Mortal Kombat II/Trilogy, Marvel vs. Capcom*
   - [Console Masterpieces](#45-golden-era-console-classics)
     - *Streets of Rage 2, Sonic the Hedgehog 2, Super Mario World, Chrono Trigger, Castlevania: SOTN*
5. [ROMs, BIOS & Storage Management](#chapter-5-roms-bios--storage-management)
6. [Dell Latitude 5400 & Performance Optimization](#chapter-6-dell-latitude-5400--hardware-tuning)
7. [Troubleshooting & Diagnostics](#chapter-7-troubleshooting--diagnostics)

---

# Chapter 1: Quick Start & Ventoy USB Setup

SkyWhale Arcade runs directly from your USB drive into system RAM. It never installs onto your computer's internal hard drive and leaves zero trace when unplugged. All your game saves, high scores, ROMs, and controller settings persist inside an encrypted or standard ext4 container on the USB flash drive.

### Hardware Requirements
- **USB Flash Drive:** 16 GB or larger (USB 3.0 or USB 3.1 recommended for sub-30-second boot times).
- **Host PC:** Any 64-bit x86 computer (Intel Core i3/i5/i7, AMD Ryzen/Athlon, or Intel Celeron/Pentium with 4 GB+ RAM). 
- **Controller:** Data Frog S80, Xbox controller, PlayStation pad, or any standard USB/Bluetooth controller.

### Step-by-Step Installation

#### Step 1: Format your USB Drive with Ventoy
1. Download official Ventoy from [ventoy.net](https://www.ventoy.net/) (Windows / Linux).
2. Insert your 16 GB USB flash drive into your PC.
3. Launch `Ventoy2Disk.exe` (or run `sudo ./Ventoy2Disk.sh -i /dev/sdX` on Linux).
4. Select your USB drive and click **Install**. (*Warning: This formats the drive.*)

#### Step 2: Create the Persistence Image
To allow save games, high scores, and newly added ROMs to persist across sessions:
1. Use the provided SkyWhale helper script or Ventoy's `CreatePersistentImg` tool:
   ```bash
   # On Linux:
   sh scripts/create-persistence.sh
   # Or using Ventoy's tool to create a 12 GB persistence image:
   sudo ./CreatePersistentImg.sh -s 12288 -t ext4 -l persistence -f skywhale-persistence.dat
   ```
2. Copy `skywhale-persistence.dat` to the root of your Ventoy USB drive.

#### Step 3: Copy the ISO and Ventoy Configuration
1. Copy `skywhale-arcade-1.0.iso` to the root of your Ventoy USB drive.
2. Create a folder named `ventoy` on the USB drive.
3. Place `ventoy.json` inside `/ventoy/ventoy.json` with the following configuration:
   ```json
   {
       "persistence": [
           {
               "image": "/skywhale-arcade-1.0.iso",
               "backend": "/skywhale-persistence.dat",
               "autosel": 1
           }
       ]
   }
   ```

#### Step 4: Boot into SkyWhale Arcade
1. Insert the USB drive into your PC (e.g., Dell Latitude 5400).
2. Power on the PC and repeatedly tap **F12** (on Dell laptops) or **F11/F8/Delete** (on other brands) to open the Boot Menu.
3. Select **UEFI: [Your USB Flash Drive Name]**.
4. In the Ventoy menu, select `skywhale-arcade-1.0.iso`.
5. SkyWhale Arcade will load into RAM and present the EmulationStation console menu within 25 seconds.

---

# Chapter 2: Controller Setup & Input Mapping Guide

SkyWhale Arcade features automatic driver detection for hundreds of game controllers via Linux kernel input subsystems (`xpad`, `hid-nintendo`, `hid-sony`, `evdev`).

---

## 2.1 Data Frog S80 Controller Guide

The **Data Frog S80** is an ergonomic wireless/wired controller featuring dual analog sticks, 6-axis gyro, turbo functions, and two programmable rear macro paddles (**M1** and **M2**).

```
                      [L1 / L]                [R1 / R]
                      [L2 / ZL]              [R2 / ZR]
                     _________________________________
                    /       [T]            [-]   [+]  \
                   /   (D-PAD)    [HOME]       (X)     \
                  |      ▲                    (Y) (A)   |
                  |    ◄   ►     (L-STICK)     (B)      |
                  |      ▼             (R-STICK)        |
                   \           [M1]        [M2]        /
                    \_________(BACK)______(BACK)______/
```

### Connection Methods for PC / SkyWhale Arcade

#### Method 1: Wired USB-C Connection (Recommended & Lowest Latency)
1. Connect the supplied USB-C cable from the top of the S80 into any USB port on your PC.
2. LEDs **1 and 4** will illuminate solid red.
3. The controller is instantly recognized as an **X-Input (Xbox 360 standard)** device with zero configuration needed. Input latency is under 3ms.

#### Method 2: Bluetooth Wireless Mode (Android / Linux HID Mode)
1. Turn on Bluetooth in SkyWhale Settings (`Main Menu -> Controller Settings -> Pair Bluetooth Device`).
2. On the Data Frog S80, press and hold **`A` + `HOME`** simultaneously until **LED1 and LED2** rapidly flash.
3. Select `Gamepad` from the Bluetooth pairing list.
4. Once paired, LED1 and LED2 will remain lit.

#### Method 3: Bluetooth Wireless Mode (iOS / Xbox Wireless Protocol)
1. On the controller, press and hold **`B` + `HOME`** simultaneously until **LED2 and LED3** flash.
2. The controller broadcasts as `Xbox Wireless Controller`. Select it in the Bluetooth menu.

#### Method 4: Bluetooth Switch Pro Mode
1. Press and hold the round **SYNC button** on the back of the controller for 2 seconds.
2. The running LEDs will sweep back and forth. Pair it as `Pro Controller`.

### Programming the M1 and M2 Rear Paddles
The rear paddles on the Data Frog S80 can replicate any face button or execute recorded sequences:
1. **Assign Single Button:** Press and hold **`+`** (or **`-`**) + **`M1`** (or **`M2`**) for 2 seconds until the controller vibrates.
2. Press the button you wish to map (e.g., `R2` for arcade punch, or `L1+R1` for Street Fighter EX moves).
3. Press **`M1`** again. The controller vibrates to confirm.

### Turbo Function Setup
1. Press and hold the **`T`** button, then press any action button (`A`, `B`, `X`, `Y`, `L`, `R`) to activate manual Turbo.
2. Pressing `T` + that button a second time activates Auto-Turbo (continuous rapid fire).
3. Pressing `T` + that button a third time disables Turbo.
4. **Adjust Turbo Speed:** Hold **`T`** and push the **Right Analog Stick UP** (faster: 20 shots/sec) or **DOWN** (slower: 5 shots/sec).

---

## 2.2 Xbox Controllers
- **Xbox 360 Wired / Wireless Dongle:** Plug and play via kernel `xpad`.
- **Xbox One / Xbox Series X/S (USB-C & Bluetooth):** Plug and play. For Bluetooth, press the top sync button until the Xbox logo flashes rapidly, then pair via system menu.

---

## 2.3 PlayStation Controllers
- **DualShock 4 / DualSense PS5 (USB & Bluetooth):** Native kernel driver `hid-sony` / `hid-playstation` provides automatic button mapping, touchpad navigation, and LED color indication (P1 Blue, P2 Red).
- **Bluetooth Pairing:** Hold **`Share` + `PS Button`** for 3 seconds until the light bar double-pulses in white.

---

## 2.4 8BitDo & Generic USB Gamepads
- **8BitDo (SN30 Pro, Pro 2, Ultimate):** Set mode switch on rear to **`X` (X-Input)** or **`D` (DirectInput)** before connecting.
- **Generic USB Arcade Sticks / DragonRise Encoders:** Automatically mapped to 6-button arcade layout.

---

## 2.5 Universal Hotkey Combos

All emulators in SkyWhale Arcade use standardized hotkey combinations held using the **`Select` / `Back`** button as the modifier:

| Button Combination | System Action |
| :--- | :--- |
| **`Select` + `Start` (Press Twice)** | **Quit Game & Return to Menu** |
| **`Select` + `X`** | **Open RetroArch In-Game Menu** (Save/Load, Shaders, Controls) |
| **`Select` + `R1` (Right Bumper)** | **Save State** (Instant Snapshot to active slot) |
| **`Select` + `L1` (Left Bumper)** | **Load State** (Instant Recall from active slot) |
| **`Select` + `D-Pad Right`** | **Select Next Save Slot** (Slot 0 -> 1 -> 2...) |
| **`Select` + `D-Pad Left`** | **Select Previous Save Slot** |
| **`Select` + `L2` (Left Trigger)** | **Rewind Game** (Hold to reverse time up to 15 seconds) |
| **`Select` + `R2` (Right Trigger)** | **Fast Forward** (Hold to speed up cutscenes / loading) |
| **`Select` + `B`** | **Reset / Restart Game** |
| **`Select` + `Y`** | **Pause / Frame Advance** |

---

# Chapter 3: System Navigation & Features

### EmulationStation-DE Controls (Menu)
- **D-Pad / Left Stick:** Navigate systems and game list.
- **A Button (East):** Select / Launch Game.
- **B Button (South):** Back / Cancel.
- **X Button (North):** View Game Details / Metadata.
- **Y Button (West):** Add/Remove Game from **Favorites**.
- **Start:** Open Main System Settings (Audio, Network, UI, Controllers).
- **Select:** Quick Jump by letter / Filter by Genre / View Manual.

### In-Game Visual Enhancements
- **CRT Scanlines:** By default, 8-bit and 16-bit arcade and console games render with lightweight, authentic scanlines (`zfast-crt`) simulating a high-end Sony Trinitron arcade monitor.
- **Toggle Shaders:** Press `Select + X` -> navigate to `Shaders` -> enable/disable or pick `crt-easymode` or `bilinear-smooth`.

---

# Chapter 4: Master Strategy & Move Guides

---

## 4.1 Street Fighter Series Master Guide

SkyWhale Arcade includes arcade-accurate mappings for the legendary Capcom 6-button fighting system.

### Standard 6-Button Arcade Layout
```
   [LP - Jab]     [MP - Strong]   [HP - Fierce]  -->  Top Row (Y, X, L1)
   [LK - Short]   [MK - Forward]  [HK - Roundhouse] -> Bottom Row (B, A, R1)
```

### Joystick Notation Guide
- **`QCF` (Quarter Circle Forward / Hadoken Motion):** `↓ ↘ →` + Punch
- **`QCB` (Quarter Circle Back / Tatsumaki Motion):** `↓ ↙ ←` + Kick
- **`DP` (Dragon Punch / Shoryuken Motion):** `→ ↓ ↘` + Punch
- **`Charge Back, Forward` (Sonic Boom Motion):** Hold `←` for 2 seconds, then tap `→` + Punch
- **`Charge Down, Up` (Flash Kick Motion):** Hold `↓` for 2 seconds, then tap `↑` + Kick
- **`360°` (Spinning Piledriver Motion):** Full rotation `→ ↘ ↓ ↙ ← ↖ ↑` + Punch

---

### Key Character Command Lists (SFII Turbo / Alpha 3 / 3rd Strike)

#### 1. Ryu & Ken (Shotokan Masters)
- **Hadoken (Fireball):** `↓ ↘ → + Punch` (Speed determined by button strength: LP slowest, HP fastest)
- **Shoryuken (Dragon Punch):** `→ ↓ ↘ + Punch` (Full invincibility on startup; perfect anti-air)
- **Tatsumaki Senpukyaku (Hurricane Kick):** `↓ ↙ ← + Kick` (Can also be performed in mid-air in Turbo/Alpha)
- **Super Combo — Shinku Hadoken (Ryu):** `↓ ↘ → ↓ ↘ → + Punch`
- **Super Combo — Shoryureppa (Ken):** `↓ ↘ → ↓ ↘ + Punch`

#### 2. Chun-Li (First Lady of Fighting)
- **Hyakuretsukyaku (Lightning Legs):** Rapidly tap any Kick button (`B`, `A`, or `R1`)
- **Kikoken (Fireball):** `← ↙ ↓ ↘ → + Punch` (or Charge `←`, `→ + Punch` in SFII Turbo)
- **Spinning Bird Kick:** Charge `↓` for 2 seconds, then tap `↑ + Kick`
- **Tenshokyaku (Upward Kicks):** Charge `↓`, then `↑ + Kick` (Anti-air in Super SFII)
- **Super Combo — Senretsukyaku:** Charge `←`, then `→ ← → + Kick`

#### 3. Guile (US Major)
- **Sonic Boom:** Charge `←` for 2 seconds, then tap `→ + Punch` (Fastest recovery projectile in the game)
- **Flash Kick (Somersault Kick):** Charge `↓` for 2 seconds, then tap `↑ + Kick` (Premier anti-air)
- **Super Combo — Somersault Strike:** Charge `↙`, then `↘ ↙ ↗ + Kick`

#### 4. Zangief (The Red Cyclone)
- **Spinning Piledriver (SPD):** `360° rotation + Punch` (Massive damage; tick-throw from light punch)
- **Double Lariat:** Press all three Punches simultaneously (`Y + X + L1`) (Upper-body projectile immunity)
- **Quick Double Lariat:** Press all three Kicks simultaneously (`B + A + R1`) (Lower-body dodge)
- **Banishing Flat (Green Glove):** `→ ↓ ↘ + Punch` (Negates projectiles and moves forward)
- **Super Combo — Final Atomic Buster:** `720° rotation (Two full circles) + Punch`

#### 5. Akuma / Gouki (Master of the Fist)
- **Gohadoken:** `↓ ↘ → + Punch`
- **Zanku Hadoken (Air Fireball):** In mid-air, `↓ ↘ → + Punch`
- **Goshoryuken:** `→ ↓ ↘ + Punch`
- **Tatsumaki Zankukyaku:** `↓ ↙ ← + Kick`
- **Ashura Senku (Teleport):** `→ ↓ ↘` or `← ↓ ↙` + all three Punches or Kicks
- **Raging Demon (Shun Goku Satsu):** `LP, LP, →, LK, HP` (Unblockable super command grab)

---

## 4.2 Mario Kart Series Master Guide

Master the racing lines, drift boosts, and weapon tactics across **Super Mario Kart (SNES)**, **Mario Kart 64 (N64)**, and **Mario Kart: Super Circuit (GBA)**.

### Controller Controls Reference

| Action | SNES (Super Mario Kart) | N64 (Mario Kart 64) | GBA (Super Circuit) |
| :--- | :--- | :--- | :--- |
| **Accelerate (Gas)** | **`B`** (or `A`) | **`A`** | **`A`** |
| **Brake / Reverse** | **`Y`** | **`B`** | **`B`** |
| **Hop / Power Slide (Drift)** | **`R1`** or **`L1`** | **`R1`** (Hold for Drift) | **`R1`** |
| **Use Item** | **`A`** (or `X`) | **`Z-Trigger` (`R2` / `L2`)** | **`L1`** |
| **Look Behind** | **`X`** | **`C-Down` (`R-Stick Down`)** | **`R1` (Tap)** |

---

### Pro Driving Techniques

#### 1. The Perfect Rocket Start (Turbo Boost at the Starting Line)
- **Super Mario Kart (SNES):** Hold Accelerate immediately after the first light flashes and before the second beep.
- **Mario Kart 64 (N64):** Wait for the second red traffic light to dim, then press and hold **`A`** exactly as the green light illuminates. Pressing too early causes your engine to spin out.
- **Mario Kart: Super Circuit (GBA):** Press and hold **`A`** precisely as the countdown number **"2"** begins to fade.

#### 2. Power Slide & Mini-Turbo (N64 & GBA)
1. Approach a corner at top speed.
2. Tap and hold **`R1`** while steering into the turn to enter a Power Slide.
3. While sliding, steer the analog stick sharply back and forth (Opposite direction -> Corner direction).
4. Watch the smoke trails behind your tires:
   - **White Smoke** -> **Yellow Sparks** (Counter-steer) -> **Orange/Red Flames**.
5. Release **`R1`** when the flames turn red to receive an instantaneous burst of speed (Mini-Turbo).

#### 3. Item Management Tactics
- **Trailing Items (Shielding):** Hold the Item button (`Z` on N64, `L1` on GBA) to hold Green Shells, Red Shells, or Bananas behind your kart. This automatically destroys incoming Red Shells aimed at your back.
- **Red Shell Precision:** Do not fire Red Shells on steep elevation changes or right before 90-degree walled corners; fire on straightaways for guaranteed hits.
- **Dodging the Blue Spiny Shell (N64):** If you possess a Mushroom or Golden Mushroom, wait until the Blue Shell hovers directly over your head and begins its downward dive, then immediately activate the Mushroom boost to escape the explosion radius.

---

## 4.3 Legendary Arcade Beat 'Em Ups & Run-and-Guns

### 1. Cadillacs & Dinosaurs (Capcom CPS1, 1993)
- **Controls:** `Y` = Attack, `B` = Jump, `Y + B` = Emergency Special Attack (Consumes small health).
- **Dash Attack:** Tap `→ →` (or `← ←`) to sprint, then press `Attack`.
- **Flying Kick / Dropkick:** Press `Jump`, then immediately press `Attack`.
- **Jack's Slide Attack:** Sprint `→ →`, then press `Jump + Attack`.
- **Mustapha Cairo (Top Tier):** Mustapha's Flying Kick (`→ → + Attack`) possesses enormous priority and knocks down crowds safely.
- **Firearm Weapon Tip:** Pick up the Uzi, Shotgun, and M16. When ammunition reaches 1 bullet, throw the gun with `Attack` for heavy impact damage.

### 2. Teenage Mutant Ninja Turtles: Turtles in Time (Konami, 1991)
- **Controls:** `Y` = Attack, `B` = Jump.
- **Shoulder Tackle / Dash:** Tap `→ →` to run, then press `Attack`.
- **Screen Toss (Throwing Foot Soldiers into the Screen):** Strike a Foot Soldier until stunned, walk directly into them, and press `↓ + Attack` to hurl them into the camera for instant elimination.
- **Slide Attack:** Tap `→ →` to run, then press `Jump`.

### 3. Metal Slug Series (Metal Slug 1, 2, X, 3 — SNK Neo Geo)
- **Controls:** `Y` = Shoot Primary Weapon, `B` = Jump, `X` = Throw Grenade.
- **SV-001 Metal Slug Tank Controls:**
  - `Y` = Vulcan Cannon (360-degree aiming).
  - `X` = Cannon Shell.
  - `Jump + ↓ + Jump` = Exit / Enter Tank (Grants invulnerability frames while dismounting).
  - `Jump + Attack + Grenade` = Metal Slug Attack (Self-destruct suicide ram for massive boss damage).
- **Heavy Machine Gun Spread:** Hold `Y` and sweep the D-Pad up and down to spray bullets across the full screen.

### 4. Sunset Riders (Konami, 1991)
- **Controls:** `Y` = Fire Gun, `B` = Jump.
- **Slide Dodge:** Hold `↙` or `↘` + press `Jump` to execute a fast invulnerable slide under enemy bullets.
- **Climbing Levels:** Hold `↑ + Jump` to leap to upper balconies; hold `↓ + Jump` to drop down.

---

## 4.4 Fighting Game Legends

### 1. The King of Fighters '98 / 2002 (SNK Neo Geo)
- **4-Button Neo Geo Layout:**
  - `Y` = Light Punch (A)
  - `B` = Light Kick (B)
  - `X` = Heavy Punch (C)
  - `A` = Heavy Kick (D)
- **Universal Movements:**
  - **Emergency Evade (Roll):** `LP + LK` (`Y + B`) (Invincible roll forward; hold `←` to roll back).
  - **Blow Back Attack:** `HP + HK` (`X + A`) (Armored counter-strike).
  - **MAX Mode Activation (2002):** `LK + HP` (`B + X`) (Enables super cancels and EX specials).
  - **Short Hop:** Lightly tap `↖`, `↑`, or `↗` (Crucial for aggressive offensive pressure).

### 2. Tekken 3 (Sony PlayStation, 1997)
- **4-Limb Button Layout:**
  - `Y` = Left Punch (1) | `X` = Right Punch (2)
  - `B` = Left Kick (3)  | `A` = Right Kick (4)
- **Sidestep (3D Evasion):** Double tap `↑` or `↓` to sidestep linear attacks.
- **Jin Kazama Key Combos:**
  - **Electric Wind God Fist (EWGF):** `→ * ↓ ↘ + 2` (Just-frame launcher; devastating speed).
  - **Hell Sweep:** `→ * ↓ ↘ + 4, 4` (High-low mixup).
  - **Demon's Paw:** `→ → + 2` (Long-range power knockdown).
- **Eddy Gordo Capoeira Basics:**
  - Relaxed Stance: `3 + 4` (`B + A`).
  - Handstand Stance: `1 + 2` (`Y + X`).

### 3. Marvel vs. Capcom: Clash of Super Heroes (Capcom CPS2, 1998)
- **Tagging Partners:** Press `HP + HK` (`L1 + R1`) simultaneously to switch active fighters.
- **Call Special Partner (Assist):** Press `MP + MK` (`X + A`).
- **Duo Team Attack (Cross Fever):** `↓ ↙ ← + HP + HK` (Both characters enter the screen with unlimited super meter for 10 seconds).
- **Variable Combination (Dual Super):** `↓ ↘ → + HP + HK` (Both characters fire their ultimate supers simultaneously).

### 4. Mortal Kombat II & Ultimate Mortal Kombat 3 (Midway Arcade)
- **Standard Controls:** `Y` = High Punch, `B` = Low Punch, `X` = High Kick, `A` = Low Kick, `L1` = Block, `R1` = Run (UMK3).
- **Sub-Zero Freeze:** `↓ ↘ → + Low Punch` (Ice blast freezes opponent in place).
- **Scorpion Spear:** `← ← + Low Punch` ("Get over here!").
- **Scorpion Teleport:** `↓ ↙ ← + High Punch`.
- **Sub-Zero Spine Rip Fatality (MKII):** Sweep distance: `↓ ↓ ↓ → + High Punch`.
- **Scorpion Toasty Fatality (MKII):** Half screen: Hold `Block`, press `↑ ↑`, release `Block` + `High Punch`.

---

## 4.5 Golden Era Console Classics

### 1. Streets of Rage 2 (Sega Genesis / Mega Drive)
- **Controls:** `B` = Attack, `A` = Special Attack, `C` (`R1`) = Jump.
- **Axel Stone's Grand Upper:** Tap `→ → + Attack` (Multi-hit forward flaming uppercut; invincible startup).
- **Dragon Wing (Defensive Special):** Tap `Special` while neutral (Clears surrounding enemies at small health cost).
- **Dragon Smash (Offensive Special):** Tap `→ + Special` (Pummels single target in front).

### 2. Sonic the Hedgehog 2 (Sega Genesis)
- **Spin Dash:** Crouch down (`↓`), then rapidly tap `Jump` button 3 times to rev up, then release `↓` to blast forward at maximum speed.
- **Tails Flight (2-Player Mode):** Player 2 can hold `↑ + Jump` to fly and carry Sonic to hidden high-altitude paths.

### 3. Castlevania: Symphony of the Night (PlayStation 1)
- **Alucard Special Spells:**
  - **Hellfire:** `↑ ↓ ↘ → + Attack` (Teleports and fires dark magic orbs).
  - **Soul Steal:** `← → ↘ ↓ ↙ ← → + Attack` (Damages all on-screen enemies and restores Alucard's HP).
  - **Dark Metamorphosis:** `← ↖ ↑ ↗ → + Attack` (Heals Alucard when bathed in enemy blood).
  - **Shield Rod Combos:** Hold `Shield` + press `Attack` while equipping the Shield Rod + Alucard Shield for invincibility and 999 damage per frame.

---

# Chapter 5: ROMs, BIOS & Storage Management

When booted with persistence, your USB drive contains a dedicated `/userdata/` directory structure where you can drop your own legally obtained ROMs and BIOS dumps:

### Recommended Arcade ROM Sets
- **Capcom CPS1 / CPS2 / CPS3 & Neo Geo:** FinalBurn Neo (`fbneo`) ROM set v1.0.0.3+.
- **Classic 80s/90s MAME:** MAME 2003-Plus (0.78 Reference Set) or current MAME.

### Required BIOS Files Checklist (Place in `/userdata/bios/`)
| System | Required BIOS Filename | MD5 / Checksum Notes |
| :--- | :--- | :--- |
| **Neo Geo Arcade** | `neogeo.zip` | Required in `/userdata/roms/neogeo/` or `/userdata/bios/` |
| **Sony PlayStation** | `scph1001.bin` / `scph5501.bin` | Required for 100% PS1 compatibility and sound |
| **Sega Dreamcast** | `dc_boot.bin` & `dc_flash.bin` | Place in `/userdata/bios/dc/` |
| **Game Boy Advance** | `gba_bios.bin` | Optional (enhances boot animation and timing) |

---

# Chapter 6: Dell Latitude 5400 & Hardware Tuning

The **Dell Latitude 5400** (featuring 8th Generation Intel Core i5/i7, Intel UHD Graphics 620, and 16 GB RAM) is an outstanding machine for retro gaming. SkyWhale Arcade is pre-configured with dedicated optimizations for this hardware:

1. **Resolution & Refresh Rate:** Automatically sets to native **1920x1080 @ 60.00 Hz** via Intel DRM/KMS.
2. **GPU Video Driver:** Uses `mesa-vulkan-drivers` and Intel Iris/Gen9 OpenGL 4.6 drivers with Fast Clear and Framebuffer Compression (`i915.enable_fbc=1`) enabled for cool and silent fan operation.
3. **Low-Power Audio:** ALSA and PipeWire power savings disabled during gameplay to eliminate popping/crackling when unmuting.
4. **Thermal Throttling Prevention:** Since the entire OS resides in RAM, disk I/O temperature spikes are completely eliminated.

---

# Chapter 7: Troubleshooting & Diagnostics

### Problem 1: Controller is plugged in but not responding in game
- **Fix:** Ensure you plugged the controller in **before** launching the game. If using the Data Frog S80, check that LEDs 1 and 4 are lit (Wired Mode).
- **In-Game Hotplug:** Press `Select + X` -> `Controls` -> `Port 1 Controls` -> set `Device Index` to your controller.

### Problem 2: Screen tearing or stuttering on external HDMI TV
- **Fix:** Connect your laptop to the HDMI TV, open EmulationStation `Main Menu -> System Settings -> Display Output`, and verify refresh rate is locked to **60 Hz** (or enable `Adaptive VSync` in RetroArch settings).

### Problem 3: Arcade games (MAME / FBNeo) show a black screen and return to menu
- **Fix:** Most arcade games require parent ROMs and BIOS. Ensure `neogeo.zip` is placed in `/userdata/roms/arcade/` or `/userdata/bios/`, and verify your ROM version matches FBNeo or MAME 2003-Plus.

### Problem 4: How do I safely shut down without corrupting saves?
- **Fix:** In the EmulationStation main menu, press **`Start`** -> select **`Quit`** -> **`Shutdown System`**. The system will flush all pending battery SRAM and state saves to the USB persistence container before powering off.
