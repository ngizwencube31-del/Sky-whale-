#!/usr/bin/env bash
# ==============================================================================
# SkyWhale Arcade — Free & Open Source Retro Game Installer
# Installs legal, high-quality open-source ports and homebrew titles into /userdata/roms/ports
# ==============================================================================

set -euo pipefail

TARGET_DIR="${1:-/userdata/roms/ports}"
mkdir -p "${TARGET_DIR}"

echo "=========================================================="
echo " SkyWhale Arcade — Installing Free & Open Source Games"
echo " Target Directory: ${TARGET_DIR}"
echo "=========================================================="

# 1. SuperTuxKart (3D Kart Racing — Mario Kart style)
echo "[1/4] Configuring SuperTuxKart launcher..."
cat > "${TARGET_DIR}/SuperTuxKart.sh" << 'EOF'
#!/bin/sh
exec supertuxkart
EOF
chmod +x "${TARGET_DIR}/SuperTuxKart.sh"

# 2. OpenTyrian (Vertical Arcade Shoot 'Em Up)
echo "[2/4] Configuring OpenTyrian arcade shooter..."
cat > "${TARGET_DIR}/OpenTyrian.sh" << 'EOF'
#!/bin/sh
exec opentyrian
EOF
chmod +x "${TARGET_DIR}/OpenTyrian.sh"

# 3. SuperTux (2D Classic Platformer — Super Mario style)
echo "[3/4] Configuring SuperTux platformer..."
cat > "${TARGET_DIR}/SuperTux.sh" << 'EOF'
#!/bin/sh
exec supertux2
EOF
chmod +x "${TARGET_DIR}/SuperTux.sh"

# 4. Chocolate Doom (Classic 90s FPS - Shareware Episode)
echo "[4/4] Configuring Chocolate Doom..."
cat > "${TARGET_DIR}/ChocolateDoom.sh" << 'EOF'
#!/bin/sh
exec chocolate-doom -iwad /usr/share/games/doom/doom1.wad 2>/dev/null || exec chocolate-doom
EOF
chmod +x "${TARGET_DIR}/ChocolateDoom.sh"

echo "=========================================================="
echo " Free games installed and ready to launch in ES-DE!"
echo "=========================================================="
