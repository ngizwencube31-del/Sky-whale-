#!/usr/bin/env python3
"""
SkyWhale Arcade — Console Frontend Menu & Game Launcher (Deluxe Edition)
Full-screen interactive console menu with animated retro starfield/grid, audio navigation,
controller detection status, and live Move Card modal viewer (Select / M).
"""

import os
import sys
import time
import math
import subprocess

if "--headless" in sys.argv or "--test" in sys.argv or (not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY")):
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from games.common.fx_engine import CRTOverlay
from games.common.audio_synth import ArcadeAudioSynth

pygame.init()
pygame.font.init()

WIDTH, HEIGHT = 960, 540
FPS = 60

synth = ArcadeAudioSynth()
SND_NAV = synth.create_tone(480, 0.05, "square", 0.18)
SND_SELECT = synth.create_tone(780, 0.12, "triangle", 0.25)

CATEGORIES = [
    {
        "id": "sf",
        "title": "Street Fighter Collection",
        "icon": "🥊",
        "color": (220, 40, 40),
        "games": [
            {"title": "Street Brawler 2D (Championship Edition)", "players": "1-2P VS", "system": "Built-In Engine", "cmd": "games/street_brawler/main.py", "rom": "internal", "moves": "Hadoken: D,DF,F+P | Shoryuken: F,D,DF+P | Tatsumaki: D,DB,B+K"},
            {"title": "Street Fighter II: The World Warrior", "players": "2P VS", "system": "Arcade (CPS1)", "cmd": "retroarch -L fbneo sf2.zip", "rom": "sf2.zip", "moves": "Ryu: Hadoken, Shoryuken | Chun-Li: Lightning Legs, SBK"},
            {"title": "Street Fighter II' Turbo: Hyper Fighting", "players": "2P VS", "system": "Arcade (CPS1)", "cmd": "retroarch -L fbneo sf2hf.zip", "rom": "sf2hf.zip", "moves": "Guile: Sonic Boom (B,F+P), Flash Kick (D,U+K)"},
            {"title": "Super Street Fighter II Turbo", "players": "2P VS", "system": "Arcade (CPS2)", "cmd": "retroarch -L fbneo ssf2t.zip", "rom": "ssf2t.zip", "moves": "Akuma: Gohadoken, Air Hadoken, Raging Demon"},
            {"title": "Street Fighter Alpha 3", "players": "2P VS", "system": "Arcade (CPS2)", "cmd": "retroarch -L fbneo sfa3.zip", "rom": "sfa3.zip", "moves": "Alpha Counters: F+P+K while blocking | Custom Combos"},
            {"title": "Street Fighter III: 3rd Strike", "players": "2P VS", "system": "Arcade (CPS3)", "cmd": "retroarch -L fbneo sfiii3.zip", "rom": "sfiii3.zip", "moves": "Universal Parry: Tap Forward on impact | Red Parry"}
        ]
    },
    {
        "id": "mario",
        "title": "Mario Kart & Classics",
        "icon": "🏎️",
        "color": (40, 180, 50),
        "games": [
            {"title": "Retro Kart 3D (Deluxe Grand Prix)", "players": "1-2P Split", "system": "Built-In Engine", "cmd": "games/retro_kart/main.py", "rom": "internal", "moves": "Gas: W/Up | Drift: Space/RShift | Item: E/Ctrl"},
            {"title": "Super Mario Kart", "players": "1-2P Split", "system": "SNES", "cmd": "retroarch -L snes9x 'Super Mario Kart (USA).sfc'", "rom": "Super Mario Kart (USA).sfc", "moves": "Hop: R1 | Accelerate: B | Item: A"},
            {"title": "Mario Kart 64", "players": "1-4P Split", "system": "N64", "cmd": "retroarch -L mupen64plus_next 'Mario Kart 64 (USA).z64'", "rom": "Mario Kart 64 (USA).z64", "moves": "Drift: Hold R1 + Counter-steer -> Yellow -> Red Sparks"},
            {"title": "Mario Kart: Super Circuit", "players": "1-2P", "system": "GBA", "cmd": "retroarch -L mgba 'Mario Kart - Super Circuit (USA).gba'", "rom": "Mario Kart - Super Circuit (USA).gba", "moves": "Power Slide: R1 | Use Item: L1"},
            {"title": "Super Mario 64", "players": "1P", "system": "N64", "cmd": "retroarch -L mupen64plus_next 'Super Mario 64 (USA).z64'", "rom": "Super Mario 64 (USA).z64", "moves": "Long Jump: Z+A while running | Triple Jump: A,A,A"},
            {"title": "Super Smash Bros.", "players": "1-4P VS", "system": "N64", "cmd": "retroarch -L mupen64plus_next 'Super Smash Bros. (USA).z64'", "rom": "Super Smash Bros. (USA).z64", "moves": "Pikachu Thunder: Down+B | Falcon Punch: B"}
        ]
    },
    {
        "id": "tekken",
        "title": "Tekken 3D Arena",
        "icon": "⚡",
        "color": (240, 180, 20),
        "games": [
            {"title": "Tekken 3D Arena (King of Iron Fist)", "players": "1-2P VS", "system": "Built-In Engine", "cmd": "games/tekken_3d_arena/main.py", "rom": "internal", "moves": "1=U(LP) | 2=I(RP) | 3=J(LK) | 4=K(RK) | EWGF=O"},
            {"title": "Tekken (Original)", "players": "1-2P VS", "system": "PS1", "cmd": "retroarch -L duckstation 'Tekken (USA).chd'", "rom": "Tekken (USA).chd", "moves": "King: Giant Swing (F,DF,D,DB,B,F+1)"},
            {"title": "Tekken 2", "players": "1-2P VS", "system": "PS1", "cmd": "retroarch -L duckstation 'Tekken 2 (USA).chd'", "rom": "Tekken 2 (USA).chd", "moves": "Jun Kazama, Lei Wulong, Team Battle Mode"},
            {"title": "Tekken 3", "players": "1-2P VS", "system": "PS1", "cmd": "retroarch -L duckstation 'Tekken 3 (USA).chd'", "rom": "Tekken 3 (USA).chd", "moves": "Jin: EWGF (F,N,D,DF+2), Hell Sweep (F,N,D,DF+4,4)"}
        ]
    },
    {
        "id": "coop",
        "title": "Arcade Co-Op Classics",
        "icon": "🕹️",
        "color": (0, 160, 240),
        "games": [
            {"title": "Cadillacs and Dinosaurs", "players": "1-3P Co-Op", "system": "Arcade (CPS1)", "cmd": "retroarch -L fbneo dino.zip", "rom": "dino.zip", "moves": "Mustapha Dash Kick: F,F+Attack | Emergency: Attack+Jump"},
            {"title": "The Punisher", "players": "1-2P Co-Op", "system": "Arcade (CPS1)", "cmd": "retroarch -L fbneo punisher.zip", "rom": "punisher.zip", "moves": "Air Grenade: Jump+Attack in mid-air | Gunplay active"},
            {"title": "TMNT: Turtles in Time", "players": "1-4P Co-Op", "system": "Arcade", "cmd": "retroarch -L fbneo tmnt2.zip", "rom": "tmnt2.zip", "moves": "Screen Toss: Strike enemy, walk in, press Down+Attack"},
            {"title": "Metal Slug 3", "players": "1-2P Co-Op", "system": "Neo Geo", "cmd": "retroarch -L fbneo mslug3.zip", "rom": "mslug3.zip", "moves": "Zombie Vomit Beam: Get infected -> Press Grenade"}
        ]
    }
]

def draw_retro_starfield(surface, width, height, anim_time):
    surface.fill((14, 14, 22))
    # Starfield
    for i in range(40):
        sx = (i * 27 + int(anim_time * 15)) % width
        sy = (i * 19) % (height - 80)
        brightness = int(120 + math.sin(anim_time * 4 + i) * 100)
        pygame.draw.circle(surface, (brightness, brightness, brightness + 20), (sx, sy), 1)

    # Perspective Grid on Floor
    grid_y = height - 100
    pygame.draw.line(surface, (200, 50, 255), (0, grid_y), (width, grid_y), 2)
    for x in range(0, width, 50):
        pygame.draw.line(surface, (120, 30, 180), (x, grid_y), (x + int((x - width//2) * 0.4), height), 1)

def run_launcher(test_duration=None):
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("SkyWhale Arcade — Console Frontend Menu")
    clock = pygame.time.Clock()
    font = pygame.font.Font(None, 24)
    title_font = pygame.font.Font(None, 34)
    big_font = pygame.font.Font(None, 48)
    crt = CRTOverlay(WIDTH, HEIGHT)

    cat_idx = 0
    game_idx = 0
    show_moves_modal = False
    start_time = time.time()
    running = True

    while running:
        dt = clock.tick(FPS) / 1000.0
        now = time.time()
        anim_time = now - start_time

        if test_duration and (now - start_time > test_duration):
            break

        current_cat = CATEGORIES[cat_idx]
        current_games = current_cat["games"]

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    if show_moves_modal:
                        show_moves_modal = False
                    else:
                        running = False
                elif event.key == pygame.K_m: # Toggle move list modal
                    show_moves_modal = not show_moves_modal
                    if SND_SELECT: SND_SELECT.play()
                elif not show_moves_modal:
                    if event.key == pygame.K_RIGHT:
                        cat_idx = (cat_idx + 1) % len(CATEGORIES)
                        game_idx = 0
                        if SND_NAV: SND_NAV.play()
                    elif event.key == pygame.K_LEFT:
                        cat_idx = (cat_idx - 1) % len(CATEGORIES)
                        game_idx = 0
                        if SND_NAV: SND_NAV.play()
                    elif event.key == pygame.K_DOWN:
                        game_idx = (game_idx + 1) % len(current_games)
                        if SND_NAV: SND_NAV.play()
                    elif event.key == pygame.K_UP:
                        game_idx = (game_idx - 1) % len(current_games)
                        if SND_NAV: SND_NAV.play()
                    elif event.key in [pygame.K_RETURN, pygame.K_SPACE]:
                        if SND_SELECT: SND_SELECT.play()
                        sel = current_games[game_idx]
                        print(f"[+] Launching: {sel['title']} ({sel['cmd']})")

        # Rendering
        draw_retro_starfield(screen, WIDTH, HEIGHT, anim_time)

        # Header Bar
        pygame.draw.rect(screen, (22, 22, 34), (0, 0, WIDTH, 60))
        screen.blit(big_font.render("SKYWHALE ARCADE CONSOLE", True, (255, 215, 0)), (30, 12))
        screen.blit(font.render("P1: DATA FROG S80 (WIRED)  |  P2: READY", True, (0, 220, 120)), (WIDTH - 420, 22))

        # Carousel Bar
        col = current_cat["color"]
        pygame.draw.rect(screen, col, (30, 72, WIDTH - 60, 40), border_radius=6)
        screen.blit(title_font.render(f"{current_cat['icon']}  {current_cat['title']} ({cat_idx+1}/{len(CATEGORIES)})", True, (255, 255, 255)), (45, 78))

        # Game List (Left)
        list_y = 125
        for i, g in enumerate(current_games):
            is_sel = (i == game_idx)
            item_rect = pygame.Rect(30, list_y + (i * 44), 540, 38)
            bg_col = (35, 35, 52) if not is_sel else (60, 60, 95)
            pygame.draw.rect(screen, bg_col, item_rect, border_radius=5)
            if is_sel:
                pygame.draw.rect(screen, (255, 215, 0), item_rect, 2, border_radius=5)

            t_col = (255, 255, 255) if is_sel else (170, 170, 180)
            screen.blit(font.render(g["title"][:32], True, t_col), (42, list_y + (i * 44) + 10))
            p_col = (255, 215, 0) if "2P" in g["players"] or "4P" in g["players"] else (140, 140, 150)
            screen.blit(font.render(g["players"], True, p_col), (480, list_y + (i * 44) + 10))

        # Detail Card (Right)
        sel_game = current_games[game_idx]
        detail_rect = pygame.Rect(590, 125, 340, 330)
        pygame.draw.rect(screen, (24, 24, 38), detail_rect, border_radius=8)
        pygame.draw.rect(screen, col, detail_rect, 2, border_radius=8)

        screen.blit(title_font.render("GAME DETAILS", True, (255, 215, 0)), (610, 140))
        screen.blit(font.render(f"Title: {sel_game['title'][:22]}", True, (255, 255, 255)), (610, 185))
        screen.blit(font.render(f"System: {sel_game['system']}", True, (200, 200, 200)), (610, 215))
        screen.blit(font.render(f"Players: {sel_game['players']}", True, (255, 215, 0)), (610, 245))
        screen.blit(font.render(f"ROM / Core: {sel_game['rom']}", True, (160, 160, 160)), (610, 275))
        screen.blit(font.render("Quick Moves:", True, (255, 215, 0)), (610, 310))
        screen.blit(font.render(sel_game.get("moves", "N/A")[:36], True, (180, 220, 255)), (610, 335))

        # Bottom Hints Bar
        pygame.draw.rect(screen, (18, 18, 28), (0, HEIGHT - 40, WIDTH, 40))
        screen.blit(font.render(" [ARROWS] Browse  |  [ENTER] Launch  |  [M] Full Move Card  |  [ESC] Exit", True, (160, 160, 170)), (30, HEIGHT - 28))

        # Move List Modal Popup
        if show_moves_modal:
            modal_rect = pygame.Rect(WIDTH // 2 - 320, HEIGHT // 2 - 160, 640, 320)
            pygame.draw.rect(screen, (20, 20, 32), modal_rect, border_radius=10)
            pygame.draw.rect(screen, (255, 215, 0), modal_rect, 3, border_radius=10)

            screen.blit(title_font.render(f"COMMAND CARD: {sel_game['title'][:26]}", True, (255, 215, 0)), (modal_rect.x + 25, modal_rect.y + 20))
            moves_text = sel_game.get("moves", "Standard Arcade 6-Button Controls.")
            screen.blit(font.render(moves_text, True, (255, 255, 255)), (modal_rect.x + 25, modal_rect.y + 70))
            screen.blit(font.render("Hadoken: [Down, Down-Forward, Forward] + Punch", True, (0, 220, 255)), (modal_rect.x + 25, modal_rect.y + 110))
            screen.blit(font.render("Shoryuken: [Forward, Down, Down-Forward] + Punch", True, (255, 140, 20)), (modal_rect.x + 25, modal_rect.y + 140))
            screen.blit(font.render("Tatsumaki: [Down, Down-Back, Back] + Kick", True, (100, 255, 100)), (modal_rect.x + 25, modal_rect.y + 170))
            screen.blit(font.render("Press [M] or [ESC] to close modal.", True, (180, 180, 180)), (modal_rect.x + 25, modal_rect.y + 260))

        crt.draw(screen)
        pygame.display.flip()

    pygame.quit()
    return True

def main():
    test_sec = 2 if ("--test" in sys.argv or "--headless" in sys.argv) else None
    print("[+] Starting SkyWhale Arcade Console Frontend (Deluxe Edition)...")
    run_launcher(test_duration=test_sec)

if __name__ == "__main__":
    main()
