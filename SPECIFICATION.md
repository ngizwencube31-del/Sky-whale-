# SkyWhale Arcade — Technical Architecture & System Specification

**Document Version:** 1.0.0  
**Target Hardware:** Dell Latitude 5400 (Intel Core 8th Gen, Intel UHD 620, 16 GB RAM) + Broad x86_64 PC Compatibility  
**Target Storage Medium:** 16 GB+ USB 3.0/3.1 Flash Drive (Ventoy Hybrid Multi-Boot Architecture)  
**Execution Environment:** 100% Volatile RAM Execution (`toram` squashfs root) with Direct-to-USB Ext4 Persistence Layer  

---

## 1. System Overview & Core Philosophy

SkyWhale Arcade is a standalone, appliance-like retro gaming operating system engineered to boot via Ventoy on standard x86_64 PC hardware. Modeled on the operational security and containment principles of Tails OS, SkyWhale Arcade:

1. **Never touches, mounts, or writes to host PC internal drives** (NVMe, SATA, eMMC) unless explicitly commanded by an administrator.
2. **Loads the entire base operating system and frontend environment into system RAM** (`toram` boot parameter), ensuring maximum I/O throughput, zero micro-stuttering during game execution, and negligible wear on the host flash drive.
3. **Persists game saves, high-score NVRAM, save states, ROMs, BIOS files, custom shader profiles, and controller mappings strictly inside a dedicated persistence container on the USB flash drive**.
4. **Delivers an instant, console-grade experience** from power-on to game selection without desktop clutter, window managers, or unnecessary background daemons.

---

## 2. Storage & Memory Architecture (16 GB Flash Allocation)

```
+-----------------------------------------------------------------------------------+
|                        16 GB USB FLASH DRIVE (VENTOY MBR/GPT)                     |
+------------------------------------+----------------------------------------------+
| Part 1: Ventoy ExFAT / NTFS (15.9 GB)| Part 2: Ventoy EFI Boot (32 MB)             |
|                                    | (VTOYEFI - Bootloaders & GRUB2)              |
|  +-------------------------------+ |                                              |
|  | /skywhale-arcade-1.0.iso      | |                                              |
|  | Size: ~2.2 GB (SquashFS OS)   | |                                              |
|  +-------------------------------+ |                                              |
|  | /ventoy/ventoy.json           | |                                              |
|  +-------------------------------+ |                                              |
|  | /skywhale-persistence.dat     | |                                              |
|  | Size: ~12.5 GB (Ext4 loopback)| |                                              |
|  |  ├── /roms/                   | |                                              |
|  |  ├── /bios/                   | |                                              |
|  |  ├── /saves/                  | |                                              |
|  |  ├── /states/                 | |                                              |
|  |  └── /configs/                | |                                              |
|  +-------------------------------+ |                                              |
+------------------------------------+----------------------------------------------+
```

### 2.1 RAM Allocation on Dell Latitude 5400 (16 GB Physical RAM)
- **Base OS + SquashFS in RAM:** ~2.4 GB
- **Dynamic File System Buffers:** ~1.0 GB
- **Emulation Working Memory (RetroArch + Cores):** 512 MB – 2 GB (depending on system; PS1/N64 allocate ~256 MB)
- **Remaining Free RAM:** ~10.5 GB (ensuring zero swap activity and zero thermal throttling from disk I/O)

---

## 3. Base OS & Linux Kernel Configuration

### 3.1 Distribution Base
- **Base:** Debian 12 (Bookworm) Minimal Live / amd64
- **Kernel:** Linux 6.1 LTS or 6.6 LTS Liquorix/Zen (configured with `CONFIG_PREEMPT=y` or `CONFIG_PREEMPT_RT` for sub-millisecond audio/input latency).
- **Init System:** Systemd with stripped target units (boots directly into `arcade.service`, bypassing multi-user login prompts and display managers).
- **Graphics Pipeline:** Direct Rendering Manager (DRM) / Kernel Mode Setting (KMS) with Mesa 23.x+ (Intel Iris/UHD, AMD Radeon/AMDGPU, Nouveau/Nvidia). Wayland/KMS backend via lightweight SDL2 or Cage compositor for tearing-free presentation with minimal latency.
- **Audio Pipeline:** PipeWire + WirePlumber with real-time ALSA fallback (configured for 64-sample buffer period, yielding < 5.3ms audio latency).

### 3.2 Kernel Boot Arguments (Live Grub Template)
```text
boot=live components quiet splash toram noeject \
persistence persistence-label=skywhale-save persistence-encryption=none \
i915.enable_guc=2 i915.enable_fbc=1 \
intel_idle.max_cstate=1 \
usbcore.autosuspend=-1 \
snd_hda_intel.power_save=0
```

---

## 4. Frontend & Emulation Stack

### 4.1 Frontend UI: EmulationStation-DE (ES-DE)
- **Theme:** Clean, modern retro-arcade dark theme optimized for 16:9 displays (1080p native on Dell Latitude 5400).
- **Metadata Scraping:** ScreenScraper & TheGamesDB integration with local caching in persistence.
- **Game Manual Integration:** Integrated game control overlays and PDF/Image manual viewer triggered via the controller `Select` or dedicated manual shortcut.
- **Attract Mode:** Configurable idle video screensaver playing classic arcade snaps after 2 minutes of inactivity.

### 4.2 Emulation Backends & Core Selection

| Emulated Platform | Primary libretro Core | Secondary / Standalone Core | Target Framerate | Dell 5400 UHD 620 Performance |
| :--- | :--- | :--- | :--- | :--- |
| **Arcade (Capcom CPS1/2/3, NeoGeo)** | `fbneo` (FinalBurn Neo) | `mame2003-plus` / `mame` | 60 FPS | Solid 60 FPS (< 12% CPU) |
| **Arcade (Midway, Namco, Sega 90s)** | `mame` (Current) | `mame2010` | 60 FPS | Solid 60 FPS |
| **Super Nintendo (SNES)** | `snes9x` | `bsnes-hd` | 60 FPS | Solid 60 FPS (< 8% CPU) |
| **Nintendo 64 (N64)** | `mupen64plus-next-gles3` (GlideN64) | `parallel-n64` (Angrylion) | 60 FPS | Solid 60 FPS at 2x Internal Res |
| **Sony PlayStation (PS1)** | `duckstation` / `swanstation` | `pcsx_rearmed` | 60 FPS | Solid 60 FPS at 2x-3x Res (1080p) |
| **Sega Genesis / Mega Drive** | `genesis_plus_gx` | `picodrive` | 60 FPS | Solid 60 FPS (< 5% CPU) |
| **Sega Dreamcast** | `flycast` | Standalone Flycast | 60 FPS | Solid 60 FPS (Native 480p/720p) |
| **Game Boy Advance (GBA)** | `mgba` | `vba-next` | 60 FPS | Solid 60 FPS (< 6% CPU) |
| **Nintendo DS (NDS)** | `melonds` | `desmume` | 60 FPS | Solid 60 FPS |
| **Sony PSP** | `ppsspp` | Standalone PPSSPP | 60 FPS | Solid 60 FPS at 2x Rendering Res |

---

## 5. Universal Controller Architecture

The input layer is managed through a hybrid udev + SDL2 GameController + RetroArch Autoconfig hierarchy.

```
Hardware Layer (USB / Bluetooth)
        │
        ▼
Kernel Drivers (xpad, hid-nintendo, hid-sony, joydev, evdev)
        │
        ▼
udev Rules (/etc/udev/rules.d/99-gamepads.rules) - Low-latency 1000Hz polling
        │
        ▼
SDL2 GameControllerDB (/etc/libretro/gamecontrollerdb.txt)
        │
        ▼
RetroArch Autoconfig Engine (/etc/retroarch/autoconfig/)
  ├── Data_Frog_S80_Wired_XInput.cfg
  ├── Data_Frog_S80_BT_Switch.cfg
  ├── Microsoft_Xbox_360_One_Series.cfg
  ├── Sony_PlayStation_DualShock4_DualSense.cfg
  ├── 8BitDo_Pro2_Bluetooth_XInput.cfg
  └── DragonRise_Generic_USB_Arcade.cfg
```

### 5.1 Data Frog S80 Comprehensive Integration

The Data Frog S80 is a multi-mode wireless/wired controller with Nintendo Switch physical layout, dual vibration motors, 6-axis gyro, turbo, and programmable M1/M2 rear paddles.

1. **Wired USB-C Mode (Recommended for PC):**
   - Protocol: Standard X-Input.
   - Driver: `xpad` / `xone`.
   - Identified as: `Microsoft X-Box 360 pad` (VID: `045e`, PID: `028e` or clone VID `2563` / PID `0575`).
   - Latency: ~2.8ms.
   - Button mapping maps physical A/B and X/Y transparently to standard RetroPad conventions.

2. **Bluetooth DirectInput Mode (`A + HOME`):**
   - Protocol: Standard Bluetooth HID Gamepad.
   - Identified as: `Gamepad` (Generic HID).
   - Driver: `hid-generic` / `evdev`.

3. **Bluetooth Nintendo Switch Mode (`SYNC` button):**
   - Protocol: Switch Pro Controller HID protocol.
   - Driver: `hid-nintendo` (built into modern Linux kernels).
   - Supports 6-axis gyro telemetry and rumble.

4. **Bluetooth iOS/MFi Mode (`B + HOME`):**
   - Protocol: Bluetooth Wireless Xbox Controller protocol.
   - Identified as: `Xbox Wireless Controller`.

### 5.2 RetroPad Standardization Reference

| Physical RetroPad Label | Street Fighter (Arcade 6-Button) | Mario Kart (SNES / N64) | PlayStation 1 (DualShock) | Sega Genesis (6-Button) |
| :--- | :--- | :--- | :--- | :--- |
| **Y (West)** | Light Punch (LP / Jab) | Use Item (SNES) | Square (□) | A (Light Attack) |
| **X (North)** | Medium Punch (MP / Strong) | Look Behind (N64) | Triangle (△) | B (Medium Attack) |
| **L1 (Left Shoulder)** | Heavy Punch (HP / Fierce) | Hop / Drift (SNES) | L1 | Z (Extra / Special) |
| **B (South)** | Light Kick (LK / Short) | Brake / Reverse | Cross (✕) | X (Light Kick) |
| **A (East)** | Medium Kick (MK / Forward) | Accelerate (Gas) | Circle (○) | Y (Medium Kick) |
| **R1 (Right Shoulder)** | Heavy Kick (HK / Roundhouse) | Hop / Drift (N64) | R1 | C (Heavy Attack) |
| **L2 (Left Trigger)** | Coin 1 / Insert Coin | Item Throw / Rear View | L2 | Mode Button |
| **R2 (Right Trigger)** | Pause / RetroArch Quick Menu | Use Item (N64 Z-Trigger) | R2 | Extra Trigger |
| **Select / Back** | Insert Coin / Service Menu | Change Camera View | Select | Mode |
| **Start / Forward** | Player 1 Start | Pause Menu | Start | Start |

### 5.3 Universal Hotkey Combos (Player 1)
- **`Select + Start` (Press twice within 1s):** Clean Quit Game & Return to ES-DE
- **`Select + X`:** Open RetroArch Quick Menu (Save/Load States, Shaders, Controls)
- **`Select + R1`:** Save State (to active slot)
- **`Select + L1`:** Load State (from active slot)
- **`Select + D-Pad Right`:** Increment Save State Slot (+1)
- **`Select + D-Pad Left`:** Decrement Save State Slot (-1)
- **`Select + B`:** Reset / Restart Game
- **`Select + Y`:** Toggle Pause / Frame Advance
- **`Select + L2`:** Rewind Gameplay (real-time rewinding enabled for 8-bit / 16-bit systems)
- **`Select + R2`:** Fast Forward (toggle speed-up for cutscenes/RPGs)

---

## 6. Directory Structure on Flash Persistence

When Ventoy mounts `skywhale-persistence.dat`, the filesystem overlay maps `/userdata` to the persistent ext4 image:

```
/userdata/
├── bios/                          # System BIOS files (neogeo.zip, scph1001.bin, etc.)
├── roms/
│   ├── arcade/                    # Capcom CPS1/2/3, Midway, Namco (FBNeo / MAME)
│   ├── neogeo/                    # SNK Neo Geo MVS / AES titles
│   ├── snes/                      # Super Nintendo (.sfc, .smc, .zip)
│   ├── n64/                       # Nintendo 64 (.z64, .n64, .v64)
│   ├── psx/                       # Sony PlayStation (.chd, .cue/.bin, .pbp)
│   ├── megadrive/                 # Sega Genesis / Mega Drive (.md, .bin, .gen)
│   ├── gba/                       # Game Boy Advance (.gba, .zip)
│   ├── gbc/                       # Game Boy Color (.gbc, .zip)
│   ├── gb/                        # Game Boy (.gb, .zip)
│   ├── dreamcast/                 # Sega Dreamcast (.chd, .gdi, .cdi)
│   ├── nds/                       # Nintendo DS (.nds, .zip)
│   └── ports/                     # Native open-source games (SuperTuxKart, Doom, etc.)
├── saves/                         # In-game battery SRAM files (.srm, .sav)
├── states/                        # Emulator snapshot save states (.state, .state1)
├── screenshots/                   # User captured screenshots
├── system/
│   ├── es-de/                     # EmulationStation configs, themes, gamelists
│   ├── retroarch/                 # retroarch.cfg, autoconfig pads, custom overrides
│   └── shaders/                   # Custom CRT / LCD / Scanline shader presets
└── manuals/                       # PDF and image game manuals
```

---

## 7. Display, Shaders & Dell 5400 Video Tuning

### 7.1 Display Pipeline
- Resolution: Native 1080p (1920x1080) at 60.00 Hz with adaptive VSync (`vsync = "true"`, `video_adaptive_vsync = "true"`).
- Aspect Ratio: Core-provided Pixel Aspect Ratio (PAR) with integer overscale options for crisp pixels. Black pillarboxes preserved for 4:3 CRT content.

### 7.2 Shader Presets for Intel UHD 620
- **2D 8-bit / 16-bit (Arcade, SNES, Genesis, NeoGeo):** `crt/shaders/zfast_crt.slangp` or `crt/shaders/crt-easymode.slangp` (Sub-1ms render time on Intel Gen9 graphics, authentic phosphors and subtle bloom).
- **Handheld (GBA, GBC, GB):** `handheld/shaders/lcd3x.slangp` (Authentic subpixel grid).
- **3D 32-bit / 64-bit (PS1, N64):** Internal resolution upscaled to 2x (720p/1080p), bilateral texture filtering, mild anti-aliasing via `anti-aliasing/shaders/fxaa.slangp`.

---

## 8. Verification & Acceptance Criteria

1. **Ventoy Boot Test:** The ISO boots directly from a Ventoy USB drive in both UEFI (Secure Boot on/off) and Legacy BIOS modes.
2. **RAM Containment:** The OS executes cleanly with the USB drive read-only except for loopback persistence.
3. **Controller Auto-Detection:** Plugging in a Data Frog S80 via USB instantly registers hotplug event and maps all 12 buttons + 2 sticks without manual setup.
4. **Save State & NVRAM Persistence:** High scores in Street Fighter II and save files in Mario Kart persist across reboots.
5. **No Host Drive Interaction:** `lsblk` shows host internal NVMe/SATA partitions unmounted (`MOUNTPOINTS` empty).
