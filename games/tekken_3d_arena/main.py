#!/usr/bin/env python3
"""
SkyWhale Arcade — Tekken 3D Arena (King of Iron Fist Tribute Engine)
Features 4-Limb Combat System (1=LP, 2=RP, 3=LK, 4=RK), 3D Sidestepping,
Electric Wind God Fist (EWGF), Juggle Combos, Ground Bounces, and 2-Player Versus.
"""

import os
import sys
import time
import math

# Headless fallback if running in terminal without active display
if "--headless" in sys.argv or "--test" in sys.argv or (not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY")):
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from games.common.fx_engine import ParticleSystem, CRTOverlay

pygame.init()
pygame.font.init()

WIDTH, HEIGHT = 960, 540
FPS = 60

class TekkenFighter:
    def __init__(self, player_id, x, z, name="Jin Kazama", color=(30, 30, 40)):
        self.player_id = player_id
        self.x = x # Left/Right (2D plane)
        self.z = z # Depth (3D Sidestep axis: -100 to 100)
        self.y = 0.0 # Vertical Height (0 = grounded)
        self.vy = 0.0
        self.facing = 1 if player_id == 1 else -1
        self.name = name
        self.color = color

        # Health & State
        self.max_hp = 120
        self.hp = 120
        self.state = "idle" # idle, walk, sidestep, attack, juggle, knockdown, block
        self.state_timer = 0
        self.is_juggleable = False
        self.juggle_height = 0.0

        # Input & Combos
        self.attack_limb = None
        self.attack_has_hit = False
        self.attack_damage = 0
        self.is_electric = False

    def execute_4limb_attack(self, limb, is_launcher=False):
        if self.state in ["juggle", "knockdown"]:
            return

        self.state = f"attack_{limb}"
        self.attack_limb = limb
        self.attack_has_hit = False

        if is_launcher or limb == "EWGF":
            self.state_timer = 24
            self.attack_damage = 25
            self.is_electric = True
        elif limb == "1": # Left Jab
            self.state_timer = 12; self.attack_damage = 8; self.is_electric = False
        elif limb == "2": # Right Straight
            self.state_timer = 15; self.attack_damage = 12; self.is_electric = False
        elif limb == "3": # Left Mid Kick
            self.state_timer = 18; self.attack_damage = 14; self.is_electric = False
        elif limb == "4": # Right High Kick / Sweep
            self.state_timer = 22; self.attack_damage = 18; self.is_electric = False

    def update(self, opponent, fx):
        # 3D Depth alignment
        if self.state in ["idle", "walk"]:
            self.facing = 1 if self.x < opponent.x else -1

        # Juggle Physics & Gravity
        if self.y > 0 or self.vy != 0:
            self.vy -= 0.85 # Gravity
            self.y += self.vy
            if self.y <= 0:
                self.y = 0
                self.vy = 0
                if self.state == "juggle":
                    self.state = "knockdown"
                    self.state_timer = 25
                    fx.emit_dust(self.x, 380, count=10)

        # Sidestep decay
        if self.state == "sidestep":
            self.state_timer -= 1
            if self.state_timer <= 0:
                self.state = "idle"

        # State Timers
        if self.state_timer > 0:
            self.state_timer -= 1
            if self.state_timer == 0 and self.y == 0:
                self.state = "idle"
                self.is_electric = False

    def take_hit(self, damage, is_launcher, fx):
        self.hp -= damage
        if is_launcher or self.y > 0:
            self.state = "juggle"
            self.vy = 12.0 # Launch into the air for juggle combos
            self.y = 10.0
            fx.emit_spark(self.x, 380 - int(self.y), (0, 180, 255), count=18, speed=8.0)
        else:
            self.state = "hitstun"
            self.state_timer = 16
            fx.emit_spark(self.x, 380, (255, 215, 0), count=12)

        self.hp = max(0, self.hp)

    def draw_3d_projected(self, surface, anim_time):
        # Project 3D (X, Z, Y) onto 2D isometric plane
        scale = 1.0 + (self.z * 0.002) # Perspective depth scaling
        screen_x = int(self.x)
        screen_y = int(380 + (self.z * 0.3) - self.y)

        # 3D Shadow on Arena Floor
        shadow_w = int(60 * scale)
        pygame.draw.ellipse(surface, (15, 15, 20), (screen_x - shadow_w // 2, int(380 + (self.z * 0.3) - 8), shadow_w, 16))

        # 3D Fighter Skeleton & Mesh
        body_h = int(120 * scale)
        body_w = int(46 * scale)

        # Electric Lightning on EWGF
        if self.is_electric:
            for _ in range(3):
                lx = screen_x + (self.facing * int(30 * scale))
                pygame.draw.circle(surface, (0, 210, 255), (lx, screen_y - int(body_h * 0.5)), int(18 * scale), 2)

        # Torso & Legs
        pygame.draw.rect(surface, self.color, (screen_x - body_w // 2, screen_y - body_h, body_w, body_h), border_radius=6)
        # Head
        pygame.draw.circle(surface, (240, 200, 160), (screen_x, screen_y - body_h - int(12 * scale)), int(14 * scale))
        
        # Extended Limb for Attack
        if "attack" in self.state:
            reach = int(55 * scale * self.facing)
            pygame.draw.rect(surface, (255, 220, 120), (screen_x, screen_y - int(body_h * 0.65), reach, int(16 * scale)), border_radius=4)

def draw_temple_arena_floor(surface, width, height):
    """Renders 3D checkerboard stone tiles fading into the distance."""
    surface.fill((20, 20, 28))
    # Distant mist & wall
    pygame.draw.rect(surface, (35, 35, 48), (0, 0, width, 320))
    pygame.draw.line(surface, (180, 140, 40), (0, 320), (width, 320), 4)

    # 3D Isometric Tile Grid
    for row in range(12):
        y = 320 + (row * 18)
        color = (50, 50, 65) if row % 2 == 0 else (40, 40, 55)
        pygame.draw.rect(surface, color, (0, y, width, 18))
        for col in range(0, width, 80):
            pygame.draw.line(surface, (25, 25, 35), (col + (row * 8), y), (col + ((row + 1) * 8), y + 18), 1)

def run_tekken_game(mode="2P", test_duration=None):
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("SkyWhale Arcade — Tekken 3D Arena (King of Iron Fist Tribute)")
    clock = pygame.time.Clock()
    font = pygame.font.Font(None, 24)
    big_font = pygame.font.Font(None, 48)

    p1 = TekkenFighter(1, 280, 0, name="Jin Kazama", color=(40, 40, 55))
    p2 = TekkenFighter(2, 680, 0, name="Paul Phoenix", color=(210, 40, 30))
    fx = ParticleSystem()
    crt = CRTOverlay(WIDTH, HEIGHT)

    start_time = time.time()
    running = True

    while running:
        dt = clock.tick(FPS) / 1000.0
        now = time.time()

        if test_duration and (now - start_time > test_duration):
            break

        for event in pygame.event.get():
            if event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE):
                running = False
            elif event.type == pygame.KEYDOWN:
                # Player 1: 4 Limbs (U=1/LP, I=2/RP, J=3/LK, K=4/RK, O=EWGF)
                if event.key == pygame.K_u: p1.execute_4limb_attack("1")
                elif event.key == pygame.K_i: p1.execute_4limb_attack("2")
                elif event.key == pygame.K_j: p1.execute_4limb_attack("3")
                elif event.key == pygame.K_k: p1.execute_4limb_attack("4")
                elif event.key == pygame.K_o: p1.execute_4limb_attack("EWGF", is_launcher=True)

                # Player 2: 4 Limbs
                if mode == "2P":
                    if event.key == pygame.K_KP4 or event.key == pygame.K_1: p2.execute_4limb_attack("1")
                    elif event.key == pygame.K_KP5 or event.key == pygame.K_2: p2.execute_4limb_attack("2")
                    elif event.key == pygame.K_KP1 or event.key == pygame.K_4: p2.execute_4limb_attack("3")
                    elif event.key == pygame.K_KP2 or event.key == pygame.K_5: p2.execute_4limb_attack("4")

        # 3D Movement
        keys = pygame.key.get_pressed()
        if p1.state == "idle":
            if keys[pygame.K_d]: p1.x += 4.5
            elif keys[pygame.K_a]: p1.x -= 4.5
            if keys[pygame.K_w]: p1.z = max(-80, p1.z - 3.5); p1.state = "sidestep"; p1.state_timer = 12
            elif keys[pygame.K_s]: p1.z = min(80, p1.z + 3.5); p1.state = "sidestep"; p1.state_timer = 12

        if mode == "2P" and p2.state == "idle":
            if keys[pygame.K_RIGHT]: p2.x += 4.5
            elif keys[pygame.K_LEFT]: p2.x -= 4.5
            if keys[pygame.K_UP]: p2.z = max(-80, p2.z - 3.5); p2.state = "sidestep"; p2.state_timer = 12
            elif keys[pygame.K_DOWN]: p2.z = min(80, p2.z + 3.5); p2.state = "sidestep"; p2.state_timer = 12

        # Update Entities
        p1.update(p2, fx)
        p2.update(p1, fx)
        fx.update(dt)

        # Hit Detection (Checking X and 3D Z alignment)
        dist_x = abs(p1.x - p2.x)
        dist_z = abs(p1.z - p2.z)

        if "attack" in p1.state and not p1.attack_has_hit and dist_x < 90 and dist_z < 35:
            p2.take_hit(p1.attack_damage, p1.is_electric, fx)
            p1.attack_has_hit = True

        if "attack" in p2.state and not p2.attack_has_hit and dist_x < 90 and dist_z < 35:
            p1.take_hit(p2.attack_damage, p2.is_electric, fx)
            p2.attack_has_hit = True

        # Render Scene
        draw_temple_arena_floor(screen, WIDTH, HEIGHT)
        p1.draw_3d_projected(screen, now - start_time)
        p2.draw_3d_projected(screen, now - start_time)
        fx.draw(screen)

        # Health Bars
        pygame.draw.rect(screen, (30, 30, 40), (40, 25, 380, 24), border_radius=4)
        pygame.draw.rect(screen, (220, 40, 40), (40, 25, int(380 * (p1.hp / 120)), 24), border_radius=4)
        pygame.draw.rect(screen, (255, 215, 0), (40, 25, int(380 * (p1.hp / 120)), 6), border_radius=4)

        pygame.draw.rect(screen, (30, 30, 40), (WIDTH - 420, 25, 380, 24), border_radius=4)
        hp2_w = int(380 * (p2.hp / 120))
        pygame.draw.rect(screen, (220, 40, 40), (WIDTH - 420 + (380 - hp2_w), 25, hp2_w, 24), border_radius=4)
        pygame.draw.rect(screen, (255, 215, 0), (WIDTH - 420 + (380 - hp2_w), 25, hp2_w, 6), border_radius=4)

        screen.blit(font.render(p1.name.upper(), True, (255, 255, 255)), (40, 54))
        screen.blit(font.render(p2.name.upper(), True, (255, 255, 255)), (WIDTH - 420, 54))

        crt.draw(screen)
        pygame.display.flip()

    pygame.quit()
    return True

def main():
    mode = "1P" if "--1p" in sys.argv else "2P"
    test_sec = 2 if ("--test" in sys.argv or "--headless" in sys.argv) else None
    print(f"[+] Starting SkyWhale Tekken 3D Arena ({mode} Mode)...")
    run_tekken_game(mode=mode, test_duration=test_sec)

if __name__ == "__main__":
    main()
