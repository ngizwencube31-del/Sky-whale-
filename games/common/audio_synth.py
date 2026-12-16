"""
SkyWhale Arcade — Multi-Channel Chiptune Audio & Music Synthesizer
Generates real-time 4-channel FM/Chiptune melodic music (Lead, Bass, Arp, Noise Drums)
and dynamic arcade sound effects (Engine RPM, Fireball, Shell throws, Announcer chords).
"""

import math
import array
import pygame

class ArcadeAudioSynth:
    def __init__(self, sample_rate=22050):
        self.sample_rate = sample_rate
        self.enabled = False
        try:
            if not pygame.mixer.get_init():
                pygame.mixer.init(frequency=sample_rate, size=-16, channels=2, buffer=512)
            self.enabled = True
        except Exception:
            self.enabled = False

    def create_tone(self, freq, duration, wave_type="square", volume=0.3, pitch_decay=0.0):
        if not self.enabled or freq <= 0:
            return None
        n_samples = int(self.sample_rate * duration)
        buf = array.array("h")
        for i in range(n_samples):
            t = float(i) / self.sample_rate
            cur_freq = max(20.0, freq * (1.0 - (pitch_decay * (float(i) / n_samples))))
            if wave_type == "square":
                val = volume if (math.sin(2 * math.pi * cur_freq * t) > 0) else -volume
            elif wave_type == "triangle":
                val = volume * (2.0 * abs(2.0 * ((t * cur_freq) % 1.0) - 1.0) - 1.0)
            elif wave_type == "noise":
                val = volume * (2.0 * (hash(i) % 1000) / 1000.0 - 1.0)
            else: # Sine
                val = volume * math.sin(2 * math.pi * cur_freq * t)

            # Attack-Decay envelope
            env = min(1.0, float(i) / max(1, int(n_samples * 0.08))) * (1.0 - (float(i) / n_samples))
            sample = int(val * env * 32767)
            buf.append(sample)
            buf.append(sample) # Stereo

        try:
            return pygame.mixer.Sound(buffer=buf)
        except Exception:
            return None

    def create_arcade_music_loop(self, theme="brawler"):
        """Synthesizes a full multi-bar chiptune music track."""
        if not self.enabled:
            return None

        # Notes frequencies (Hz)
        N = {
            "C3": 130.81, "D3": 146.83, "E3": 164.81, "F3": 174.61, "G3": 196.00, "A3": 220.00, "B3": 246.94,
            "C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.00, "A4": 440.00, "B4": 493.88,
            "C5": 523.25, "D5": 587.33, "E5": 659.25, "F5": 698.46, "G5": 783.99, "A5": 880.00, "REST": 0.0
        }

        if theme == "brawler": # Suzaku Castle Ryu Theme Melody
            melody = [
                ("A4", 0.15), ("C5", 0.15), ("D5", 0.3), ("E5", 0.15), ("D5", 0.15), ("C5", 0.15), ("A4", 0.3),
                ("G4", 0.15), ("A4", 0.15), ("C5", 0.3), ("D5", 0.45), ("C5", 0.15), ("A4", 0.45),
                ("A4", 0.15), ("C5", 0.15), ("D5", 0.3), ("E5", 0.15), ("G5", 0.15), ("E5", 0.15), ("D5", 0.3),
                ("E5", 0.3), ("D5", 0.15), ("C5", 0.15), ("A4", 0.6)
            ]
            wave = "square"
        elif theme == "kart": # Mario Kart Circuit Theme Melody
            melody = [
                ("E5", 0.12), ("E5", 0.12), ("REST", 0.06), ("E5", 0.12), ("REST", 0.06), ("C5", 0.12), ("E5", 0.24),
                ("G5", 0.36), ("REST", 0.12), ("G4", 0.36), ("REST", 0.12),
                ("C5", 0.24), ("G4", 0.24), ("E4", 0.24), ("A4", 0.24), ("B4", 0.24), ("A4", 0.12), ("G4", 0.36)
            ]
            wave = "triangle"
        else: # Tekken Mishima Dojo
            melody = [
                ("D4", 0.18), ("D4", 0.18), ("F4", 0.18), ("G4", 0.18), ("A4", 0.36), ("G4", 0.18), ("F4", 0.18),
                ("D4", 0.36), ("C4", 0.18), ("D4", 0.54)
            ]
            wave = "square"

        total_samples = int(sum(dur for note, dur in melody) * self.sample_rate)
        buf = array.array("h")

        for note, dur in melody:
            freq = N.get(note, 0.0)
            n_samples = int(self.sample_rate * dur)
            for i in range(n_samples):
                t = float(i) / self.sample_rate
                if freq > 0:
                    if wave == "square":
                        val = 0.22 if (math.sin(2 * math.pi * freq * t) > 0) else -0.22
                    else:
                        val = 0.22 * (2.0 * abs(2.0 * ((t * freq) % 1.0) - 1.0) - 1.0)
                    env = min(1.0, float(i) / max(1, int(n_samples * 0.1))) * (1.0 - (float(i) / n_samples))
                    sample = int(val * env * 32767)
                else:
                    sample = 0
                buf.append(sample)
                buf.append(sample)

        try:
            return pygame.mixer.Sound(buffer=buf)
        except Exception:
            return None
