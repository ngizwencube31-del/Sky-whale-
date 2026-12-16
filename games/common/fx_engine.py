"""
SkyWhale Arcade — Procedural Pixel Art & Particle Engine
Generates detailed retro sprites, parallax arcade backgrounds, CRT scanlines,
hit sparks, and particle effects for fighting and racing games.
"""

import math
import random
import pygame

class ParticleSystem:
    def __init__(self):
        self.particles = []

    def emit_spark(self, x, y, color=(255, 230, 50), count=12, speed=6.0):
        for _ in range(count):
            angle = random.uniform(0, 2 * math.pi)
            spd = random.uniform(speed * 0.4, speed)
            vx = math.cos(angle) * spd
            vy = math.sin(angle) * spd
            life = random.uniform(0.15, 0.4)
            size = random.randint(3, 6)
            self.particles.append({
                "x": x, "y": y, "vx": vx, "vy": vy,
                "life": life, "max_life": life,
                "color": color, "size": size, "type": "spark"
            })

    def emit_dust(self, x, y, count=6):
        for _ in range(count):
            vx = random.uniform(-2.5, 2.5)
            vy = random.uniform(-1.5, -0.2)
            life = random.uniform(0.2, 0.5)
            size = random.randint(4, 8)
            self.particles.append({
                "x": x, "y": y, "vx": vx, "vy": vy,
                "life": life, "max_life": life,
                "color": (200, 190, 180), "size": size, "type": "dust"
            })

    def emit_petals(self, width, height, count=2):
        if len(self.particles) > 60:
            return
        for _ in range(count):
            x = random.randint(0, width)
            y = -10
            vx = random.uniform(-1.8, -0.6)
            vy = random.uniform(1.2, 2.4)
            life = 8.0
            size = random.randint(3, 5)
            self.particles.append({
                "x": x, "y": y, "vx": vx, "vy": vy,
                "life": life, "max_life": life,
                "color": (255, 180, 200), "size": size, "type": "petal"
            })

    def update(self, dt):
        for p in self.particles:
            p["x"] += p["vx"]
            p["y"] += p["vy"]
            p["life"] -= dt
            if p["type"] == "spark":
                p["vx"] *= 0.92
                p["vy"] *= 0.92
            elif p["type"] == "petal":
                p["x"] += math.sin(p["life"] * 3) * 0.8
        self.particles = [p for p in self.particles if p["life"] > 0]

    def draw(self, surface):
        for p in self.particles:
            ratio = p["life"] / max(0.001, p["max_life"])
            size = max(1, int(p["size"] * ratio))
            if p["type"] == "spark":
                pygame.draw.circle(surface, (255, 255, 255), (int(p["x"]), int(p["y"])), max(1, size - 1))
                pygame.draw.circle(surface, p["color"], (int(p["x"]), int(p["y"])), size, 1)
            elif p["type"] == "dust":
                alpha_col = (180, 170, 160)
                pygame.draw.circle(surface, alpha_col, (int(p["x"]), int(p["y"])), size)
            elif p["type"] == "petal":
                pygame.draw.ellipse(surface, p["color"], (int(p["x"]), int(p["y"]), size * 2, size))

class CRTOverlay:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.overlay = pygame.Surface((width, height), pygame.SRCALPHA)
        self.generate_scanlines()

    def generate_scanlines(self):
        # Subtle 240p scanlines with alpha
        for y in range(0, self.height, 3):
            pygame.draw.line(self.overlay, (0, 0, 0, 45), (0, y), (self.width, y), 1)
        # Subtle vignette border
        pygame.draw.rect(self.overlay, (0, 0, 0, 80), (0, 0, self.width, self.height), 8)

    def draw(self, surface):
        surface.blit(self.overlay, (0, 0))
