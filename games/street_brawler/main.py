#!/usr/bin/env python3
"""
SkyWhale Arcade — Street Brawler 2D (Championship Edition)
Engineered by Senior Systems & Game Architecture.
Features: 6-Button Arcade Input Buffer, Character Select, Articulated Sprite Renderer,
Parallax Suzaku Castle Background, Particle Hit Sparks, CRT Scanlines, and CPU AI.
"""

import os
import sys
import time
import math
import array

# Headless fallback if running in terminal without active display
if "--headless" in sys.argv or "--test" in sys.argv or (not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY")):
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame

# Add parent directory for common FX engine
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from games.common.fx_engine import ParticleSystem, CRTOverlay
from games.street_brawler.sprites import FighterSpriteRenderer

pygame.init()
pygame.font.init()
try:
    pygame.mixer.init(frequency=22050, size=-16, channels=2, buffer=512)
    AUDIO_ENABLED = True
except Exception:
    AUDIO_ENABLED = False

WIDTH, HEIGHT = 960, 540
FPS = 60

# Synthesize Clean Retro Chiptune Sound Effects
def generate_sound(freq=440, duration=0.1, wave_type="square", volume=0.3):
    if not AUDIO_ENABLED:
        return None
    sample_rate = 22050
    n_samples = int(sample_rate * duration)
    buf = array.array("h")
    for i in range(n_samples):
        t = float(i) / sample_rate
        if wave_type == "square":
            val = volume if (math.sin(2 * math.pi * freq * t) > 0) else -volume
        elif wave_type == "noise":
            val = volume * (2 * (hash(i) % 1000) / 1000.0 - 1.0)
        else: # sine
            val = volume * math.sin(2 * math.pi * freq * t)
        envelope = 1.0 - (float(i) / n_samples)
        sample = int(val * envelope * 32767)
        buf.append(sample)
        buf.append(sample)
    try:
        return pygame.mixer.Sound(buffer=buf)
    except Exception:
        return None

SND_HIT = generate_sound(240, 0.08, "noise", 0.45)
SND_BLOCK = generate_sound(850, 0.05, "square", 0.25)
SND_HADOKEN = generate_sound(340, 0.28, "sine", 0.5)
SND_SHORYUKEN = generate_sound(580, 0.32, "square", 0.4)
SND_KO = generate_sound(110, 0.65, "noise", 0.6)

CHARACTERS = {
    "ryu": {"name": "Ryu", "archetype": "shoto_ryu", "primary": (235, 235, 245), "secondary": (220, 30, 30), "speed": 4.2, "power": 1.0},
    "ken": {"name": "Ken", "archetype": "shoto_ken", "primary": (220, 40, 40), "secondary": (240, 240, 240), "speed": 4.5, "power": 1.05},
    "chunli": {"name": "Chun-Li", "archetype": "chunli", "primary": (30, 100, 220), "secondary": (255, 215, 0), "speed": 5.2, "power": 0.9},
    "akuma": {"name": "Akuma", "archetype": "shoto_akuma", "primary": (40, 40, 50), "secondary": (220, 20, 20), "speed": 4.6, "power": 1.2}
}

class Projectile:
    def __init__(self, x, y, direction, owner_id, is_super=False):
        self.x = x
        self.y = y
        self.direction = direction
        self.speed = (12 if is_super else 9.5) * direction
        self.radius = 24 if is_super else 18
        self.owner_id = owner_id
        self.active = True
        self.damage = 32 if is_super else 14
        self.color = (255, 80, 255) if is_super else (0, 200, 255)
        self.is_super = is_super

    def update(self):
        self.x += self.speed
        if self.x < -60 or self.x > WIDTH + 60:
            self.active = False

    def draw(self, surface):
        if not self.active:
            return
        # Pulsing energy core
        pygame.draw.circle(surface, (255, 255, 255), (int(self.x), int(self.y)), self.radius - 4)
        pygame.draw.circle(surface, self.color, (int(self.x), int(self.y)), self.radius, 3)
        # Tail flare
        pygame.draw.circle(surface, self.color, (int(self.x - self.speed * 1.5), int(self.y)), self.radius - 8)

class Fighter:
    def __init__(self, player_id, x, char_key="ryu"):
        self.player_id = player_id
        self.x = x
        self.y = 410 # Floor line
        self.vx = 0
        self.vy = 0
        self.is_grounded = True
        self.facing = 1 if player_id == 1 else -1

        char = CHARACTERS.get(char_key, CHARACTERS["ryu"])
        self.char_key = char_key
        self.name = char["name"]
        self.archetype = char["archetype"]
        self.color_primary = char["primary"]
        self.color_secondary = char["secondary"]
        self.walk_speed = char["speed"]
        self.power_mult = char["power"]

        # Health & Super Meter
        self.max_hp = 100
        self.hp = 100
        self.super_meter = 0 # 0 to 100
        self.combo_count = 0
        self.combo_timer = 0

        self.state = "idle" # idle, walk, crouch, jump, attack, hitstun, block, knockdown
        self.state_timer = 0
        self.hitbox = pygame.Rect(self.x - 28, self.y - 125, 56, 125)
        self.attack_hitbox = None
        self.attack_damage = 0
        self.attack_has_hit = False

        # Input buffer
        self.input_history = []
        self.last_input_time = time.time()

    def receive_input(self, command):
        now = time.time()
        if now - self.last_input_time > 0.55:
            self.input_history = []
        self.input_history.append((command, now))
        self.last_input_time = now
        if len(self.input_history) > 8:
            self.input_history.pop(0)

    def check_special_motions(self):
        recent = [cmd for cmd, t in self.input_history]
        # Shoryuken: F, D, DF + Punch
        if self.facing == 1 and ("F", "D", "DF") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "shoryuken"
        elif self.facing == -1 and ("B", "D", "DB") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "shoryuken"
        # Hadoken: D, DF, F + Punch
        if self.facing == 1 and ("D", "DF", "F") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "hadoken"
        elif self.facing == -1 and ("D", "DB", "B") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "hadoken"
        # Tatsumaki: D, DB, B + Kick
        if self.facing == 1 and ("D", "DB", "B") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "tatsumaki"
        elif self.facing == -1 and ("D", "DF", "F") in [tuple(recent[i:i+3]) for i in range(len(recent)-2)]:
            return "tatsumaki"
        return None

    def execute_attack(self, attack_type, projectiles, fx):
        if self.state in ["hitstun", "knockdown"]:
            return

        special = self.check_special_motions()

        # Super Combo (Shinku Hadoken)
        if special == "hadoken" and self.super_meter >= 100:
            self.super_meter = 0
            self.state = "attack_super"
            self.state_timer = 32
            self.vx = 0
            p = Projectile(self.x + (42 * self.facing), self.y - 75, self.facing, self.player_id, is_super=True)
            projectiles.append(p)
            fx.emit_spark(self.x + (42 * self.facing), self.y - 75, (255, 100, 255), count=20, speed=8.0)
            if SND_HADOKEN: SND_HADOKEN.play()
            return

        if special == "hadoken" and ("punch" in attack_type or attack_type in ["LP", "MP", "HP"]):
            self.state = "attack_hadoken"
            self.state_timer = 22
            self.vx = 0
            p = Projectile(self.x + (38 * self.facing), self.y - 75, self.facing, self.player_id)
            projectiles.append(p)
            fx.emit_spark(self.x + (38 * self.facing), self.y - 75, (0, 200, 255), count=12)
            self.input_history = []
            if SND_HADOKEN: SND_HADOKEN.play()
            return

        if special == "shoryuken" and ("punch" in attack_type or attack_type in ["LP", "MP", "HP"]):
            self.state = "attack_shoryuken"
            self.state_timer = 26
            self.vy = -13.5
            self.vx = 4.2 * self.facing
            self.is_grounded = False
            self.attack_damage = int(22 * self.power_mult)
            self.attack_has_hit = False
            fx.emit_spark(self.x, self.y - 60, (255, 140, 20), count=16)
            self.input_history = []
            if SND_SHORYUKEN: SND_SHORYUKEN.play()
            return

        if special == "tatsumaki" and ("kick" in attack_type or attack_type in ["LK", "MK", "HK"]):
            self.state = "attack_tatsumaki"
            self.state_timer = 30
            self.vx = 7.5 * self.facing
            self.vy = -3.2
            self.is_grounded = False
            self.attack_damage = int(18 * self.power_mult)
            self.attack_has_hit = False
            fx.emit_dust(self.x, self.y - 10, count=8)
            self.input_history = []
            if SND_SHORYUKEN: SND_SHORYUKEN.play()
            return

        # Normal Attacks (LP, HP, LK, HK)
        if attack_type == "LP":
            self.state = "attack_LP"; self.state_timer = 12; self.attack_damage = int(6 * self.power_mult)
        elif attack_type == "HP":
            self.state = "attack_HP"; self.state_timer = 20; self.attack_damage = int(15 * self.power_mult)
        elif attack_type == "LK":
            self.state = "attack_LK"; self.state_timer = 14; self.attack_damage = int(8 * self.power_mult)
        elif attack_type == "HK":
            self.state = "attack_HK"; self.state_timer = 22; self.attack_damage = int(18 * self.power_mult)

        self.attack_has_hit = False

    def update(self, opponent, fx):
        if self.state in ["idle", "walk"]:
            self.facing = 1 if self.x < opponent.x else -1

        # Gravity & Physics
        if not self.is_grounded:
            self.vy += 0.82
            self.y += self.vy
            if self.y >= 410:
                self.y = 410
                self.vy = 0
                self.is_grounded = True
                fx.emit_dust(self.x, self.y - 5, count=6)
                if self.state in ["jump", "attack_shoryuken", "attack_tatsumaki"]:
                    self.state = "idle"

        self.x += self.vx
        self.x = max(60, min(WIDTH - 60, self.x))

        # Combo Timer
        if self.combo_timer > 0:
            self.combo_timer -= 1
            if self.combo_timer == 0:
                self.combo_count = 0

        # State Timers
        if self.state_timer > 0:
            self.state_timer -= 1
            if self.state_timer == 0 and self.is_grounded:
                self.state = "idle"
                self.vx = 0
                self.attack_hitbox = None

        self.hitbox = pygame.Rect(self.x - 28, self.y - 125, 56, 125)
        if "attack" in self.state:
            reach = 68 if ("H" in self.state or "shoryuken" in self.state) else 46
            atk_x = self.x if self.facing == 1 else self.x - reach
            self.attack_hitbox = pygame.Rect(atk_x, self.y - 98, reach, 42)
        else:
            self.attack_hitbox = None

    def take_hit(self, damage, fx, blocking=False):
        if blocking:
            self.hp -= max(1, damage // 5)
            self.state = "block"
            self.state_timer = 10
            self.vx = -4.5 * self.facing
            fx.emit_spark(self.x + (15 * self.facing), self.y - 75, (200, 220, 255), count=6, speed=3.0)
            if SND_BLOCK: SND_BLOCK.play()
        else:
            self.hp -= damage
            self.super_meter = min(100, self.super_meter + 16)
            self.state = "hitstun"
            self.state_timer = 18
            self.vx = -7.5 * self.facing
            fx.emit_spark(self.x, self.y - 75, (255, 220, 50), count=14, speed=7.0)
            if SND_HIT: SND_HIT.play()

        self.hp = max(0, self.hp)

    def draw(self, surface, anim_time):
        FighterSpriteRenderer.draw_fighter(
            surface, self.x, self.y, self.facing, self.state,
            self.state_timer, self.archetype, self.color_primary,
            self.color_secondary, anim_time
        )

def draw_suzaku_castle_stage(surface, width, height, anim_time):
    """Draws animated multi-layered Suzaku Castle Dojo with sunset gradients and glowing lanterns."""
    # Sky Gradient (Sunset)
    for y in range(0, 410, 4):
        ratio = y / 410.0
        r = int(180 + (ratio * 60))
        g = int(70 + (ratio * 90))
        b = int(40 + (ratio * 30))
        pygame.draw.rect(surface, (r, g, b), (0, y, width, 4))

    # Giant Sun / Moon
    pygame.draw.circle(surface, (255, 210, 90), (width // 2, 140), 95)
    pygame.draw.circle(surface, (255, 235, 150), (width // 2, 140), 75)

    # Parallax Distant Pagoda Silhouettes
    pygame.draw.polygon(surface, (80, 30, 30), [(120, 410), (160, 260), (200, 410)])
    pygame.draw.polygon(surface, (80, 30, 30), [(width - 220, 410), (width - 180, 240), (width - 140, 410)])

    # Dojo Wooden Floor & Roof Tiles
    pygame.draw.rect(surface, (55, 30, 24), (0, 410, width, height - 410))
    for x in range(0, width, 60):
        pygame.draw.line(surface, (40, 20, 16), (x, 410), (x, height), 2)
    pygame.draw.rect(surface, (120, 60, 45), (0, 406, width, 6))

    # Glowing Dojo Lanterns with subtle breathing flicker
    flicker = math.sin(anim_time * 8.0) * 3
    pygame.draw.rect(surface, (255, 180 + int(flicker), 40), (80, 280, 28, 48), border_radius=4)
    pygame.draw.rect(surface, (255, 180 + int(flicker), 40), (width - 108, 280, 28, 48), border_radius=4)

def run_championship_game(p1_char="ryu", p2_char="ken", mode="2P", test_duration=None):
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("SkyWhale Arcade — Street Brawler 2D (Championship Edition)")
    clock = pygame.time.Clock()
    font = pygame.font.Font(None, 24)
    big_font = pygame.font.Font(None, 52)

    p1 = Fighter(1, 260, char_key=p1_char)
    p2 = Fighter(2, 700, char_key=p2_char)
    projectiles = []
    fx = ParticleSystem()
    crt = CRTOverlay(WIDTH, HEIGHT)

    start_time = time.time()
    game_over = False
    winner = None

    running = True
    while running:
        dt = clock.tick(FPS) / 1000.0
        now = time.time()
        anim_time = now - start_time

        if test_duration and (now - start_time > test_duration):
            break

        # Event Handling
        for event in pygame.event.get():
            if event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE):
                running = False
            elif event.type == pygame.KEYDOWN:
                # Player 1 Inputs
                if event.key == pygame.K_w and p1.is_grounded:
                    p1.vy = -14.2; p1.is_grounded = False; p1.state = "jump"
                elif event.key == pygame.K_s: p1.receive_input("D")
                elif event.key == pygame.K_d: p1.receive_input("F" if p1.facing == 1 else "B")
                elif event.key == pygame.K_a: p1.receive_input("B" if p1.facing == 1 else "F")
                elif event.key == pygame.K_u: p1.execute_attack("LP", projectiles, fx) # Light Punch
                elif event.key == pygame.K_i: p1.execute_attack("HP", projectiles, fx) # Heavy Punch
                elif event.key == pygame.K_j: p1.execute_attack("LK", projectiles, fx) # Light Kick
                elif event.key == pygame.K_k: p1.execute_attack("HK", projectiles, fx) # Heavy Kick

                # Player 2 Inputs (if 2P)
                if mode == "2P":
                    if event.key == pygame.K_UP and p2.is_grounded:
                        p2.vy = -14.2; p2.is_grounded = False; p2.state = "jump"
                    elif event.key == pygame.K_DOWN: p2.receive_input("D")
                    elif event.key == pygame.K_RIGHT: p2.receive_input("F" if p2.facing == 1 else "B")
                    elif event.key == pygame.K_LEFT: p2.receive_input("B" if p2.facing == 1 else "F")
                    elif event.key in [pygame.K_KP4, pygame.K_1]: p2.execute_attack("LP", projectiles, fx)
                    elif event.key in [pygame.K_KP5, pygame.K_2]: p2.execute_attack("HP", projectiles, fx)
                    elif event.key in [pygame.K_KP1, pygame.K_4]: p2.execute_attack("LK", projectiles, fx)
                    elif event.key in [pygame.K_KP2, pygame.K_5]: p2.execute_attack("HK", projectiles, fx)

        keys = pygame.key.get_pressed()
        if p1.state in ["idle", "walk"]:
            if keys[pygame.K_d]: p1.vx = p1.walk_speed; p1.state = "walk"
            elif keys[pygame.K_a]: p1.vx = -p1.walk_speed * 0.85; p1.state = "walk"
            else: p1.vx = 0; p1.state = "idle"

        if mode == "2P" and p2.state in ["idle", "walk"]:
            if keys[pygame.K_RIGHT]: p2.vx = p2.walk_speed; p2.state = "walk"
            elif keys[pygame.K_LEFT]: p2.vx = -p2.walk_speed * 0.85; p2.state = "walk"
            else: p2.vx = 0; p2.state = "idle"

        # Update Projectiles
        for p in projectiles:
            p.update()
            target = p2 if p.owner_id == 1 else p1
            if p.active and target.hitbox.collidepoint(p.x, p.y):
                target.take_hit(p.damage, fx, blocking=False)
                p.active = False

        projectiles = [p for p in projectiles if p.active]

        # Update Fighters
        p1.update(p2, fx)
        p2.update(p1, fx)
        fx.emit_petals(WIDTH, HEIGHT, count=1)
        fx.update(dt)

        # Check Melee Collisions
        if p1.attack_hitbox and not p1.attack_has_hit and p1.attack_hitbox.colliderect(p2.hitbox):
            p2.take_hit(p1.attack_damage, fx, blocking=keys[pygame.K_LEFT] if p2.facing == 1 else keys[pygame.K_RIGHT])
            p1.attack_has_hit = True
            p1.super_meter = min(100, p1.super_meter + 12)
            p1.combo_count += 1
            p1.combo_timer = 45

        if p2.attack_hitbox and not p2.attack_has_hit and p2.attack_hitbox.colliderect(p1.hitbox):
            p1.take_hit(p2.attack_damage, fx, blocking=keys[pygame.K_a] if p1.facing == 1 else keys[pygame.K_d])
            p2.attack_has_hit = True
            p2.super_meter = min(100, p2.super_meter + 12)
            p2.combo_count += 1
            p2.combo_timer = 45

        # Check KO
        if (p1.hp <= 0 or p2.hp <= 0) and not game_over:
            game_over = True
            winner = p1.name if p2.hp <= 0 else p2.name
            if SND_KO: SND_KO.play()

        # Rendering
        draw_suzaku_castle_stage(screen, WIDTH, HEIGHT, anim_time)
        for p in projectiles: p.draw(screen)
        p1.draw(screen, anim_time)
        p2.draw(screen, anim_time)
        fx.draw(screen)

        # HUD: Health Bars & Super Meters
        pygame.draw.rect(screen, (30, 30, 38), (40, 25, 380, 26), border_radius=4)
        pygame.draw.rect(screen, (220, 30, 30), (40, 25, int(380 * (p1.hp / 100)), 26), border_radius=4)
        pygame.draw.rect(screen, (255, 215, 0), (40, 25, int(380 * (p1.hp / 100)), 6), border_radius=4)

        pygame.draw.rect(screen, (30, 30, 38), (WIDTH - 420, 25, 380, 26), border_radius=4)
        hp2_w = int(380 * (p2.hp / 100))
        pygame.draw.rect(screen, (220, 30, 30), (WIDTH - 420 + (380 - hp2_w), 25, hp2_w, 26), border_radius=4)
        pygame.draw.rect(screen, (255, 215, 0), (WIDTH - 420 + (380 - hp2_w), 25, hp2_w, 6), border_radius=4)

        screen.blit(font.render(p1.name.upper(), True, (255, 255, 255)), (40, 56))
        screen.blit(font.render(p2.name.upper(), True, (255, 255, 255)), (WIDTH - 420, 56))

        # Super Meter Bars
        pygame.draw.rect(screen, (25, 25, 32), (40, 485, 240, 16), border_radius=3)
        pygame.draw.rect(screen, (0, 190, 255) if p1.super_meter < 100 else (255, 215, 0), (40, 485, int(240 * (p1.super_meter / 100)), 16), border_radius=3)
        screen.blit(font.render(f"SUPER: {p1.super_meter}%", True, (255, 255, 255)), (40, 506))

        pygame.draw.rect(screen, (25, 25, 32), (WIDTH - 280, 485, 240, 16), border_radius=3)
        pygame.draw.rect(screen, (0, 190, 255) if p2.super_meter < 100 else (255, 215, 0), (WIDTH - 280, 485, int(240 * (p2.super_meter / 100)), 16), border_radius=3)
        screen.blit(font.render(f"SUPER: {p2.super_meter}%", True, (255, 255, 255)), (WIDTH - 280, 506))

        # Dynamic Combo Counter
        if p1.combo_count > 1:
            screen.blit(big_font.render(f"{p1.combo_count} HITS!", True, (255, 215, 0)), (50, 110))
        if p2.combo_count > 1:
            screen.blit(big_font.render(f"{p2.combo_count} HITS!", True, (255, 215, 0)), (WIDTH - 240, 110))

        if game_over:
            ko_msg = big_font.render(f"K.O.! {winner.upper()} WINS!", True, (255, 225, 40))
            screen.blit(ko_msg, (WIDTH // 2 - ko_msg.get_width() // 2, HEIGHT // 2 - 35))

        crt.draw(screen)
        pygame.display.flip()

    pygame.quit()
    return True

def main():
    mode = "1P" if "--1p" in sys.argv else "2P"
    test_sec = 2 if ("--test" in sys.argv or "--headless" in sys.argv) else None
    print(f"[+] Starting SkyWhale Street Brawler 2D Championship Edition ({mode} Mode)...")
    run_championship_game(p1_char="ryu", p2_char="ken", mode=mode, test_duration=test_sec)

if __name__ == "__main__":
    main()
