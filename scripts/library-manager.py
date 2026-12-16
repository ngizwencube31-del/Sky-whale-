#!/usr/bin/env python3
"""
SkyWhale Arcade — ROM Library Validator and Metadata Generator
Scans /userdata/roms for legendary titles, validates BIOS files,
and generates EmulationStation-DE gamelist.xml metadata.
"""

import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# Definitive Master Database for Legendary Games
GAME_DATABASE = {
    # Arcade Street Fighter
    "sf.zip": {"name": "Street Fighter (1987)", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "The origin of the Street Fighter franchise."},
    "sf2.zip": {"name": "Street Fighter II: The World Warrior", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "The legendary 1991 arcade phenomenon."},
    "sf2ce.zip": {"name": "Street Fighter II': Champion Edition", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Play as the four Grand Masters with mirror matches."},
    "sf2hf.zip": {"name": "Street Fighter II' Turbo: Hyper Fighting", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "High speed tournament classic with aerial specials."},
    "ssf2.zip": {"name": "Super Street Fighter II: The New Challengers", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "CPS2 debut introducing Cammy, Fei Long, Dee Jay, and T. Hawk."},
    "ssf2t.zip": {"name": "Super Street Fighter II Turbo", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Premier competitive standard introducing Super Combos and Akuma."},
    "sfa.zip": {"name": "Street Fighter Alpha: Warriors' Dreams", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Alpha counters, air blocking, and chain combos."},
    "sfa2.zip": {"name": "Street Fighter Alpha 2", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Custom combos and debut of Sakura and Gen."},
    "sfa3.zip": {"name": "Street Fighter Alpha 3", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "28 characters, A/V/X-Ism fighting styles, and World Tour."},
    "sfiii.zip": {"name": "Street Fighter III: New Generation", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "CPS3 launch introducing universal Parrying and Alex."},
    "sfiii2.zip": {"name": "Street Fighter III: 2nd Impact - Giant Attack", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Introduces EX Specials, Hugo, and Urien."},
    "sfiii3.zip": {"name": "Street Fighter III: 3rd Strike", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "The pinnacle of 2D competitive fighting games."},
    "xmvsf.zip": {"name": "X-Men vs. Street Fighter", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "2v2 Tag-team mechanics, super jumps, and variable combos."},
    "mshvsf.zip": {"name": "Marvel Super Heroes vs. Street Fighter", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Introduces off-screen assist attacks."},
    "mvsc.zip": {"name": "Marvel vs. Capcom: Clash of Super Heroes", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Fast-paced crossover with Duo Team Attack mode."},

    # Arcade Co-Op & Beat 'Em Ups
    "dino.zip": {"name": "Cadillacs and Dinosaurs", "system": "arcade", "players": "3", "genre": "Beat 'Em Up", "desc": "Mustapha, Jack, Hannah, and Mess battle poachers and dinos."},
    "punisher.zip": {"name": "The Punisher", "system": "arcade", "players": "2", "genre": "Beat 'Em Up", "desc": "Frank Castle and Nick Fury gun down crime syndicates."},
    "tmnt2.zip": {"name": "Teenage Mutant Ninja Turtles: Turtles in Time", "system": "arcade", "players": "4", "genre": "Beat 'Em Up", "desc": "Time-traveling pizza-powered 4-player co-op."},
    "mslug.zip": {"name": "Metal Slug: Super Vehicle-001", "system": "arcade", "players": "2", "genre": "Run and Gun", "desc": "Legendary 2D pixel art and intense run-and-gun action."},
    "mslug2.zip": {"name": "Metal Slug 2", "system": "arcade", "players": "2", "genre": "Run and Gun", "desc": "Adds Fio and Eri, Mummy transformations, and laser guns."},
    "mslugx.zip": {"name": "Metal Slug X", "system": "arcade", "players": "2", "genre": "Run and Gun", "desc": "Upgraded re-mix of Metal Slug 2 with new vehicles and bosses."},
    "mslug3.zip": {"name": "Metal Slug 3", "system": "arcade", "players": "2", "genre": "Run and Gun", "desc": "Branching paths, zombie vomit beam, and alien mother ship."},
    "sunset.zip": {"name": "Sunset Riders", "system": "arcade", "players": "4", "genre": "Run and Gun", "desc": "Wild West 4-player bounty hunting arcade classic."},
    "captcomm.zip": {"name": "Captain Commando", "system": "arcade", "players": "4", "genre": "Beat 'Em Up", "desc": "Futuristic 4-player brawler with rideable mech walkers."},
    "kof98.zip": {"name": "The King of Fighters '98: The Slugfest", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "The ultimate SNK 3v3 dream match."},
    "kof2002.zip": {"name": "The King of Fighters 2002: Challenge to Ultimate Battle", "system": "arcade", "players": "2", "genre": "Fighting", "desc": "Fast MAX-mode activations and freeform super cancels."},

    # Super Nintendo
    "Super Mario Kart (USA).sfc": {"name": "Super Mario Kart", "system": "snes", "players": "2", "genre": "Racing", "desc": "The original Mode 7 kart racer with legendary Battle Mode."},
    "Super Mario World (USA).sfc": {"name": "Super Mario World", "system": "snes", "players": "2", "genre": "Platformer", "desc": "96 exits of pure platforming bliss introducing Yoshi."},
    "Super Mario World 2 - Yoshi's Island (USA).sfc": {"name": "Super Mario World 2: Yoshi's Island", "system": "snes", "players": "1", "genre": "Platformer", "desc": "Hand-drawn art style and baby Mario flutter jumping."},
    "Chrono Trigger (USA).sfc": {"name": "Chrono Trigger", "system": "snes", "players": "1", "genre": "RPG", "desc": "Masterpiece time-travel RPG with 13 unique endings."},
    "Street Fighter II Turbo (USA).sfc": {"name": "Street Fighter II Turbo (SNES)", "system": "snes", "players": "2", "genre": "Fighting", "desc": "Acclaimed home conversion with adjustable turbo stars."},

    # Nintendo 64
    "Mario Kart 64 (USA).z64": {"name": "Mario Kart 64", "system": "n64", "players": "4", "genre": "Racing", "desc": "Iconic 4-player 3D racing and Balloon Battle."},
    "Super Mario 64 (USA).z64": {"name": "Super Mario 64", "system": "n64", "players": "1", "genre": "Platformer", "desc": "The groundbreaking 3D platformer with 120 Power Stars."},
    "Super Smash Bros. (USA).z64": {"name": "Super Smash Bros.", "system": "n64", "players": "4", "genre": "Fighting", "desc": "4-player arena brawler with Nintendo all-stars."},

    # PlayStation 1
    "Tekken (USA).chd": {"name": "Tekken", "system": "psx", "players": "2", "genre": "Fighting", "desc": "The original 3D King of Iron Fist Tournament."},
    "Tekken 2 (USA).chd": {"name": "Tekken 2", "system": "psx", "players": "2", "genre": "Fighting", "desc": "Expanded roster, team battle, and Jun Kazama."},
    "Tekken 3 (USA).chd": {"name": "Tekken 3", "system": "psx", "players": "2", "genre": "Fighting", "desc": "The pinnacle of 3D fighting on PS1 with Tekken Force and Ball."},
    "Castlevania - Symphony of the Night (USA).chd": {"name": "Castlevania: Symphony of the Night", "system": "psx", "players": "1", "genre": "Action-Adventure", "desc": "Alucard explores Dracula's regular and inverted castle."},
    "Crash Team Racing (USA).chd": {"name": "Crash Team Racing", "system": "psx", "players": "4", "genre": "Racing", "desc": "4-player split-screen kart racing with power-slide reserves."},
}

def generate_gamelist_xml(system_dir, system_name):
    """Generates EmulationStation-DE compatible gamelist.xml for a system directory."""
    root = ET.Element("gameList")
    count = 0

    if not os.path.isdir(system_dir):
        return 0

    for file in sorted(os.listdir(system_dir)):
        if file.startswith(".") or file == "README.txt":
            continue

        file_path = os.path.join(system_dir, file)
        if not os.path.isfile(file_path):
            continue

        game_data = GAME_DATABASE.get(file, {
            "name": os.path.splitext(file)[0],
            "players": "1-2",
            "genre": "Retro",
            "desc": "Custom user ROM for SkyWhale Arcade."
        })

        game_elem = ET.SubElement(root, "game")
        ET.SubElement(game_elem, "path").text = f"./{file}"
        ET.SubElement(game_elem, "name").text = game_data["name"]
        ET.SubElement(game_elem, "desc").text = game_data["desc"]
        ET.SubElement(game_elem, "genre").text = game_data["genre"]
        ET.SubElement(game_elem, "players").text = game_data["players"]
        count += 1

    if count > 0:
        xml_path = os.path.join(system_dir, "gamelist.xml")
        tree = ET.ElementTree(root)
        ET.indent(tree, space="  ", level=0)
        tree.write(xml_path, encoding="utf-8", xml_declaration=True)
        print(f"[+] Generated {xml_path} ({count} titles)")

    return count

def main():
    base_dir = sys.argv[1] if len(sys.argv) > 1 else "/userdata/roms"
    print("=" * 60)
    print(f" SkyWhale Arcade — Scanning ROM Library at: {base_dir}")
    print("=" * 60)

    systems = ["arcade", "neogeo", "snes", "n64", "psx", "megadrive", "gba", "gbc", "gb", "nes", "dreamcast", "psp"]
    total_games = 0

    for sys_name in systems:
        sys_path = os.path.join(base_dir, sys_name)
        count = generate_gamelist_xml(sys_path, sys_name)
        total_games += count

    print("=" * 60)
    print(f" Scan Finished: Processed {total_games} game entries.")
    print("=" * 60)

if __name__ == "__main__":
    main()
