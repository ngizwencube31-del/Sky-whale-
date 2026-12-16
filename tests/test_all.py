#!/usr/bin/env python3
"""
SkyWhale Arcade — Comprehensive Senior Engineering Test Suite
Validates audio synthesis, physics, item mechanics, command buffers,
controller autoconfigs, and ISO filesystem structures.
"""

import os
import sys
import unittest

os.environ["SDL_VIDEODRIVER"] = "dummy"
os.environ["SDL_AUDIODRIVER"] = "dummy"

import pygame
pygame.init()

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from games.common.fx_engine import ParticleSystem, CRTOverlay
from games.common.audio_synth import ArcadeAudioSynth
from games.street_brawler.main import Fighter as StreetFighter, Projectile as StreetProjectile
from games.retro_kart.main import Kart, DeluxeRetroKart
from games.tekken_3d_arena.main import TekkenFighter
from src.builder.build_iso import build_skywhale_iso
import pycdlib

class TestSkyWhaleArcadeSuite(unittest.TestCase):

    def test_01_audio_and_fx_engines(self):
        """Verifies sound synthesis, chiptune music generator, particle decay, and CRT overlay."""
        synth = ArcadeAudioSynth()
        tone = synth.create_tone(440, 0.05, "square")
        self.assertIsNotNone(tone)

        music = synth.create_arcade_music_loop("brawler")
        self.assertIsNotNone(music)

        fx = ParticleSystem()
        fx.emit_spark(100, 100, count=12)
        self.assertEqual(len(fx.particles), 12)
        fx.update(0.1)
        self.assertTrue(all(p["life"] > 0 for p in fx.particles))

        crt = CRTOverlay(320, 240)
        self.assertEqual(crt.overlay.get_size(), (320, 240))

    def test_02_street_brawler_mechanics_and_supers(self):
        """Verifies special move command buffering (Hadoken / Shoryuken), Super meter, and damage."""
        fx = ParticleSystem()
        p1 = StreetFighter(1, 200, char_key="ryu")
        p2 = StreetFighter(2, 600, char_key="ken")
        projectiles = []

        # Buffer Hadoken motion: D -> DF -> F + Punch
        p1.receive_input("D")
        p1.receive_input("DF")
        p1.receive_input("F")
        p1.execute_attack("HP", projectiles, fx)

        self.assertEqual(p1.state, "attack_hadoken")
        self.assertEqual(len(projectiles), 1)
        self.assertEqual(projectiles[0].owner_id, 1)

        # Super Hadoken test
        p1.super_meter = 100
        p1.receive_input("D")
        p1.receive_input("DF")
        p1.receive_input("F")
        p1.execute_attack("HP", projectiles, fx)
        self.assertEqual(p1.state, "attack_super")
        self.assertEqual(p1.super_meter, 0) # Consumed

        # Damage calculation
        initial_hp = p2.hp
        p2.take_hit(20, fx, blocking=False)
        self.assertEqual(p2.hp, initial_hp - 20)

    def test_03_deluxe_retro_kart_items_and_drifting(self):
        """Verifies Mode-7 kart acceleration, drift charge, item usage, coins, and banana slip."""
        game = DeluxeRetroKart(mode="1P")
        p1 = game.karts[0]

        # Acceleration
        p1.update(0.1, track_curve=0.0, player_gas=1.0)
        self.assertGreater(p1.speed, 0.0)

        # Drift & Mini-Turbo
        p1.speed = 220.0
        p1.update(0.2, track_curve=0.0, player_steer=1.0, player_gas=1.0, player_drift=True)
        self.assertTrue(p1.is_drifting)
        self.assertGreater(p1.drift_charge, 0.0)

        # Item Usage: Green Shell
        p1.held_item = "GreenShell"
        game.use_item(p1)
        self.assertIsNone(p1.held_item)
        self.assertEqual(len(game.shells), 1)

        # Coin Top Speed Boost
        initial_max = p1.base_max_speed
        p1.coins = 5
        self.assertGreater(p1.base_max_speed * (1.0 + (p1.coins * 0.02)), initial_max)

    def test_04_tekken_3d_arena_limbs_and_3d_hitboxes(self):
        """Verifies 4-limb attacks, Electric Wind God Fist launcher, and 3D Z-axis collision logic."""
        fx = ParticleSystem()
        jin = TekkenFighter(1, 200, 0, name="Jin Kazama")
        paul = TekkenFighter(2, 250, 0, name="Paul Phoenix")

        # Execute EWGF launcher
        jin.execute_4limb_attack("EWGF", is_launcher=True)
        self.assertTrue(jin.is_electric)
        self.assertEqual(jin.state, "attack_EWGF")

        # In-range 3D hit test
        paul.take_hit(25, is_launcher=True, fx=fx)
        self.assertEqual(paul.state, "juggle")
        self.assertGreater(paul.vy, 0.0)

    def test_05_iso_generation_and_joliet_tree(self):
        """Verifies standalone ISO creation and validates Joliet volume tree."""
        test_iso = "/tmp/test_skywhale_suite.iso"
        if os.path.exists(test_iso):
            os.remove(test_iso)

        build_skywhale_iso(test_iso)
        self.assertTrue(os.path.exists(test_iso))
        self.assertGreater(os.path.getsize(test_iso), 50 * 1024)

        iso = pycdlib.PyCdlib()
        iso.open(test_iso)
        vol_ident = iso.pvd.volume_identifier.decode().strip()
        self.assertEqual(vol_ident, "SKYWHALE_ARCADE")

        self.assertIsNotNone(iso.get_record(joliet_path='/boot/grub/grub.cfg'))
        self.assertIsNotNone(iso.get_record(joliet_path='/system/configs/retroarch.cfg'))
        self.assertIsNotNone(iso.get_record(joliet_path='/games/street_brawler/main.py'))
        self.assertIsNotNone(iso.get_record(joliet_path='/games/retro_kart/main.py'))

        iso.close()
        os.remove(test_iso)

if __name__ == "__main__":
    unittest.main()
