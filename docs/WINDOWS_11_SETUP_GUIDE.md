# SkyWhale Arcade — Windows 11 Complete Offline Setup Guide

**Target OS:** Windows 11 (64-bit)  
**Target Hardware:** Dell Latitude 5400 & Universal x86_64 PCs  
**Storage Medium:** 16 GB+ USB Flash Drive (USB 3.0 / 3.1 Recommended)  
**Internet Requirement:** 100% Offline (Zero internet required after downloading repository files)  

---

## What You Need on Your Windows 11 PC

1. Your **16 GB USB Flash Drive** (plugged into your Windows 11 PC).
2. **Ventoy for Windows** (`Ventoy2Disk.exe` from `ventoy-x.x.xx-windows.zip`).
3. The SkyWhale Arcade files from this repository:
   - `skywhale-arcade-1.0.iso`
   - `configs/ventoy/ventoy.json`
   - `skywhale-persistence.dat` (or generated using Ventoy's offline tool)

---

## Step-by-Step Offline Instructions (Windows 11)

### Step 1: Format your USB Drive with Ventoy for Windows (1 Minute)

1. Extract `ventoy-x.x.xx-windows.zip` on your Windows 11 PC.
2. Double-click **`Ventoy2Disk.exe`** to open the Ventoy GUI.
3. In the **Device** dropdown, select your 16 GB USB Flash Drive.
4. Click **Install** (and click **Yes** to confirm formatting).
5. When finished, a popup will say *"Congratulations! Ventoy has been successfully installed to the device."*

Your USB drive will now show up in Windows Explorer as a drive named **`Ventoy`**.

---

### Step 2: Create the 12 GB Persistence Container (Offline on Windows 11)

Ventoy includes a built-in offline tool for Windows to create the `.dat` persistence file:

1. Open the extracted Ventoy folder and go to:  
   `ventoy-x.x.xx\plugin\ventoy_plugson\` or `ventoy-x.x.xx\CreatePersistentImg.vbs`
2. **Option A (Simple GUI in PowerShell / Command Prompt):**  
   Open PowerShell as Administrator in Windows 11 and run:
   ```powershell
   cscript CreatePersistentImg.vbs 12288 ext4 persistence skywhale-persistence.dat
   ```
   *(This creates a 12 GB ext4 file named `skywhale-persistence.dat` in under 30 seconds completely offline).*
3. **Option B (Using WSL2 in Windows 11):**  
   If you have Windows Subsystem for Linux (WSL) enabled, open Windows Terminal and run:
   ```bash
   sh scripts/create-persistence.sh
   ```

---

### Step 3: Copy Files to the USB Flash Drive

Open your USB drive (the **`Ventoy`** volume) in Windows 11 File Explorer and copy the files so the drive looks like this:

```text
E:\ (Your USB Drive)
├── skywhale-arcade-1.0.iso          <-- Copy ISO to the root
├── skywhale-persistence.dat         <-- Copy 12 GB persistence file to the root
└── ventoy\                          <-- Create a folder named "ventoy"
    └── ventoy.json                  <-- Copy ventoy.json here (from configs/ventoy/)
```

---

### Step 4: Boot on Your Dell Latitude 5400

1. Safely eject the USB drive from Windows 11 (`Right-click USB -> Eject`).
2. Insert the USB drive into your **Dell Latitude 5400**.
3. Turn on the laptop and immediately **tap F12 repeatedly** until the One-Time Boot Menu appears.
4. Under **UEFI BOOT**, select **`UEFI: [Your USB Drive Name]`** and press **Enter**.
5. In the Ventoy menu, select **`skywhale-arcade-1.0.iso`**.
6. SkyWhale Arcade will load directly into your 16 GB RAM within 20–25 seconds.

---

### Step 5: Playing Games with Your Data Frog S80 Controller

1. **Wired USB-C:** Connect the USB-C cable from the Data Frog S80 to any USB port on your Dell laptop. LEDs 1 & 4 will light up solid — it is instantly recognized as Player 1 with sub-frame response.
2. **Bluetooth Wireless:** Tap the **`A` + `HOME`** buttons on the Data Frog S80 to enter pairing mode, then go to `Controller Settings -> Pair Bluetooth` in the menu.
3. **In-Game Hotkeys:** Hold **`Select`** on your controller:
   - `Select + Start` (Twice) ➔ **Quit Game to Menu**
   - `Select + X` ➔ **RetroArch Quick Menu**
   - `Select + R1` / `L1` ➔ **Save / Load State**
   - `Select + L2` ➔ **Rewind Gameplay**

---

### Adding Your Own ROMs on Windows 11 Anytime

Whenever you want to add more games (Street Fighter, Mario Kart, Tekken 3, etc.):
1. Plug the USB drive back into your Windows 11 PC.
2. The persistence partition can be opened, or you can drop your ROM files (`.zip`, `.sfc`, `.z64`, `.chd`) into the `/userdata/roms/` folders.
3. The console menu will automatically catalog them on the next boot!
