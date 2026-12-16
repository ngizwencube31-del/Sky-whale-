#!/usr/bin/env bash
# ==============================================================================
# SkyWhale Arcade — ROM & BIOS Verification Utility
# Checks presence of required Arcade/NeoGeo/PS1 BIOS and scans library integrity
# ==============================================================================

set -euo pipefail

BASE_DIR="${1:-/userdata}"
ROMS_DIR="${BASE_DIR}/roms"
BIOS_DIR="${BASE_DIR}/bios"

echo "=========================================================="
echo " SkyWhale Arcade — ROM & BIOS Diagnostic Validator"
echo " Userdata Path: ${BASE_DIR}"
echo "=========================================================="

echo "[1/3] Checking System BIOS files..."
MISSING_BIOS=0

check_bios() {
    local file="$1"
    local desc="$2"
    if [ -f "${BIOS_DIR}/${file}" ] || [ -f "${ROMS_DIR}/arcade/${file}" ] || [ -f "${ROMS_DIR}/neogeo/${file}" ]; then
        echo "  [OK] Found ${file} (${desc})"
    else
        echo "  [MISSING] ${file} (${desc})"
        MISSING_BIOS=$((MISSING_BIOS + 1))
    fi
}

check_bios "neogeo.zip" "SNK Neo Geo Arcade Master BIOS"
check_bios "scph1001.bin" "Sony PlayStation 1 BIOS (US)"
check_bios "scph5501.bin" "Sony PlayStation 1 BIOS (Alternative)"
check_bios "dc/dc_boot.bin" "Sega Dreamcast Boot ROM"

echo ""
echo "[2/3] Checking 2-Player & Multi-Player ROM Collections..."
for sys in arcade neogeo snes n64 psx megadrive gba; do
    if [ -d "${ROMS_DIR}/${sys}" ]; then
        COUNT=$(find "${ROMS_DIR}/${sys}" -maxdepth 1 -type f ! -name "README.txt" ! -name ".*" | wc -l)
        echo "  System: ${sys} -> ${COUNT} ROM(s) detected"
    else
        echo "  System: ${sys} -> directory not created yet"
    fi
done

echo ""
echo "[3/3] Running Automated Library Metadata Generator..."
if command -v python3 >/dev/null 2>&1; then
    python3 scripts/library-manager.py "${ROMS_DIR}"
else
    echo "  [INFO] python3 not available; skipping metadata XML generation."
fi

echo "=========================================================="
if [ "${MISSING_BIOS}" -eq 0 ]; then
    echo " STATUS: All core BIOS verified. System is ready for gameplay!"
else
    echo " STATUS: ${MISSING_BIOS} optional BIOS file(s) missing. (Place in ${BIOS_DIR})"
fi
echo "=========================================================="
