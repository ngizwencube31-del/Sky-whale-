#!/usr/bin/env python3
"""
SkyWhale Arcade — Retro Kart 3D: Deluxe Grand Prix Edition
Features: Mode-7 Track Engine, 8-Kart Grid AI, Power Slide Drifting, Mini-Turbos,
Active Item Boxes (? Blocks), Red/Green Shells, Bananas, Super Stars, Coins, and Sound Synthesis.
"""

import os
import sys
import time
import math
import random

if "--headless" in sys.argv or "--test" in sys.argv or (not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY")):
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from games.common.fx_engine import ParticleSystem, CRTOverlay
from games.common.audio_synth import ArcadeAudioSynth

pygame.init()
pygame.font.init()

WIDTH, HEIGHT = 960, 540
FPS = 60

# Synthesize Sound Effects
synth = ArcadeAudioSynth()
SND_ITEM = synth.create_tone(880, 0.12, "triangle", 0.35)
SND_BOOST = synth.create_tone(420, 0.35, "noise", 0.45)
SND_SLIP = synth.create_tone(220, 0.25, "square", 0.4, pitch_decay=0.5)
SND_COIN = synth.create_tone(987, 0.08, "sine", 0.3)

class TrackItem:
    def __init__(self, item_type, dist, offset):
        self.item_type = item_type # "box", "banana", "coin"
        self.dist = dist
        self.offset = offset
        self.active = True

class ProjectileShell:
    def __init__(self, shell_type, dist, offset, direction=1):
        self.shell_type = shell_type # "green", "red"
        self.dist = dist
        self.offset = offset
        self.speed = 520.0 * direction
        self.active = True

class Kart:
    def __init__(self, kart_id, name, color, is_player=False, player_num=1):
        self.kart_id = kart_id
        self.name = name
        self.color = color
        self.is_player = is_player
        self.player_num = player_num

        self.x = 0.0
        self.track_offset = -0.5 + (kart_id * 0.15)
        self.speed = 0.0
        self.base_max_speed = 330.0
        self.accel = 135.0
        self.coins = 0

        # Drifting & Turbo
        self.is_drifting = False
        self.drift_charge = 0.0
        self.mini_turbo_boost = 0.0

        # Items
        self.held_item = None # "RedShell", "GreenShell", "Banana", "Star", "Mushroom"
        self.star_timer = 0.0
        self.spin_timer = 0.0

        # Laps & Rank
        self.current_lap = 1
        self.lap_distance = 4200.0
        self.total_progress = 0.0
        self.rank = kart_id + 1

    def update(self, dt, track_curve, player_steer=0.0, player_gas=0.0, player_drift=False, fx=None):
        if self.spin_timer > 0:
            self.spin_timer -= dt
            self.speed = max(0, self.speed - 320 * dt)
            if fx: fx.emit_dust(WIDTH // 2, HEIGHT - 70, count=4)
            return

        top_spd = self.base_max_speed * (1.0 + (self.coins * 0.02))
        if self.star_timer > 0:
            self.star_timer -= dt
            top_spd *= 1.35

        if self.mini_turbo_boost > 0:
            self.mini_turbo_boost -= dt
            top_spd += 85.0

        if self.is_player:
            if player_gas > 0:
                self.speed = min(top_spd, self.speed + self.accel * dt)
            elif player_gas < 0:
                self.speed = max(-70.0, self.speed - 220 * dt)
            else:
                self.speed = max(0, self.speed - 65 * dt)

            self.is_drifting = player_drift and abs(self.speed) > 110
            steer_mult = 1.45 if not self.is_drifting else 2.15
            self.track_offset += player_steer * steer_mult * dt

            if self.is_drifting and abs(player_steer) > 0.1:
                self.drift_charge = min(100.0, self.drift_charge + 50 * dt)
                if fx: fx.emit_spark(WIDTH // 2 + (25 if player_steer > 0 else -25), HEIGHT - 70, (255, 220, 50), count=2)
            else:
                if self.drift_charge >= 75.0:
                    self.mini_turbo_boost = 1.3
                    if SND_BOOST: SND_BOOST.play()
                self.drift_charge = 0.0
        else: # CPU Driver AI
            self.speed = min(top_spd * 0.94, self.speed + self.accel * 0.85 * dt)
            target_offset = math.sin(self.x * 0.004 + self.kart_id) * 0.65
            self.track_offset += (target_offset - self.track_offset) * 1.3 * dt

        # Centrifugal drift on curves
        if abs(self.speed) > 60:
            self.track_offset -= track_curve * (self.speed / self.base_max_speed) * 0.85 * dt

        # Off-road grass slowdown
        if abs(self.track_offset) > 1.15 and self.star_timer <= 0:
            self.speed = max(60.0, self.speed - 260 * dt)

        self.x += self.speed * dt
        self.total_progress = (self.current_lap - 1) * self.lap_distance + (self.x % self.lap_distance)
        if self.x >= self.current_lap * self.lap_distance:
            self.current_lap += 1

class DeluxeRetroKart:
    def __init__(self, mode="1P"):
        self.mode = mode
        self.karts = [
            Kart(0, "Mario", (220, 30, 30), is_player=True, player_num=1),
            Kart(1, "Luigi", (30, 180, 50), is_player=(mode == "2P"), player_num=2),
            Kart(2, "Peach", (255, 130, 180)),
            Kart(3, "Toad", (50, 100, 240)),
            Kart(4, "Yoshi", (100, 220, 60)),
            Kart(5, "Bowser", (240, 160, 20)),
            Kart(6, "Donkey Kong", (150, 75, 0)),
            Kart(7, "Wario", (240, 230, 20)),
        ]
        self.track_items = [
            TrackItem("box", 600, -0.4), TrackItem("box", 600, 0.4),
            TrackItem("coin", 1200, 0.0), TrackItem("coin", 1250, 0.0),
            TrackItem("box", 2100, -0.3), TrackItem("box", 2100, 0.3),
            TrackItem("coin", 3200, -0.5), TrackItem("coin", 3250, 0.5)
        ]
        self.shells = []

    def get_track_curve_at(self, dist):
        seg = int(dist / 520.0) % 8
        curves = [0.0, 0.9, -0.7, 1.3, 0.0, -1.1, 0.6, -0.9]
        return curves[seg]

    def use_item(self, kart):
        if not kart.held_item:
            return
        item = kart.held_item
        kart.held_item = None

        if item == "Mushroom":
            kart.mini_turbo_boost = 2.0
            if SND_BOOST: SND_BOOST.play()
        elif item == "Star":
            kart.star_timer = 8.0
            if SND_BOOST: SND_BOOST.play()
        elif item == "Banana":
            self.track_items.append(TrackItem("banana", kart.x - 40, kart.track_offset))
            if SND_ITEM: SND_ITEM.play()
        elif item == "GreenShell":
            self.shells.append(ProjectileShell("green", kart.x + 30, kart.track_offset, direction=1))
            if SND_ITEM: SND_ITEM.play()
        elif item == "RedShell":
            self.shells.append(ProjectileShell("red", kart.x + 30, kart.track_offset, direction=1))
            if SND_ITEM: SND_ITEM.play()

    def render_mode7_track(self, surface, kart, viewport_rect, anim_time):
        vx, vy, vw, vh = viewport_rect
        horizon_y = vy + int(vh * 0.46)

        # Sky & Distant Parallax Mountains
        pygame.draw.rect(surface, (95, 175, 250), (vx, vy, vw, horizon_y - vy))
        pygame.draw.polygon(surface, (50, 130, 40), [(vx + int(vw * 0.1), horizon_y), (vx + int(vw * 0.3), horizon_y - 60), (vx + int(vw * 0.5), horizon_y)])
        pygame.draw.polygon(surface, (40, 115, 35), [(vx + int(vw * 0.6), horizon_y), (vx + int(vw * 0.8), horizon_y - 75), (vx + int(vw * 1.0), horizon_y)])

        # Mode-7 Scanline Projection
        curve = self.get_track_curve_at(kart.x)
        for y in range(horizon_y, vy + vh, 2):
            scan_depth = float(y - horizon_y) / max(1, (vy + vh - horizon_y))
            road_w = vw * (0.16 + (scan_depth ** 1.85) * 0.84)
            road_center = vx + (vw * 0.5) + (kart.track_offset * road_w * -0.5) + (curve * (1.0 - scan_depth) * 130)

            # Grass
            grass_col = (45, 185, 45) if (int(kart.x * 0.08 + y * 0.15) % 2 == 0) else (35, 155, 35)
            pygame.draw.rect(surface, grass_col, (vx, y, vw, 2))

            # Curbs
            curb_w = road_w * 0.075
            curb_col = (240, 35, 35) if (int(kart.x * 0.04 + y * 0.1) % 2 == 0) else (240, 240, 240)
            pygame.draw.rect(surface, curb_col, (road_center - (road_w / 2) - curb_w, y, curb_w, 2))
            pygame.draw.rect(surface, curb_col, (road_center + (road_w / 2), y, curb_w, 2))

            # Asphalt
            road_col = (72, 72, 82) if (int(kart.x * 0.04 + y * 0.1) % 2 == 0) else (62, 62, 72)
            pygame.draw.rect(surface, road_col, (road_center - (road_w / 2), y, road_w, 2))

        # Render Kart Sprite
        kart_y = vy + vh - 95
        kart_x = vx + (vw * 0.5)
        body_col = (random.randint(120, 255), random.randint(120, 255), random.randint(120, 255)) if kart.star_timer > 0 else kart.color

        pygame.draw.rect(surface, body_col, (kart_x - 24, kart_y - 20, 48, 36), border_radius=6)
        pygame.draw.rect(surface, (20, 20, 20), (kart_x - 32, kart_y - 14, 10, 26), border_radius=3)
        pygame.draw.rect(surface, (20, 20, 20), (kart_x + 22, kart_y - 14, 10, 26), border_radius=3)
        pygame.draw.circle(surface, kart.color, (int(kart_x), int(kart_y - 14)), 13)

        # Drift Sparks
        if kart.is_drifting and kart.drift_charge > 25:
            spk_col = (255, 225, 40) if kart.drift_charge < 75 else (255, 40, 40)
            pygame.draw.circle(surface, spk_col, (int(kart_x - 30), int(kart_y + 12)), 7)
            pygame.draw.circle(surface, spk_col, (int(kart_x + 30), int(kart_y + 12)), 7)

def run_grand_prix(mode="1P", test_duration=None):
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("SkyWhale Arcade — Retro Kart 3D (Deluxe Grand Prix)")
    clock = pygame.time.Clock()
    font = pygame.font.Font(None, 26)
    big_font = pygame.font.Font(None, 52)

    game = DeluxeRetroKart(mode=mode)
    fx = ParticleSystem()
    crt = CRTOverlay(WIDTH, HEIGHT)

    start_time = time.time()
    running = True

    while running:
        dt = clock.tick(FPS) / 1000.0
        now = time.time()
        anim_time = now - start_time

        if test_duration and (now - start_time > test_duration):
            break

        for event in pygame.event.get():
            if event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE):
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key in [pygame.K_e, pygame.K_LCTRL]:
                    game.use_item(game.karts[0])
                if mode == "2P" and event.key in [pygame.K_RCTRL, pygame.K_KP0]:
                    game.use_item(game.karts[1])

        keys = pygame.key.get_pressed()

        # Update Player 1
        p1 = game.karts[0]
        p1_steer = (-1.0 if keys[pygame.K_a] or keys[pygame.K_LEFT] else 0.0) + (1.0 if keys[pygame.K_d] or keys[pygame.K_RIGHT] else 0.0)
        p1_gas = (1.0 if keys[pygame.K_w] or keys[pygame.K_UP] else 0.0) - (1.0 if keys[pygame.K_s] or keys[pygame.K_DOWN] else 0.0)
        p1_drift = keys[pygame.K_SPACE] or keys[pygame.K_RSHIFT]
        p1.update(dt, game.get_track_curve_at(p1.x), p1_steer, p1_gas, p1_drift, fx)

        # Update Other Karts
        for k in game.karts[1:]:
            k.update(dt, game.get_track_curve_at(k.x))

        # Check Item Box Collisions
        for item in game.track_items:
            if item.active and abs(p1.x - item.dist) < 40 and abs(p1.track_offset - item.offset) < 0.35:
                if item.item_type == "box" and not p1.held_item:
                    p1.held_item = random.choice(["RedShell", "GreenShell", "Banana", "Star", "Mushroom"])
                    item.active = False
                    if SND_ITEM: SND_ITEM.play()
                elif item.item_type == "coin":
                    p1.coins = min(10, p1.coins + 1)
                    item.active = False
                    if SND_COIN: SND_COIN.play()
                elif item.item_type == "banana":
                    p1.spin_timer = 1.2
                    item.active = False
                    if SND_SLIP: SND_SLIP.play()

        # Update Rankings
        sorted_karts = sorted(game.karts, key=lambda k: k.total_progress, reverse=True)
        for idx, k in enumerate(sorted_karts):
            k.rank = idx + 1

        fx.update(dt)

        # Render Scene
        screen.fill((0, 0, 0))
        if mode == "1P":
            game.render_mode7_track(screen, p1, (0, 0, WIDTH, HEIGHT), anim_time)
            # HUD
            screen.blit(font.render(f"LAP: {min(3, p1.current_lap)} / 3", True, (255, 255, 255)), (30, 25))
            screen.blit(font.render(f"SPEED: {int(p1.speed)} MPH", True, (255, 255, 255)), (30, 58))
            screen.blit(font.render(f"COINS: {p1.coins}/10", True, (255, 215, 0)), (30, 91))
            
            # Item Box Slot
            pygame.draw.rect(screen, (30, 30, 42), (WIDTH // 2 - 35, 20, 70, 70), border_radius=8)
            pygame.draw.rect(screen, (255, 215, 0), (WIDTH // 2 - 35, 20, 70, 70), 3, border_radius=8)
            if p1.held_item:
                screen.blit(font.render(p1.held_item[:4].upper(), True, (255, 230, 50)), (WIDTH // 2 - 25, 45))
            else:
                screen.blit(big_font.render("?", True, (200, 200, 220)), (WIDTH // 2 - 12, 32))

            screen.blit(big_font.render(f"POS: {p1.rank}/8", True, (255, 215, 0)), (WIDTH - 210, 25))
        else: # 2P Split Screen
            p2 = game.karts[1]
            game.render_mode7_track(screen, p1, (0, 0, WIDTH, HEIGHT // 2 - 2), anim_time)
            game.render_mode7_track(screen, p2, (0, HEIGHT // 2 + 2, WIDTH, HEIGHT // 2 - 2), anim_time)
            pygame.draw.rect(screen, (255, 215, 0), (0, HEIGHT // 2 - 2, WIDTH, 4))
            screen.blit(font.render(f"P1 POS: {p1.rank} | SPEED: {int(p1.speed)}", True, (255, 255, 255)), (30, 20))
            screen.blit(font.render(f"P2 POS: {p2.rank} | SPEED: {int(p2.speed)}", True, (255, 255, 255)), (30, HEIGHT // 2 + 20))

        fx.draw(screen)
        crt.draw(screen)
        pygame.display.flip()

    pygame.quit()
    return True

def main():
    mode = "2P" if "--2p" in sys.argv else "1P"
    test_sec = 2 if ("--test" in sys.argv or "--headless" in sys.argv) else None
    print(f"[+] Starting SkyWhale Retro Kart 3D Deluxe ({mode} Mode)...")
    run_grand_prix(mode=mode, test_duration=test_sec)

if __name__ == "__main__":
    main()
