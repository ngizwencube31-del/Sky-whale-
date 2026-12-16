#!/usr/bin/env python3
"""
SkyWhale Arcade — Master Player Manual & Setup Guide PDF Generator
Creates a professional, multi-page PDF document covering Windows 11 setup,
Data Frog S80 controller calibration, and legendary game move lists.
"""

import os
import sys
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)

def build_pdf(filename="SkyWhale_Arcade_Master_Manual.pdf"):
    print("=" * 70)
    print("  🕹️  Generating SkyWhale Arcade Master Player Manual PDF...")
    print(f"  Target File: {filename}")
    print("=" * 70)

    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=0.5 * inch,
        rightMargin=0.5 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch
    )

    styles = getSampleStyleSheet()

    # Custom Color Palette
    PRIMARY = colors.HexColor("#1e1e2f")
    ACCENT = colors.HexColor("#e74c3c")
    GOLD = colors.HexColor("#f39c12")
    TEAL = colors.HexColor("#16a085")
    DARK_BG = colors.HexColor("#2c3e50")
    LIGHT_BG = colors.HexColor("#f8f9fa")

    # Typography Styles
    title_style = ParagraphStyle(
        'CoverTitle',
        parent=styles['Heading1'],
        fontSize=24,
        leading=28,
        textColor=PRIMARY,
        alignment=1, # Center
        spaceAfter=6
    )

    subtitle_style = ParagraphStyle(
        'CoverSubTitle',
        parent=styles['Normal'],
        fontSize=12,
        leading=16,
        textColor=ACCENT,
        alignment=1,
        spaceAfter=15
    )

    h1_style = ParagraphStyle(
        'Heading1Custom',
        parent=styles['Heading1'],
        fontSize=15,
        leading=18,
        textColor=PRIMARY,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2Custom',
        parent=styles['Heading2'],
        fontSize=12,
        leading=15,
        textColor=ACCENT,
        spaceBefore=8,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'BodyCustom',
        parent=styles['Normal'],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#2d3436"),
        spaceAfter=5
    )

    code_style = ParagraphStyle(
        'CodeCustom',
        parent=styles['Normal'],
        fontSize=8.5,
        leading=11,
        fontName='Courier',
        textColor=colors.HexColor("#2c3e50"),
        spaceAfter=4
    )

    story = []

    # Title & Header
    story.append(Paragraph("<b>SKYWHALE ARCADE</b>", title_style))
    story.append(Paragraph("<b>Master Player's Manual & Windows 11 Offline Setup Guide</b><br/><font size=9 color='#7f8c8d'>Golden Era Arcade & Console Collector's Edition · Dell Latitude 5400 & Universal PC</font>", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=GOLD, spaceAfter=10))

    # Chapter 1: Windows 11 Offline USB Setup
    story.append(Paragraph("<b>Chapter 1: Windows 11 Complete Offline Setup</b>", h1_style))
    story.append(Paragraph("SkyWhale Arcade boots 100% in RAM via Ventoy and runs without touching or modifying the host PC's internal hard drive. Game saves and ROMs persist inside a 12 GB ext4 container on your 16 GB flash drive.", body_style))

    setup_table_data = [
        [Paragraph("<b>Step</b>", body_style), Paragraph("<b>Action on Windows 11</b>", body_style), Paragraph("<b>Time / Details</b>", body_style)],
        [Paragraph("<b>1. Ventoy Format</b>", body_style), Paragraph("Open <code>Ventoy2Disk.exe</code>, select USB drive, click <b>Install</b>.", body_style), Paragraph("1 min (Formats USB as Ventoy)", body_style)],
        [Paragraph("<b>2. Persistence File</b>", body_style), Paragraph("In PowerShell run:<br/><code>cscript CreatePersistentImg.vbs 12288 ext4 persistence skywhale-persistence.dat</code>", code_style), Paragraph("30 sec (Creates 12 GB ext4 container)", body_style)],
        [Paragraph("<b>3. Copy Files</b>", body_style), Paragraph("Copy <code>skywhale-arcade-1.0.iso</code> and <code>skywhale-persistence.dat</code> to USB root.<br/>Place <code>ventoy.json</code> inside <code>/ventoy/</code> folder.", code_style), Paragraph("2 min (Drag & Drop in Explorer)", body_style)],
        [Paragraph("<b>4. Dell 5400 Boot</b>", body_style), Paragraph("Insert USB into Dell Latitude 5400, power on, tap <b>F12</b>, choose USB drive, and select SkyWhale Arcade.", body_style), Paragraph("25 sec (Loads 100% into RAM)", body_style)]
    ]
    t1 = Table(setup_table_data, colWidths=[1.3*inch, 4.3*inch, 1.8*inch])
    t1.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), LIGHT_BG),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#dfe6e9")),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t1)
    story.append(Spacer(1, 8))

    # Chapter 2: Data Frog S80 & Controller Guide
    story.append(Paragraph("<b>Chapter 2: Data Frog S80 & Controller Master Reference</b>", h1_style))
    story.append(Paragraph("The Data Frog S80 is auto-detected natively by kernel drivers with sub-frame response.", body_style))

    pad_table_data = [
        [Paragraph("<b>Connection Mode</b>", body_style), Paragraph("<b>Button Combination</b>", body_style), Paragraph("<b>LED & Protocol</b>", body_style), Paragraph("<b>Best For</b>", body_style)],
        [Paragraph("<b>Wired USB-C</b>", body_style), Paragraph("Plug USB-C cable into PC", body_style), Paragraph("LED 1 & 4 Solid (X-Input)", body_style), Paragraph("Lowest Latency (<3ms)", body_style)],
        [Paragraph("<b>Bluetooth Android</b>", body_style), Paragraph("Hold <b>A + HOME</b> for 2 sec", body_style), Paragraph("LED 1 & 2 Flash -> Pair 'Gamepad'", body_style), Paragraph("Wireless standard", body_style)],
        [Paragraph("<b>Bluetooth iOS/Xbox</b>", body_style), Paragraph("Hold <b>B + HOME</b> for 2 sec", body_style), Paragraph("LED 2 & 3 Flash -> 'Xbox Wireless'", body_style), Paragraph("Wireless Xbox mode", body_style)],
        [Paragraph("<b>Switch Pro Mode</b>", body_style), Paragraph("Hold rear <b>SYNC</b> button 2 sec", body_style), Paragraph("Running LEDs -> 'Pro Controller'", body_style), Paragraph("6-Axis Gyro Active", body_style)],
        [Paragraph("<b>Rear Paddles M1/M2</b>", body_style), Paragraph("Hold <b>+</b> and <b>M1</b> for 2 sec -> tap desired button -> tap M1", body_style), Paragraph("Vibrates on assign", body_style), Paragraph("Street Fighter EX / Macros", body_style)],
        [Paragraph("<b>Turbo Function</b>", body_style), Paragraph("Hold <b>T</b> + Action button (A/B/X/Y/L/R). Cycle 3 speeds via R-Stick Up/Down.", body_style), Paragraph("5, 12, or 20 shots/sec", body_style), Paragraph("Arcade Shmups & Rapid Fire", body_style)]
    ]
    t2 = Table(pad_table_data, colWidths=[1.4*inch, 2.2*inch, 2.1*inch, 1.7*inch])
    t2.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), LIGHT_BG),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#dfe6e9")),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('TOPPADDING', (0,0), (-1,-1), 3),
    ]))
    story.append(t2)
    story.append(Spacer(1, 6))

    # Universal Hotkeys Callout
    story.append(Paragraph("<b>Universal In-Game Hotkeys (Hold Player 1 Select / Back):</b>", h2_style))
    hotkey_data = [
        [Paragraph("<b>Select + Start (2x)</b>", body_style), Paragraph("Quit Game to Console Menu", body_style), Paragraph("<b>Select + R1 / L1</b>", body_style), Paragraph("Instant Save / Load State", body_style)],
        [Paragraph("<b>Select + X</b>", body_style), Paragraph("Open In-Game Quick Menu", body_style), Paragraph("<b>Select + L2 / R2</b>", body_style), Paragraph("Real-Time Rewind / Fast Forward", body_style)],
        [Paragraph("<b>Select + D-Pad Right/Left</b>", body_style), Paragraph("Next / Prev Save Slot", body_style), Paragraph("<b>Select + B</b>", body_style), Paragraph("Reset / Restart Game", body_style)]
    ]
    th = Table(hotkey_data, colWidths=[1.8*inch, 1.9*inch, 1.8*inch, 1.9*inch])
    th.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f1f2f6")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#ced6e0")),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('TOPPADDING', (0,0), (-1,-1), 3),
    ]))
    story.append(th)

    story.append(PageBreak())

    # Chapter 3: Street Fighter Master Move List
    story.append(Paragraph("<b>Chapter 3: Street Fighter Series Master Move Lists</b>", h1_style))
    story.append(Paragraph("Standard 6-Button Arcade Layout: <code>LP (Y), MP (X), HP (L1) | LK (B), MK (A), HK (R1)</code>", body_style))

    sf_moves = [
        [Paragraph("<b>Character</b>", body_style), Paragraph("<b>Special Moves Command Input</b>", body_style), Paragraph("<b>Super Combos & Critical Art</b>", body_style)],
        [Paragraph("<b>Ryu & Ken</b><br/>(Shotokan)", body_style), Paragraph("• <b>Hadoken:</b> ↓ ↘ → + Punch<br/>• <b>Shoryuken:</b> → ↓ ↘ + Punch<br/>• <b>Tatsumaki:</b> ↓ ↙ ← + Kick (Airborne in Turbo)", body_style), Paragraph("• <b>Shinku Hadoken (Ryu):</b> ↓ ↘ → ↓ ↘ → + Punch<br/>• <b>Shoryureppa (Ken):</b> ↓ ↘ → ↓ ↘ + Punch<br/>• <b>Shinryuken (Ken):</b> ↓ ↘ → ↓ ↘ + Kick", body_style)],
        [Paragraph("<b>Chun-Li</b><br/>(First Lady)", body_style), Paragraph("• <b>Lightning Legs:</b> Rapidly tap any Kick<br/>• <b>Kikoken:</b> ← ↙ ↓ ↘ → + Punch (or Charge ←, → + P)<br/>• <b>Spinning Bird Kick:</b> Charge ↓, ↑ + Kick", body_style), Paragraph("• <b>Senretsukyaku:</b> Charge ←, → ← → + Kick<br/>• <b>Kikosho:</b> ↓ ↘ → ↓ ↘ → + Punch<br/>• <b>Hoyoku-sen (SF3):</b> ↓ ↘ → ↓ ↘ → + Kick", body_style)],
        [Paragraph("<b>Guile</b><br/>(US Major)", body_style), Paragraph("• <b>Sonic Boom:</b> Charge ← for 2 sec, then → + Punch<br/>• <b>Flash Kick:</b> Charge ↓ for 2 sec, then ↑ + Kick", body_style), Paragraph("• <b>Somersault Strike:</b> Charge ↙, ↘ ↙ ↗ + Kick<br/>• <b>Sonic Hurricane:</b> Charge ←, → ← → + Punch", body_style)],
        [Paragraph("<b>Zangief</b><br/>(Red Cyclone)", body_style), Paragraph("• <b>Spinning Piledriver (SPD):</b> 360° rotation + Punch<br/>• <b>Double Lariat:</b> Press all 3 Punches (Y+X+L1)<br/>• <b>Banishing Flat:</b> → ↓ ↘ + Punch", body_style), Paragraph("• <b>Final Atomic Buster:</b> 720° (Two full circles) + Punch<br/><i>(Massive unblockable damage grab)</i>", body_style)],
        [Paragraph("<b>Akuma</b><br/>(Gouki)", body_style), Paragraph("• <b>Gohadoken / Air Hadoken:</b> ↓ ↘ → + Punch<br/>• <b>Goshoryuken:</b> → ↓ ↘ + Punch<br/>• <b>Ashura Senku (Teleport):</b> → ↓ ↘ + 3P or 3K", body_style), Paragraph("• <b>Raging Demon (Shun Goku Satsu):</b><br/><code>LP, LP, →, LK, HP</code><br/><i>(Unblockable command grab)</i>", code_style)]
    ]
    t3 = Table(sf_moves, colWidths=[1.3*inch, 3.1*inch, 3.0*inch])
    t3.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), LIGHT_BG),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#dfe6e9")),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t3)
    story.append(Spacer(1, 8))

    # Chapter 4: Mario Kart & Tekken Master Guide
    story.append(Paragraph("<b>Chapter 4: Mario Kart Shortcuts & Tekken 3D Arena Guide</b>", h1_style))
    
    kart_tekken_data = [
        [Paragraph("<b>Game / System</b>", body_style), Paragraph("<b>Pro Driving / Fighting Mechanics</b>", body_style), Paragraph("<b>Key Shortcuts & Combos</b>", body_style)],
        [Paragraph("<b>Mario Kart 64</b><br/>(Nintendo 64)", body_style), Paragraph("• <b>Rocket Start:</b> Hold A exactly as green light turns on.<br/>• <b>Mini-Turbo:</b> Hold R1 to slide + oscillate stick (Yellow -> Red Sparks) -> Release for boost.<br/>• <b>Trail Items:</b> Hold Z-Trigger to block Red Shells.", body_style), Paragraph("• <b>Rainbow Road Leap:</b> Hop left over rail at start to skip 60% of lap.<br/>• <b>Koopa Beach:</b> Mushroom boost into sandy rock tunnel.<br/>• <b>Wario Stadium:</b> Wall-hop over first dirt hill divider.", body_style)],
        [Paragraph("<b>Tekken 3</b><br/>(PlayStation 1)", body_style), Paragraph("• <b>4-Limb Notation:</b> <code>1=LP (Square), 2=RP (Triangle), 3=LK (Cross), 4=RK (Circle)</code><br/>• <b>3D Sidestep:</b> Double-tap Up or Down.<br/>• <b>Juggle Launchers:</b> Pop opponent in air for airborne strings.", body_style), Paragraph("• <b>Jin EWGF:</b> <code>→, N, ↓, ↘ + 2</code> (Lightning sparks launcher)<br/>• <b>Jin Hell Sweep:</b> <code>→, N, ↓, ↘ + 4, 4</code><br/>• <b>Paul Death Fist:</b> <code>↓, ↘, → + 2</code> (50% damage counter)<br/>• <b>King Giant Swing:</b> <code>→, ↘, ↓, ↙, ←, → + 1</code>", code_style)],
        [Paragraph("<b>Metal Slug 3 & Cadillacs</b><br/>(Arcade Co-Op)", body_style), Paragraph("• <b>Cadillacs Mustapha Kick:</b> Tap <code>→ → + Attack</code>.<br/>• <b>Metal Slug Tank Super:</b> <code>Jump + Attack + Grenade</code>.<br/>• <b>Weapon Duplication:</b> Keep firearms at 1 bullet.", body_style), Paragraph("• <b>Zombie Blood Vomit:</b> Get infected by zombie doctor in Stage 2 -> Press Grenade for 200x damage screen wipe beam.", body_style)]
    ]
    t4 = Table(kart_tekken_data, colWidths=[1.3*inch, 3.1*inch, 3.0*inch])
    t4.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), LIGHT_BG),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#dfe6e9")),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t4)

    doc.build(story)
    size_kb = os.path.getsize(filename) / 1024.0
    print(f"  SUCCESS: PDF Generated -> {filename} ({size_kb:.1f} KB)")
    print("=" * 70)

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "SkyWhale_Arcade_Master_Manual.pdf"
    build_pdf(out)
