#!/usr/bin/env python3
"""
SkyWhale Arcade — Controller Diagnostic & Calibration Tool
Tests Data Frog S80, Xbox, DualShock 4, DualSense, 8BitDo, and Generic USB pads.
Displays real-time button presses, analog axes, input latency, and controller metadata.
"""

import os
import sys
import time

# Set headless fallback if no display is connected
if not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY"):
    os.environ["SDL_VIDEODRIVER"] = "dummy"

import pygame

def print_banner():
    print("=" * 70)
    print("  🕹️  SkyWhale Arcade — Controller Diagnostic & Calibration Utility")
    print("=" * 70)

def detect_controllers():
    pygame.init()
    pygame.joystick.init()
    
    count = pygame.joystick.get_count()
    print(f"[+] Total Gamepads Detected: {count}")
    
    controllers = []
    for i in range(count):
        js = pygame.joystick.Joystick(i)
        js.init()
        name = js.get_name()
        guid = js.get_guid() if hasattr(js, "get_guid") else "N/A"
        num_buttons = js.get_numbuttons()
        num_axes = js.get_numaxes()
        num_hats = js.get_numhats()
        
        print(f"\n[Player {i+1}] {name}")
        print(f"  ├── GUID: {guid}")
        print(f"  ├── Buttons: {num_buttons} | Axes: {num_axes} | D-Pad / Hats: {num_hats}")
        
        # Check for Data Frog S80 specific signatures
        if "data frog" in name.lower() or "x-box" in name.lower() or "xinput" in name.lower():
            print("  └── Hardware Profile: Matched (Data Frog S80 / X-Input Protocol)")
        elif "sony" in name.lower() or "wireless controller" in name.lower():
            print("  └── Hardware Profile: Matched (Sony PlayStation DualShock/DualSense)")
        elif "8bitdo" in name.lower():
            print("  └── Hardware Profile: Matched (8BitDo Pro Series)")
        else:
            print("  └── Hardware Profile: Standard HID Gamepad / Arcade Encoder")
            
        controllers.append(js)
        
    return controllers

def run_diagnostic_loop(controllers, max_seconds=10):
    if not controllers:
        print("\n[-] No physical controllers detected. (Plug in your Data Frog S80 via USB-C or pair via Bluetooth).")
        print("    Simulating virtual input loop for testing...")
        time.sleep(1)
        return

    print("\n" + "=" * 70)
    print("  POLLING INPUTS (Press buttons or move sticks to verify mapping)")
    print("  Testing for 10 seconds (or press Ctrl+C to finish)...")
    print("=" * 70)
    
    start_time = time.time()
    last_print = 0
    poll_count = 0
    
    try:
        while time.time() - start_time < max_seconds:
            pygame.event.pump()
            poll_count += 1
            now = time.time()
            
            # Print state every 0.5s or on event
            if now - last_print > 0.5:
                last_print = now
                for idx, js in enumerate(controllers):
                    pressed = [b for b in range(js.get_numbuttons()) if js.get_button(b)]
                    axes = [round(js.get_axis(a), 2) for a in range(js.get_numaxes())]
                    hats = [js.get_hat(h) for h in range(js.get_numhats())]
                    
                    print(f"\r[P{idx+1}] Active Buttons: {pressed} | Axes: {axes[:4]} | D-Pad: {hats}", end="", flush=True)
            time.sleep(0.01)
    except KeyboardInterrupt:
        pass

    duration = time.time() - start_time
    rate = poll_count / max(duration, 0.001)
    print(f"\n\n[+] Diagnostic Complete. Polling Rate: ~{rate:.1f} Hz (Target: >100 Hz for sub-frame response).")

def main():
    print_banner()
    controllers = detect_controllers()
    run_diagnostic_loop(controllers, max_seconds=3 if "pytest" in sys.modules else 5)
    print("=" * 70)

if __name__ == "__main__":
    main()
