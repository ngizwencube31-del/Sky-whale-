#!/usr/bin/env bash
# ==============================================================================
# SkyWhale Arcade — Live OS ISO Image Builder
# Assembles Debian 12 Bookworm live squashfs image with RetroArch & ES-DE
# ==============================================================================

set -euo pipefail

WORK_DIR="/tmp/skywhale-build"
ISO_OUTPUT="skywhale-arcade-1.0.iso"
LIVE_ROOT="${WORK_DIR}/chroot"

echo "=========================================================="
echo " SkyWhale Arcade — Live OS Builder"
echo " Target ISO: ${ISO_OUTPUT}"
echo "=========================================================="

# Check root privileges
if [ "$(id -u)" -ne 0 ]; then
    echo "[-] Error: This script must be run as root (or via sudo)." >&2
    exit 1
fi

# Step 1: Install build dependencies if needed
echo "[1/6] Verifying host build tools..."
DEBIAN_FRONTEND=noninteractive apt-get update -qq || true
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
    debootstrap squashfs-tools xorriso grub-pc-bin grub-efi-amd64-bin mtools dosfstools rsync

# Step 2: Prepare build directory
echo "[2/6] Preparing root chroot environment in ${LIVE_ROOT}..."
rm -rf "${WORK_DIR}"
mkdir -p "${LIVE_ROOT}"

# Bootstrap minimal Debian Bookworm
debootstrap --arch=amd64 bookworm "${LIVE_ROOT}" http://deb.debian.org/debian/

# Step 3: Install core system packages & kernel
echo "[3/6] Installing Linux Kernel, GPU drivers, PipeWire & RetroArch..."
mount --bind /dev "${LIVE_ROOT}/dev"
mount --bind /proc "${LIVE_ROOT}/proc"
mount --bind /sys "${LIVE_ROOT}/sys"

cat << 'EOF' | chroot "${LIVE_ROOT}" /bin/bash
set -e
export DEBIAN_FRONTEND=noninteractive

# Configure APT sources
cat > /etc/apt/sources.list << 'APT_EOF'
deb http://deb.debian.org/debian bookworm main contrib non-free non-free-firmware
deb http://deb.debian.org/debian bookworm-updates main contrib non-free non-free-firmware
deb http://security.debian.org/debian-security bookworm-security main contrib non-free non-free-firmware
APT_EOF

apt-get update -qq

# Install Linux Kernel, Firmware, and Hardware Acceleration
apt-get install -y --no-install-recommends \
    linux-image-amd64 \
    firmware-linux-free \
    firmware-misc-nonfree \
    firmware-intel-sound \
    intel-media-va-driver \
    mesa-vulkan-drivers \
    mesa-va-drivers \
    xserver-xorg-video-intel \
    libgl1-mesa-dri \
    pipewire \
    pipewire-alsa \
    wireplumber \
    bluez \
    bluez-tools \
    evtest \
    joystick \
    retroarch \
    libretro-fbneo \
    libretro-snes9x \
    libretro-genesisplusgx \
    libretro-mgba \
    libretro-gambatte \
    libretro-desmume \
    supertuxkart \
    opentyrian \
    live-boot \
    systemd-sysv \
    sudo \
    curl \
    wget \
    pciutils \
    usbutils

# Create default live arcade user
useradd -m -s /bin/bash -G sudo,audio,video,input,bluetooth arcade
echo "arcade:arcade" | chpasswd
echo "arcade ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/arcade

# Configure autologin into arcade session
mkdir -p /etc/systemd/system/getty@tty1.service.d/
cat > /etc/systemd/system/getty@tty1.service.d/autologin.conf << 'GETTY_EOF'
[Service]
ExecStart=
ExecStart=-/sbin/agetty --autologin arcade --noclear %I $TERM
GETTY_EOF

# Set up automatic launch of EmulationStation / RetroArch on tty1
cat >> /home/arcade/.bash_profile << 'BASH_EOF'
if [ -z "$DISPLAY" ] && [ "$(tty)" = "/dev/tty1" ]; then
    # Create persistent symlinks if available
    if [ -d "/userdata" ]; then
        mkdir -p /home/arcade/.config/retroarch
        ln -sf /userdata/system/retroarch/retroarch.cfg /home/arcade/.config/retroarch/retroarch.cfg 2>/dev/null || true
    fi
    exec retroarch
fi
BASH_EOF
chown -R arcade:arcade /home/arcade

# Clean APT cache
apt-get clean
rm -rf /var/lib/apt/lists/*
EOF

# Unmount chroot special filesystems
umount "${LIVE_ROOT}/sys"
umount "${LIVE_ROOT}/proc"
umount "${LIVE_ROOT}/dev"

# Step 4: Inject custom configuration files
echo "[4/6] Injecting SkyWhale controller profiles and udev rules..."
mkdir -p "${LIVE_ROOT}/etc/udev/rules.d/"
cp -f configs/udev/99-gamepads.rules "${LIVE_ROOT}/etc/udev/rules.d/"

mkdir -p "${LIVE_ROOT}/etc/retroarch/autoconfig/"
cp -rf configs/retroarch/autoconfig/* "${LIVE_ROOT}/etc/retroarch/autoconfig/" || true

# Step 5: Compress filesystem into SquashFS
echo "[5/6] Building SquashFS container (toram image)..."
ISO_STAGING="${WORK_DIR}/iso"
mkdir -p "${ISO_STAGING}/live"
mksquashfs "${LIVE_ROOT}" "${ISO_STAGING}/live/filesystem.squashfs" -comp xz -b 1048576 -noappend

# Copy kernel and initrd to ISO staging
cp "${LIVE_ROOT}"/boot/vmlinuz-* "${ISO_STAGING}/live/vmlinuz"
cp "${LIVE_ROOT}"/boot/initrd.img-* "${ISO_STAGING}/live/initrd"

# Step 6: Create GRUB2 bootloader and assemble Hybrid ISO
echo "[6/6] Generating Bootable Hybrid ISO with GRUB2..."
mkdir -p "${ISO_STAGING}/boot/grub"
cat > "${ISO_STAGING}/boot/grub/grub.cfg" << 'GRUB_EOF'
set default=0
set timeout=5

menuentry "SkyWhale Arcade (Run from RAM - Toram Live Mode)" {
    linux /live/vmlinuz boot=live components quiet splash toram noeject persistence persistence-label=persistence persistence-encryption=none
    initrd /live/initrd
}

menuentry "SkyWhale Arcade (Failsafe Graphics Mode - Safe Video)" {
    linux /live/vmlinuz boot=live components quiet nomodeset toram noeject
    initrd /live/initrd
}
GRUB_EOF

grub-mkrescue -o "${ISO_OUTPUT}" "${ISO_STAGING}" \
    -- -volid "SKYWHALE_ARCADE"

echo "=========================================================="
echo " BUILD COMPLETE: ${ISO_OUTPUT} is ready for Ventoy USB deployment!"
echo "=========================================================="
