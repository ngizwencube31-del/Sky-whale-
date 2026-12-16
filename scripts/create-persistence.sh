#!/usr/bin/env bash
# ==============================================================================
# SkyWhale Arcade — Ventoy Persistence Image Generator (16 GB Flash Drive)
# Creates an ext4 loopback container configured with /userdata directories
# ==============================================================================

set -euo pipefail

IMAGE_NAME="skywhale-persistence.dat"
SIZE_MB=12288 # 12 GB container for a 16 GB flash drive (leaves ~2.5 GB for ISO)
LABEL="persistence"
MOUNT_DIR="/tmp/skywhale_persist_mount"

echo "=========================================================="
echo " SkyWhale Arcade — Creating Ventoy Persistence Container"
echo " Image File: ${IMAGE_NAME} (${SIZE_MB} MB ext4)"
echo "=========================================================="

# Create empty sparse container file
echo "[1/5] Allocating sparse image file (${SIZE_MB} MB)..."
dd if=/dev/zero of="${IMAGE_NAME}" bs=1M count=0 seek="${SIZE_MB}" status=progress

# Format with ext4 filesystem and persistence label
echo "[2/5] Formatting as ext4 with label '${LABEL}'..."
mkfs.ext4 -F -L "${LABEL}" -m 1 "${IMAGE_NAME}"

# Create mount directory
mkdir -p "${MOUNT_DIR}"

# Mount the loopback image
echo "[3/5] Mounting image to initialize directory structure..."
sudo mount -o loop "${IMAGE_NAME}" "${MOUNT_DIR}"

# Create persistence configuration file
echo "/userdata union" | sudo tee "${MOUNT_DIR}/persistence.conf" > /dev/null

# Initialize the /userdata directory structure
echo "[4/5] Creating ROM, BIOS, save, and configuration folders..."
sudo mkdir -p "${MOUNT_DIR}/userdata"/{bios,saves,states,screenshots,manuals}
sudo mkdir -p "${MOUNT_DIR}/userdata/roms"/{arcade,neogeo,snes,n64,psx,megadrive,gba,gbc,gb,nes,dreamcast,psp,ports}
sudo mkdir -p "${MOUNT_DIR}/userdata/system"/{es-de,retroarch/autoconfig,shaders}

# Copy base configuration files into persistence image if available
if [ -d "configs/retroarch" ]; then
    sudo cp -r configs/retroarch/retroarch.cfg "${MOUNT_DIR}/userdata/system/retroarch/" 2>/dev/null || true
    sudo cp -r configs/retroarch/autoconfig/* "${MOUNT_DIR}/userdata/system/retroarch/autoconfig/" 2>/dev/null || true
fi

# Create helpful README files in key directories
sudo tee "${MOUNT_DIR}/userdata/roms/arcade/README.txt" > /dev/null << 'EOF'
SkyWhale Arcade — Arcade ROMs Directory
Supported Formats: .zip, .7z, .fba
Recommended Core: FinalBurn Neo (FBNeo) or MAME 2003-Plus
Place your NeoGeo BIOS (neogeo.zip) here or in /userdata/bios/.
EOF

sudo tee "${MOUNT_DIR}/userdata/bios/README.txt" > /dev/null << 'EOF'
SkyWhale Arcade — System BIOS Directory
Place required system BIOS files here:
- neogeo.zip (SNK Neo Geo)
- scph1001.bin / scph5501.bin (Sony PlayStation 1)
- dc_boot.bin & dc_flash.bin (Sega Dreamcast - inside /bios/dc/)
- gba_bios.bin (Game Boy Advance)
EOF

# Set appropriate permissions for default live user (uid=1000)
sudo chown -R 1000:1000 "${MOUNT_DIR}/userdata"

# Clean up and unmount
echo "[5/5] Flushing buffers and unmounting..."
sudo umount "${MOUNT_DIR}"
rmdir "${MOUNT_DIR}"

echo "=========================================================="
echo " SUCCESS: ${IMAGE_NAME} created successfully!"
echo " Copy ${IMAGE_NAME} and skywhale-arcade-1.0.iso to your Ventoy USB drive."
echo "=========================================================="
