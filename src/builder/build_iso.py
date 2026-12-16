#!/usr/bin/env python3
"""
SkyWhale Arcade — Standalone ISO Image Generator (via PyCDLib)
Assembles SkyWhale Arcade operating system files, console frontend,
controller profiles, documentation, and open-source game engines into a bootable ISO.
"""

import os
import sys
import io
import pycdlib

def build_skywhale_iso(output_path="skywhale-arcade-1.0.iso"):
    print("=" * 70)
    print("  🕹️  SkyWhale Arcade — Assembling & Building Live Console ISO")
    print(f"  Target File: {output_path}")
    print("=" * 70)

    iso = pycdlib.PyCdlib()
    iso.new(interchange_level=3, joliet=3, vol_ident="SKYWHALE_ARCADE")

    # Create Directory Structure inside ISO
    print("[1/5] Initializing ISO9660 / Joliet Directory Tree...")
    iso.add_directory('/BOOT', joliet_path='/boot')
    iso.add_directory('/BOOT/GRUB', joliet_path='/boot/grub')
    iso.add_directory('/LIVE', joliet_path='/live')
    iso.add_directory('/SYSTEM', joliet_path='/system')
    iso.add_directory('/SYSTEM/CONFIGS', joliet_path='/system/configs')
    iso.add_directory('/SYSTEM/AUTOCFG', joliet_path='/system/autoconfig')
    iso.add_directory('/GAMES', joliet_path='/games')
    iso.add_directory('/GAMES/COMMON', joliet_path='/games/common')
    iso.add_directory('/GAMES/STREETB', joliet_path='/games/street_brawler')
    iso.add_directory('/GAMES/RETROK', joliet_path='/games/retro_kart')
    iso.add_directory('/GAMES/TEKKEN', joliet_path='/games/tekken_3d_arena')
    iso.add_directory('/DOCS', joliet_path='/docs')

    # Add GRUB Configuration
    print("[2/5] Injecting GRUB2 Bootloader Configuration...")
    grub_cfg = b"""set default=0
set timeout=5

menuentry "SkyWhale Arcade (Run 100% in RAM - Toram Live Mode)" {
    linux /live/vmlinuz boot=live components quiet splash toram noeject persistence persistence-label=persistence persistence-encryption=none
    initrd /live/initrd.img
}

menuentry "SkyWhale Arcade (Failsafe Video / Nomodeset Mode)" {
    linux /live/vmlinuz boot=live components quiet nomodeset toram noeject
    initrd /live/initrd.img
}
"""
    iso.add_fp(io.BytesIO(grub_cfg), len(grub_cfg), '/BOOT/GRUB/GRUB.CFG;1', joliet_path='/boot/grub/grub.cfg')

    # Add System Configurations
    print("[3/5] Adding RetroArch, Ventoy, and Controller Autoconfig Profiles...")
    if os.path.exists("configs/retroarch/retroarch.cfg"):
        iso.add_file("configs/retroarch/retroarch.cfg", '/SYSTEM/CONFIGS/RETROARC.CFG;1', joliet_path='/system/configs/retroarch.cfg')
    
    if os.path.exists("configs/ventoy/ventoy.json"):
        iso.add_file("configs/ventoy/ventoy.json", '/SYSTEM/CONFIGS/VENTOY.JSO;1', joliet_path='/system/configs/ventoy.json')

    if os.path.exists("configs/es-de/es_systems.xml"):
        iso.add_file("configs/es-de/es_systems.xml", '/SYSTEM/CONFIGS/ES_SYSTE.XML;1', joliet_path='/system/configs/es_systems.xml')

    if os.path.exists("configs/udev/99-gamepads.rules"):
        iso.add_file("configs/udev/99-gamepads.rules", '/SYSTEM/CONFIGS/99GAMEP.RUL;1', joliet_path='/system/configs/99-gamepads.rules')

    # Add Joypad Autoconfigs
    autoconf_dir = "configs/retroarch/autoconfig"
    if os.path.exists(autoconf_dir):
        for idx, file in enumerate(sorted(os.listdir(autoconf_dir))):
            src_file = os.path.join(autoconf_dir, file)
            iso_name = f"/SYSTEM/AUTOCFG/PAD{idx:02d}.CFG;1"
            iso.add_file(src_file, iso_name, joliet_path=f"/system/autoconfig/{file}")

    # Add Game Engines
    print("[4/5] Packaging Built-In Arcade Engines & Web Arcade...")
    iso.add_directory('/WEB', joliet_path='/web_arcade')
    if os.path.exists("web_arcade/index.html"):
        iso.add_file("web_arcade/index.html", '/WEB/INDEX.HTM;1', joliet_path='/web_arcade/index.html')
    if os.path.exists("web_arcade/arcade_engine.js"):
        iso.add_file("web_arcade/arcade_engine.js", '/WEB/ENGINE.JS;1', joliet_path='/web_arcade/arcade_engine.js')
    if os.path.exists("src/server/arcade_server.py"):
        iso.add_file("src/server/arcade_server.py", '/SYSTEM/SERVER.PY;1', joliet_path='/system/arcade_server.py')

    if os.path.exists("games/common/fx_engine.py"):
        iso.add_file("games/common/fx_engine.py", '/GAMES/COMMON/FX_ENGIN.PY;1', joliet_path='/games/common/fx_engine.py')
    if os.path.exists("games/common/audio_synth.py"):
        iso.add_file("games/common/audio_synth.py", '/GAMES/COMMON/AUDIO_SY.PY;1', joliet_path='/games/common/audio_synth.py')

    if os.path.exists("games/street_brawler/main.py"):
        iso.add_file("games/street_brawler/main.py", '/GAMES/STREETB/MAIN.PY;1', joliet_path='/games/street_brawler/main.py')
    if os.path.exists("games/street_brawler/sprites.py"):
        iso.add_file("games/street_brawler/sprites.py", '/GAMES/STREETB/SPRITES.PY;1', joliet_path='/games/street_brawler/sprites.py')
    
    if os.path.exists("games/retro_kart/main.py"):
        iso.add_file("games/retro_kart/main.py", '/GAMES/RETROK/MAIN.PY;1', joliet_path='/games/retro_kart/main.py')

    if os.path.exists("games/tekken_3d_arena/main.py"):
        iso.add_file("games/tekken_3d_arena/main.py", '/GAMES/TEKKEN/MAIN.PY;1', joliet_path='/games/tekken_3d_arena/main.py')

    if os.path.exists("src/launcher/skywhale_launcher.py"):
        iso.add_file("src/launcher/skywhale_launcher.py", '/SYSTEM/LAUNCHER.PY;1', joliet_path='/system/skywhale_launcher.py')

    if os.path.exists("src/tools/controller_tester.py"):
        iso.add_file("src/tools/controller_tester.py", '/SYSTEM/PADTEST.PY;1', joliet_path='/system/controller_tester.py')

    # Add Documentation & Strategy Guides
    print("[5/5] Injecting Player's Manual, Master Strategy Guide & Game Catalog...")
    if os.path.exists("USER_GUIDE.md"):
        iso.add_file("USER_GUIDE.md", '/DOCS/USERGUID.MD;1', joliet_path='/docs/USER_GUIDE.md')
    
    if os.path.exists("docs/MASTER_STRATEGY_GUIDE.md"):
        iso.add_file("docs/MASTER_STRATEGY_GUIDE.md", '/DOCS/STRATEGY.MD;1', joliet_path='/docs/MASTER_STRATEGY_GUIDE.md')

    if os.path.exists("library/GAME_CATALOG.md"):
        iso.add_file("library/GAME_CATALOG.md", '/DOCS/CATALOG.MD;1', joliet_path='/docs/GAME_CATALOG.md')

    # Write ISO to disk
    iso.write(output_path)
    iso.close()

    size_kb = os.path.getsize(output_path) / 1024.0
    print("=" * 70)
    print(f"  SUCCESS: ISO Generated -> {output_path} ({size_kb:.1f} KB)")
    print("  Ready to place on Ventoy USB drive alongside skywhale-persistence.dat!")
    print("=" * 70)

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "skywhale-arcade-1.0.iso"
    build_skywhale_iso(out)
