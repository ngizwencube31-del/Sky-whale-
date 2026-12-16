"""
SkyWhale Arcade — Street Brawler Procedural Sprite & Animation Engine
Renders articulated, high-detail pixel fighters (Ryu, Ken, Chun-Li) with
limb rotation, fire trails, ki aura effects, and smooth animation states.
"""

import math
import pygame

class FighterSpriteRenderer:
    @staticmethod
    def draw_fighter(surface, x, y, facing, state, state_timer, archetype, color_primary, color_secondary, anim_time):
        """
        Renders an articulated, detailed retro arcade fighter with smooth limb animations.
        """
        # Ground Shadow
        pygame.draw.ellipse(surface, (20, 20, 28), (x - 38, y - 8, 76, 18))

        # Animation offsets
        bob = math.sin(anim_time * 6.0) * 3.0 if state == "idle" else 0.0
        leg_cycle = math.sin(anim_time * 12.0) if state == "walk" else 0.0

        # Colors
        skin = (245, 205, 165)
        skin_shadow = (215, 175, 135)
        gi_col = color_primary
        belt_col = (20, 20, 20)
        hair_col = (40, 30, 25) if archetype == "shoto_ryu" or archetype == "chunli" else (240, 220, 60)

        # 1. State: SHORYUKEN (Dragon Uppercut)
        if state == "attack_shoryuken":
            # Upward stretching body
            head_y = y - 135
            torso_y = y - 105
            # Fire Aura Trail
            for i in range(4):
                trail_y = y - 60 - (i * 20)
                flame_col = (255, 140 + (i * 25), 30)
                pygame.draw.circle(surface, flame_col, (int(x + (facing * 12)), int(trail_y)), 18 - (i * 3))

            # Rising Arm (Vertical Dragon Fist)
            pygame.draw.rect(surface, skin, (x + (facing * 10), head_y - 28, 14, 32), border_radius=4)
            pygame.draw.circle(surface, (255, 230, 50), (int(x + (facing * 17)), int(head_y - 30)), 12) # Glowing Fist
            
            # Head & Torso
            pygame.draw.circle(surface, skin, (int(x), int(head_y)), 16)
            pygame.draw.rect(surface, gi_col, (x - 18, torso_y, 36, 50), border_radius=6)
            # Trailing Legs
            pygame.draw.rect(surface, gi_col, (x - 14, y - 55, 14, 45), border_radius=4)
            pygame.draw.rect(surface, gi_col, (x + 2, y - 70, 14, 45), border_radius=4)
            return

        # 2. State: TATSUMAKI (Whirlwind Hurricane Kick)
        if state == "attack_tatsumaki":
            center_y = y - 70
            spin_phase = math.sin(anim_time * 24.0)
            # Torso (Spinning)
            pygame.draw.circle(surface, skin, (int(x), int(center_y - 35)), 15)
            pygame.draw.rect(surface, gi_col, (x - 16, center_y - 20, 32, 40), border_radius=5)
            # Horizontal Extended Legs (Spinning motion blur)
            leg_len = 55 * facing * (1 if spin_phase > 0 else -1)
            pygame.draw.line(surface, gi_col, (x, center_y + 10), (x + leg_len, center_y + 8), 16)
            pygame.draw.circle(surface, (255, 255, 255), (int(x + leg_len), int(center_y + 8)), 10) # White shoe
            # Wind vortex lines
            pygame.draw.ellipse(surface, (220, 240, 255), (x - 45, center_y - 15, 90, 30), 2)
            return

        # 3. State: HADOKEN (Fireball Stance)
        if state == "attack_hadoken" or state == "attack_super":
            torso_y = y - 90
            # Thrusting arms forward
            arm_reach = 42 * facing
            pygame.draw.rect(surface, skin, (x, torso_y + 10, arm_reach, 16), border_radius=4)
            # Ki Energy gathering in palms
            aura_radius = 16 if state == "attack_hadoken" else 24
            aura_col = (0, 200, 255) if state == "attack_hadoken" else (255, 100, 255)
            pygame.draw.circle(surface, aura_col, (int(x + arm_reach), int(torso_y + 18)), aura_radius)
            pygame.draw.circle(surface, (255, 255, 255), (int(x + arm_reach), int(torso_y + 18)), aura_radius - 6)

            # Deep crouched legs
            pygame.draw.rect(surface, gi_col, (x - 22, y - 50, 18, 48), border_radius=4)
            pygame.draw.rect(surface, gi_col, (x + 4, y - 50, 18, 48), border_radius=4)
            # Torso & Head
            pygame.draw.rect(surface, gi_col, (x - 18, torso_y, 36, 46), border_radius=5)
            pygame.draw.circle(surface, skin, (int(x - (facing * 4)), int(torso_y - 16)), 15)
            return

        # 4. State: NORMAL STANDING / WALKING / CROUCHING
        crouch_offset = 28 if state == "crouch" else 0
        head_y = y - 118 + bob + crouch_offset
        torso_y = y - 98 + bob + crouch_offset
        hips_y = y - 52 + crouch_offset

        # Head & Hair
        pygame.draw.circle(surface, hair_col, (int(x), int(head_y - 2)), 17)
        pygame.draw.circle(surface, skin, (int(x + (facing * 2)), int(head_y)), 14)
        
        # Headband / Chun-Li Buns
        if archetype == "chunli":
            # Ox-horn hair buns with white ribbons
            pygame.draw.circle(surface, (255, 255, 255), (int(x - 14), int(head_y - 8)), 9)
            pygame.draw.circle(surface, (255, 255, 255), (int(x + 14), int(head_y - 8)), 9)
        else: # Red/White Headband
            hb_col = (220, 20, 20) if archetype == "shoto_ryu" else (240, 240, 240)
            pygame.draw.rect(surface, hb_col, (x - 16, head_y - 6, 32, 6), border_radius=2)
            # Headband Tails waving
            hb_tail = math.sin(anim_time * 8.0) * 6.0
            pygame.draw.line(surface, hb_col, (x - (facing * 14), head_y - 3), (x - (facing * 28), head_y + hb_tail), 4)

        # Torso (Gi / Qipao)
        pygame.draw.rect(surface, gi_col, (x - 18, torso_y, 36, 48 - (crouch_offset // 2)), border_radius=6)
        # Belt / Obi
        pygame.draw.rect(surface, belt_col, (x - 19, hips_y - 8, 38, 8), border_radius=2)

        # Arms (Guarding or Striking)
        if "attack" in state:
            reach = 48 * facing
            pygame.draw.rect(surface, skin, (x, torso_y + 12, reach, 14), border_radius=4)
            pygame.draw.circle(surface, (255, 215, 0), (int(x + reach), int(torso_y + 19)), 8) # Fist
        else:
            # Guard Stance
            pygame.draw.rect(surface, skin, (x + (facing * 10), torso_y + 8, 12, 28), border_radius=4)
            pygame.draw.rect(surface, skin, (x - (facing * 4), torso_y + 14, 12, 26), border_radius=4)

        # Legs (Walking cycle or Crouch)
        if state == "walk":
            leg1_x = x - 12 + (leg_cycle * 12)
            leg2_x = x + 2 - (leg_cycle * 12)
            pygame.draw.rect(surface, gi_col, (leg1_x, hips_y, 14, 50), border_radius=4)
            pygame.draw.rect(surface, gi_col, (leg2_x, hips_y, 14, 50), border_radius=4)
        elif state == "crouch":
            pygame.draw.rect(surface, gi_col, (x - 22, hips_y, 20, 26), border_radius=4)
            pygame.draw.rect(surface, gi_col, (x + 2, hips_y, 20, 26), border_radius=4)
        else: # Idle
            pygame.draw.rect(surface, gi_col, (x - 14, hips_y, 13, 50 - bob), border_radius=4)
            pygame.draw.rect(surface, gi_col, (x + 1, hips_y, 13, 50 - bob), border_radius=4)
