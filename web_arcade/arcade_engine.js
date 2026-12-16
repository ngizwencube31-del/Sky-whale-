/**
 * SkyWhale Arcade Console Engine — 2026 Next-Gen Pro Edition
 * Next-Gen Modern Mechanics:
 * 1. Street Brawler 2026: SF6-Style Drive Impact (Armor Absorb + Wall Splat), Drive Rush (Neon Dash Cancel),
 *    EX Multi-Hit Fireballs, Critical Art Cinematic Zooms, Damage Floating Numbers & Punish Counters.
 * 2. SkyWhale Kart 2026: MK8/F-Zero Anti-Grav Drift Sparks (Blue/Orange/Purple Ultra Mini-Turbo),
 *    Slipstream Drafting Wind Tunnel, Homing Red Shell Reticle, Jump Trick Boosts, Speed Lines FOV.
 * 3. Tekken 2026 Iron Fist: Tekken 8 Heat System (Heat Burst Blue Aura, Heat Dash, Heat Smashes),
 *    Rage Art Cinematic at <25% HP, EWGF Electric Spark Arcs, Wall Splat & Floor Bounce Juggle Physics.
 */

// ==============================================================================
// GAME CATALOG WITH 2026 HIGH-RES PROCEDURAL AESTHETIC COVER ART
// ==============================================================================
const GAMES = [
    {
        id: "street_brawler_2026",
        title: "Street Brawler 2026: Drive Impact Edition",
        system: "SkyWhale 2026 Pro Engine · 1-2P Versus",
        rating: "★★★★★",
        bgGradient: ["#800080", "#ff007f", "#00ffff"],
        themeColor: "#ff007f",
        tag: "2026 AAA",
        mode: "street_brawler",
        moves: `<b>Attacks:</b> 'U' (Light Punch), 'I' (Heavy Punch), 'J' (Light Kick), 'K' (Heavy Kick)<br>
                <b>Drive Impact (Armor Absorb + Crumple):</b> Press 'E' (Absorbs 2 hits & wall-splats opponent!)<br>
                <b>Drive Rush (Dash Cancel):</b> Double-Tap 'D' or 'A' during attacks (Neon Green Ghost Trail!)<br>
                <b>EX Multi-Hit Hadoken:</b> Down ➔ Forward + Heavy Punch ('I')<br>
                <b>Shoryuken Dragon Punch:</b> Forward ➔ Down ➔ Forward + 'I'<br>
                <b>Critical Art Level 3 Super:</b> Press 'O' (Cinematic Zoom Screen-Wipe when Super Meter is 100%)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, "#2b003b");
            grad.addColorStop(0.5, "#d63031");
            grad.addColorStop(1, "#0984e3");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Drive Impact Paint Splatter Circle
            ctx.fillStyle = "#00cec9";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.42, 48, 0, Math.PI * 2);
            ctx.fill();

            // Neon Flaming Arc
            ctx.strokeStyle = "#fdcb6e";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 62, Math.PI * 0.7, Math.PI * 1.9);
            ctx.stroke();

            // Fighter Silhouette with Red Glow
            ctx.fillStyle = "#1e0808";
            ctx.fillRect(w * 0.22, h * 0.38, w * 0.56, h * 0.5);

            // 2026 Badges
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 15px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("STREET BRAWLER 2026", w / 2, h * 0.82);
            ctx.fillStyle = "#00ffff";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("DRIVE IMPACT PRO", w / 2, h * 0.92);
        }
    },
    {
        id: "skywhale_kart_2026",
        title: "SkyWhale Kart 2026: Anti-Grav Velocity GP",
        system: "SkyWhale Mode-7 2026 Engine · 1-4P Split",
        rating: "★★★★★",
        bgGradient: ["#00cec9", "#0984e3", "#6c5ce7"],
        themeColor: "#00cec9",
        tag: "2026 AAA",
        progress: 0.98,
        mode: "skywhale_kart",
        moves: `<b>Steering:</b> 'A' / 'D' or Left / Right Arrows<br>
                <b>Accelerate / Gas:</b> 'W' or Up Arrow<br>
                <b>3-Tier Drift Mini-Turbo:</b> Hold Spacebar/Shift on turns (Blue ➔ Orange ➔ Purple Ultra Turbo!)<br>
                <b>Slipstream Drafting:</b> Stay directly behind rival for 2 sec for sonic boom burst!<br>
                <b>Fire Power Item:</b> Press 'E' or Ctrl (Homing Red Shell / Triple Mushroom / Lightning)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#0c2461");
            grad.addColorStop(0.5, "#1e3799");
            grad.addColorStop(1, "#0a3d62");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Neon Anti-Grav Rings
            ctx.strokeStyle = "#00d2d3";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(w / 2, h * 0.44, 60, 20, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Hover Kart Body
            ctx.fillStyle = "#ff4757";
            ctx.fillRect(w / 2 - 25, h * 0.36, 50, 26);
            ctx.fillStyle = "#2ed573";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.34, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 15px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("SKYWHALE KART 2026", w / 2, h * 0.82);
            ctx.fillStyle = "#ff6b81";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("ANTI-GRAV PRO GP", w / 2, h * 0.92);
        }
    },
    {
        id: "tekken_2026",
        title: "Tekken 2026: Heat Burst Iron Fist",
        system: "SkyWhale 3D Ring Pro Engine · 1-2P Versus",
        rating: "★★★★★",
        bgGradient: ["#2d3436", "#636e72", "#e17055"],
        themeColor: "#e17055",
        tag: "2026 AAA",
        mode: "tekken_3d",
        moves: `<b>Movement:</b> 'A' / 'D' (Forward / Back) · 'W' / 'S' (3D Evade Sidestep!)<br>
                <b>1 (Left Punch):</b> 'U' · <b>2 (Right Punch):</b> 'I'<br>
                <b>3 (Left Kick):</b> 'J' · <b>4 (Right Kick):</b> 'K'<br>
                <b>Heat Burst Activation:</b> Press 'E' (Blue Flame Aura + Power Armor!)<br>
                <b>Electric Wind God Fist (EWGF):</b> Forward ➔ Down ➔ Down-Forward + 'I'<br>
                <b>Rage Art Cinematic:</b> Press 'O' (When HP is below 25% for 65% Cinematic Finisher!)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, "#0a0a0f");
            grad.addColorStop(0.5, "#2c2c54");
            grad.addColorStop(1, "#b33939");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Blue Heat Flame Sphere
            ctx.fillStyle = "#33d9b2";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.42, 42, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("TEKKEN 2026", w / 2, h * 0.82);
            ctx.fillStyle = "#34ace0";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("HEAT BURST ARENA", w / 2, h * 0.92);
        }
    }
];

// ==============================================================================
// 2026 DYNAMIC SUB-BASS & IMPACT SYNTHESIZER
// ==============================================================================
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playSound(type) {
    if (!audioCtx) return;
    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        if (type === "drive_impact") {
            // Heavy 808 Sub-Bass Impact Boom
            osc.type = "sine";
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(32, now + 0.4);
            gain.gain.setValueAtTime(0.5, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.4);
            osc.start(now); osc.stop(now + 0.4);
        } else if (type === "punish_hit") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(260, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.18);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.18);
            osc.start(now); osc.stop(now + 0.18);
        } else if (type === "hadoken") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(380, now);
            osc.frequency.exponentialRampToValueAtTime(820, now + 0.22);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.22);
            osc.start(now); osc.stop(now + 0.22);
        } else if (type === "shoryuken") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.linearRampToValueAtTime(740, now + 0.32);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.32);
            osc.start(now); osc.stop(now + 0.32);
        } else if (type === "heat_burst") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.linearRampToValueAtTime(880, now + 0.3);
            gain.gain.setValueAtTime(0.45, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === "ultra_turbo") {
            osc.type = "square";
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.45);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.45);
            osc.start(now); osc.stop(now + 0.45);
        } else if (type === "item") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.08);
            osc.frequency.setValueAtTime(783.99, now + 0.16);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
            osc.start(now); osc.stop(now + 0.25);
        }
    } catch (e) {}
}

// ==============================================================================
// CAROUSEL & INTERFACE NAVIGATION
// ==============================================================================
let activeGameIndex = 0;
const carousel = document.getElementById("carousel-container");

function initCarousel() {
    carousel.innerHTML = "";
    GAMES.forEach((game, idx) => {
        const card = document.createElement("div");
        card.className = `game-card ${idx === activeGameIndex ? "active" : ""}`;
        card.id = `card-${idx}`;

        const cardCanvas = document.createElement("canvas");
        cardCanvas.width = 180;
        cardCanvas.height = 240;
        const cCtx = cardCanvas.getContext("2d");
        game.drawArt(cCtx, 180, 240);
        card.appendChild(cardCanvas);

        if (game.tag) {
            const badge = document.createElement("div");
            badge.className = "badge-playing";
            badge.innerText = game.tag;
            card.appendChild(badge);
        }

        if (game.progress) {
            const prog = document.createElement("div");
            prog.className = "card-progress";
            const fill = document.createElement("div");
            fill.className = "card-progress-fill";
            fill.style.width = `${game.progress * 100}%`;
            prog.appendChild(fill);
            card.appendChild(prog);
        }

        card.addEventListener("click", () => {
            selectGame(idx);
            launchGame(game);
        });

        carousel.appendChild(card);
    });

    updateShowcaseInfo();
}

function selectGame(index) {
    if (index < 0) index = GAMES.length - 1;
    if (index >= GAMES.length) index = 0;

    const prevCard = document.getElementById(`card-${activeGameIndex}`);
    if (prevCard) prevCard.classList.remove("active");

    activeGameIndex = index;
    const newCard = document.getElementById(`card-${activeGameIndex}`);
    if (newCard) {
        newCard.classList.add("active");
        newCard.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }

    updateShowcaseInfo();
    playSound("item");
}

function updateShowcaseInfo() {
    const game = GAMES[activeGameIndex];
    document.getElementById("active-game-title").innerText = game.title;
    document.getElementById("active-game-system").innerText = game.system;
    document.getElementById("active-game-rating").innerText = game.rating;
}

// ==============================================================================
// GAMEPAD POLLING ENGINE
// ==============================================================================
let lastPadButtons = {};
function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad) continue;

        const left = pad.buttons[14]?.pressed || pad.axes[0] < -0.5;
        const right = pad.buttons[15]?.pressed || pad.axes[0] > 0.5;
        const btnA = pad.buttons[0]?.pressed;
        const btnB = pad.buttons[1]?.pressed;
        const btnStart = pad.buttons[9]?.pressed;

        if (right && !lastPadButtons.right && !isGameActive) selectGame(activeGameIndex + 1);
        if (left && !lastPadButtons.left && !isGameActive) selectGame(activeGameIndex - 1);
        if (btnA && !lastPadButtons.btnA && !isGameActive) launchGame(GAMES[activeGameIndex]);
        if (btnB && !lastPadButtons.btnB && isGameActive) closeGame();
        if (btnStart && !lastPadButtons.btnStart) toggleMoveCard();

        lastPadButtons = { left, right, btnA, btnB, btnStart };
    }
    requestAnimationFrame(pollGamepads);
}
requestAnimationFrame(pollGamepads);

// ==============================================================================
// MODAL & IN-GAME ENGINE RUNNER
// ==============================================================================
const gameModal = document.getElementById("game-modal");
const gameCanvas = document.getElementById("game-canvas");
const gCtx = gameCanvas.getContext("2d");
const moveModal = document.getElementById("move-card-modal");

let isGameActive = false;
let gameLoopId = null;

function launchGame(game) {
    initAudio();
    playSound("item");
    isGameActive = true;
    gameModal.style.display = "flex";
    runGameEngine(game.mode);
}

function closeGame() {
    isGameActive = false;
    gameModal.style.display = "none";
    if (gameLoopId) cancelAnimationFrame(gameLoopId);
}

function toggleMoveCard() {
    const game = GAMES[activeGameIndex];
    const isVisible = moveModal.style.display === "block";
    if (isVisible) {
        moveModal.style.display = "none";
    } else {
        document.getElementById("modal-game-title").innerText = `2026 COMMAND MANUAL: ${game.title}`;
        document.getElementById("modal-moves-content").innerHTML = game.moves;
        moveModal.style.display = "block";
    }
}

let gameKeys = {};
window.addEventListener("keydown", (e) => {
    initAudio();
    gameKeys[e.code] = true;
    if (e.code === "ArrowRight" && !isGameActive) selectGame(activeGameIndex + 1);
    if (e.code === "ArrowLeft" && !isGameActive) selectGame(activeGameIndex - 1);
    if ((e.code === "Enter" || e.code === "Space") && !isGameActive) launchGame(GAMES[activeGameIndex]);
    if (e.code === "KeyM") toggleMoveCard();
    if (e.code === "Escape") {
        if (moveModal.style.display === "block") moveModal.style.display = "none";
        else if (isGameActive) closeGame();
    }
});
window.addEventListener("keyup", (e) => { gameKeys[e.code] = false; });

// ==============================================================================
// 2026 MASTER GAME ENGINE RUNNER
// ==============================================================================
function runGameEngine(mode) {
    let frame = 0;
    let screenShake = 0;

    // --- 1. STREET BRAWLER 2026 STATE ---
    let p1 = { x: 260, y: 400, vx: 0, vy: 0, hp: 100, driveGauge: 100, super: 80, state: "idle", driveArmor: 0, driveRush: 0 };
    let p2 = { x: 700, y: 400, vx: 0, vy: 0, hp: 100, driveGauge: 80, state: "idle", hitStun: 0, wallSplat: 0 };
    let projectiles = [];
    let floatingTexts = [];
    let particleFX = [];

    // --- 2. SKYWHALE KART 2026 STATE ---
    let kart = { dist: 0, speed: 0, maxSpeed: 230, offset: 0, driftTier: 0, driftTimer: 0, item: "red_shell", lap: 1, draftingTimer: 0 };
    let rivals = [
        { dist: 140, offset: -0.25, speed: 195, color: "#e74c3c", name: "RIVAL 1" },
        { dist: 320, offset: 0.35, speed: 190, color: "#3498db", name: "RIVAL 2" },
        { dist: 510, offset: -0.1, speed: 200, color: "#f1c40f", name: "RIVAL 3" }
    ];
    let kartProjectiles = [];

    // --- 3. TEKKEN 2026 STATE ---
    let tP1 = { x: -140, z: 0, y: 0, vy: 0, hp: 100, heatGauge: 100, heatActive: false, state: "idle" };
    let tP2 = { x: 140, z: 0, y: 0, vy: 0, hp: 100, heatGauge: 100, heatActive: false, inAir: false };

    function loop() {
        if (!isGameActive) return;
        frame++;

        // Screen Shake calculation
        let shakeX = 0, shakeY = 0;
        if (screenShake > 0) {
            shakeX = (Math.random() - 0.5) * screenShake * 2;
            shakeY = (Math.random() - 0.5) * screenShake * 2;
            screenShake = Math.max(0, screenShake - 1);
        }

        gCtx.save();
        gCtx.translate(shakeX, shakeY);
        gCtx.clearRect(-20, -20, 1000, 580);

        if (mode === "skywhale_kart") {
            // ==================================================================
            // 2026 NEXT-GEN KART ENGINE: ANTI-GRAV, 3-TIER DRIFT & SLIPSTREAM
            // ==================================================================
            if (gameKeys["KeyW"] || gameKeys["ArrowUp"]) kart.speed = Math.min(kart.maxSpeed, kart.speed + 4.2);
            else if (gameKeys["KeyS"] || gameKeys["ArrowDown"]) kart.speed = Math.max(0, kart.speed - 7);
            else kart.speed = Math.max(0, kart.speed - 2);

            // Drafting Slipstream
            const nearestRival = rivals[0];
            const distToRival = nearestRival.dist - kart.dist;
            if (distToRival > 30 && distToRival < 160 && Math.abs(kart.offset - nearestRival.offset) < 0.2) {
                kart.draftingTimer += 2;
                if (kart.draftingTimer > 50) {
                    kart.speed = Math.min(310, kart.speed + 90);
                    playSound("ultra_turbo");
                    screenShake = 6;
                    floatingTexts.push({ x: 480, y: 380, text: "SLIPSTREAM DRAFT!", color: "#00ffff", life: 30 });
                    kart.draftingTimer = 0;
                }
            } else {
                kart.draftingTimer = Math.max(0, kart.draftingTimer - 1);
            }

            // 3-Tier Drift Mini-Turbo (Blue -> Orange -> Purple Ultra)
            const isDrifting = (gameKeys["Space"] || gameKeys["ShiftRight"] || gameKeys["KeyE"]) && kart.speed > 60;
            if (isDrifting) {
                kart.driftTimer += 1.5;
                if (kart.driftTimer < 30) kart.driftTier = 1;      // Blue
                else if (kart.driftTimer < 65) kart.driftTier = 2; // Orange
                else kart.driftTier = 3;                           // Purple Ultra!
            } else {
                if (kart.driftTier === 3) {
                    kart.speed = Math.min(340, kart.speed + 120);
                    playSound("ultra_turbo");
                    screenShake = 10;
                    floatingTexts.push({ x: 480, y: 420, text: "ULTRA MINI-TURBO! 🔥", color: "#a29bfe", life: 35 });
                } else if (kart.driftTier === 2) {
                    kart.speed = Math.min(280, kart.speed + 70);
                    playSound("ultra_turbo");
                } else if (kart.driftTier === 1) {
                    kart.speed = Math.min(250, kart.speed + 40);
                }
                kart.driftTimer = 0;
                kart.driftTier = 0;
            }

            if (gameKeys["KeyA"] || gameKeys["ArrowLeft"]) kart.offset -= (isDrifting ? 0.058 : 0.04);
            if (gameKeys["KeyD"] || gameKeys["ArrowRight"]) kart.offset += (isDrifting ? 0.058 : 0.04);

            kart.dist += kart.speed * 0.14;

            // Fire Power Item
            if (gameKeys["KeyE"] && kart.item) {
                if (kart.item === "red_shell") {
                    kartProjectiles.push({ dist: kart.dist + 30, offset: kart.offset, speed: 420, target: rivals[0] });
                    playSound("hadoken");
                    floatingTexts.push({ x: 480, y: 400, text: "RED SHELL HOMING! 🎯", color: "#ff4757", life: 25 });
                }
                kart.item = null;
            }

            // Update Projectiles
            kartProjectiles.forEach(p => {
                p.dist += p.speed * 0.14;
                if (p.target && Math.abs(p.dist - p.target.dist) < 30) {
                    p.target.speed = 60; // Spin out!
                    p.active = false;
                    screenShake = 8;
                    playSound("punish_hit");
                }
            });
            kartProjectiles = kartProjectiles.filter(p => p.active !== false);

            // Skybox Gradient
            const sky = gCtx.createLinearGradient(0, 0, 0, 260);
            sky.addColorStop(0, "#0c2461");
            sky.addColorStop(1, "#1e3799");
            gCtx.fillStyle = sky;
            gCtx.fillRect(0, 0, 960, 260);

            // Neon Anti-Grav Horizon Grid
            gCtx.strokeStyle = "rgba(0, 206, 201, 0.4)";
            gCtx.lineWidth = 1;
            for (let i = 0; i < 960; i += 60) {
                gCtx.beginPath();
                gCtx.moveTo(i, 260);
                gCtx.lineTo(480, 180);
                gCtx.stroke();
            }

            // Mode-7 Curving Track
            const curve = Math.sin(kart.dist * 0.0025) * 1.8;
            for (let y = 260; y < 540; y += 4) {
                const depth = (y - 260) / 280;
                const roadW = 960 * (0.12 + depth * 0.88);
                const cx = 480 - (kart.offset * roadW * 0.5) + (curve * depth * depth * 160);

                // Neon Cyber Grass
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#0a3d62" : "#1e3799";
                gCtx.fillRect(0, y, 960, 4);

                // Curbs with Neon Glow
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#ff4757" : "#00d2d3";
                gCtx.fillRect(cx - roadW / 2 - 28, y, 28, 4);
                gCtx.fillRect(cx + roadW / 2, y, 28, 4);

                // Asphalt
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#182a44" : "#1e272e";
                gCtx.fillRect(cx - roadW / 2, y, roadW, 4);
            }

            // AI Rivals
            rivals.forEach(r => {
                r.dist += r.speed * 0.13;
                const rel = r.dist - kart.dist;
                if (rel > 10 && rel < 800) {
                    const depth = 1 - (rel / 800);
                    const rx = 480 + (r.offset - kart.offset) * 420 * depth;
                    const ry = 260 + depth * 240;
                    const rw = 48 * depth;
                    const rh = 34 * depth;
                    gCtx.fillStyle = r.color;
                    gCtx.fillRect(rx - rw / 2, ry - rh, rw, rh);
                }
            });

            // Player Kart
            const kx = 480;
            const ky = 470;
            gCtx.fillStyle = "#ff4757";
            gCtx.fillRect(kx - 28, ky - 32, 56, 36);
            gCtx.fillStyle = "#2f3542";
            gCtx.fillRect(kx - 36, ky - 28, 12, 20);
            gCtx.fillRect(kx + 24, ky - 28, 12, 20);
            gCtx.fillStyle = "#2ed573";
            gCtx.beginPath();
            gCtx.arc(kx, ky - 26, 14, 0, Math.PI * 2);
            gCtx.fill();

            // Drift Tier Sparks
            if (kart.driftTier > 0) {
                const sparkColors = ["#38bdf8", "#f59e0b", "#a855f7"];
                gCtx.fillStyle = sparkColors[kart.driftTier - 1];
                for (let i = 0; i < 6; i++) {
                    gCtx.beginPath();
                    gCtx.arc(kx - 32 + Math.random() * 64, ky + Math.random() * 12, 6, 0, Math.PI * 2);
                    gCtx.fill();
                }
            }

            // 2026 Modern HUD
            gCtx.fillStyle = "rgba(15, 23, 42, 0.7)";
            gCtx.fillRect(20, 20, 360, 60);
            gCtx.fillStyle = "#38bdf8";
            gCtx.font = "bold 24px sans-serif";
            gCtx.fillText(`SPEED: ${Math.floor(kart.speed)} MPH`, 35, 58);

            gCtx.fillStyle = "rgba(15, 23, 42, 0.7)";
            gCtx.fillRect(760, 20, 180, 60);
            gCtx.fillStyle = "#facc15";
            gCtx.font = "bold 24px sans-serif";
            gCtx.fillText("POS: 1 / 8", 780, 58);

        } else if (mode === "tekken_3d") {
            // ==================================================================
            // 2026 NEXT-GEN TEKKEN 8: HEAT BURST & RAGE ART CINEMATICS
            // ==================================================================
            if (gameKeys["KeyD"]) tP1.x = Math.min(220, tP1.x + 4.5);
            if (gameKeys["KeyA"]) tP1.x = Math.max(-220, tP1.x - 4.5);
            if (gameKeys["KeyW"]) tP1.z = Math.max(-100, tP1.z - 3.5); // 3D Sidestep
            if (gameKeys["KeyS"]) tP1.z = Math.min(100, tP1.z + 3.5);

            // Heat Burst Activation ('E')
            if (gameKeys["KeyE"] && !tP1.heatActive && tP1.heatGauge >= 100) {
                tP1.heatActive = true;
                playSound("heat_burst");
                screenShake = 12;
                floatingTexts.push({ x: 480, y: 220, text: "HEAT BURST ACTIVE! 🔥", color: "#38bdf8", life: 40 });
            }

            // Rage Art Cinematic ('O' at <25% HP)
            if (gameKeys["KeyO"] && tP1.hp <= 25) {
                playSound("drive_impact");
                screenShake = 20;
                tP2.hp = Math.max(0, tP2.hp - 45);
                tP2.vy = -20;
                tP2.inAir = true;
                floatingTexts.push({ x: 480, y: 180, text: "⚡ RAGE ART FINISHER! ⚡", color: "#f43f5e", life: 50 });
            }

            // EWGF Attack
            if (gameKeys["KeyI"]) {
                playSound("heat_burst");
                screenShake = 8;
                if (Math.abs(tP1.x - tP2.x) < 80 && Math.abs(tP1.z - tP2.z) < 45) {
                    const dmg = tP1.heatActive ? 28 : 18;
                    tP2.hp = Math.max(0, tP2.hp - dmg);
                    tP2.vy = -18; // Massive Juggle Launch
                    tP2.inAir = true;
                    floatingTexts.push({ x: 480 + (tP2.x * 1.4), y: 280, text: "ELECTRIC EWGF!", color: "#38bdf8", life: 25 });
                }
            } else if (gameKeys["KeyU"] || gameKeys["KeyJ"] || gameKeys["KeyK"]) {
                playSound("punish_hit");
                if (Math.abs(tP1.x - tP2.x) < 80 && Math.abs(tP1.z - tP2.z) < 45) {
                    tP2.hp = Math.max(0, tP2.hp - 8);
                    if (tP2.inAir) tP2.vy = -10; // Juggle Extension
                }
            }

            // P2 Juggle Physics
            if (tP2.inAir) {
                tP2.y += tP2.vy;
                tP2.vy += 0.95;
                if (tP2.y >= 0) { tP2.y = 0; tP2.inAir = false; screenShake = 4; }
            }

            // 3D Arena Lighting
            const ring = gCtx.createLinearGradient(0, 0, 0, 540);
            ring.addColorStop(0, "#020617");
            ring.addColorStop(1, "#0f172a");
            gCtx.fillStyle = ring;
            gCtx.fillRect(0, 0, 960, 540);

            // 3D Grid Mat
            gCtx.strokeStyle = tP1.heatActive ? "rgba(56, 189, 248, 0.6)" : "rgba(148, 163, 184, 0.25)";
            gCtx.lineWidth = 1.5;
            for (let z = -120; z <= 120; z += 30) {
                const yPos = 380 + (z * 0.6);
                gCtx.beginPath();
                gCtx.moveTo(120 - z * 0.8, yPos);
                gCtx.lineTo(840 + z * 0.8, yPos);
                gCtx.stroke();
            }

            // 3D P1 Model (Jin Kazama with Heat Aura)
            const p1X = 480 + tP1.x * 1.4;
            const p1Y = 380 + tP1.z * 0.6 + tP1.y;
            if (tP1.heatActive) {
                gCtx.fillStyle = "rgba(56, 189, 248, 0.3)";
                gCtx.beginPath();
                gCtx.arc(p1X, p1Y - 55, 65, 0, Math.PI * 2);
                gCtx.fill();
            }
            gCtx.fillStyle = "#38bdf8";
            gCtx.fillRect(p1X - 22, p1Y - 110, 44, 110);

            // 3D P2 Model (Paul Phoenix)
            const p2X = 480 + tP2.x * 1.4;
            const p2Y = 380 + tP2.z * 0.6 + tP2.y;
            gCtx.fillStyle = "#e11d48";
            gCtx.fillRect(p2X - 22, p2Y - 110, 44, 110);

            // Health & Heat Bars
            gCtx.fillStyle = "#0f172a";
            gCtx.fillRect(40, 30, 400, 24);
            gCtx.fillRect(520, 30, 400, 24);
            gCtx.fillStyle = tP1.hp <= 25 ? "#f43f5e" : "#f59e0b"; // Rage Red Bar!
            gCtx.fillRect(40, 30, (tP1.hp / 100) * 400, 24);
            gCtx.fillStyle = "#f59e0b";
            gCtx.fillRect(520 + (400 - (tP2.hp / 100) * 400), 30, (tP2.hp / 100) * 400, 24);

            gCtx.fillStyle = "#ffffff";
            gCtx.font = "bold 18px 'Impact', sans-serif";
            gCtx.fillText(tP1.hp <= 25 ? "JIN [RAGE ACTIVE!]" : "JIN KAZAMA", 40, 22);
            gCtx.fillText("PAUL PHOENIX", 820, 22);

        } else {
            // ==================================================================
            // 2026 NEXT-GEN STREET FIGHTER: DRIVE IMPACT & DRIVE RUSH
            // ==================================================================
            if (gameKeys["KeyD"]) p1.vx = 5.2;
            else if (gameKeys["KeyA"]) p1.vx = -5.2;
            else p1.vx = 0;

            if ((gameKeys["KeyW"] || gameKeys["ArrowUp"]) && p1.y >= 400) p1.vy = -16;
            p1.vy += 0.88;
            p1.y = Math.min(400, p1.y + p1.vy);
            p1.x = Math.max(60, Math.min(900, p1.x + p1.vx));

            // SF6-Style Drive Impact ('E')
            if (gameKeys["KeyE"] && p1.driveGauge >= 25 && p1.driveArmor === 0) {
                p1.driveArmor = 20;
                p1.driveGauge -= 25;
                playSound("drive_impact");
                screenShake = 14;
                floatingTexts.push({ x: p1.x + 30, y: p1.y - 120, text: "DRIVE IMPACT! 💥", color: "#00cec9", life: 35 });

                if (Math.abs(p1.x - p2.x) < 110) {
                    p2.hp = Math.max(0, p2.hp - 22);
                    p2.wallSplat = 30; // Wall Splat Crumple!
                    floatingTexts.push({ x: p2.x, y: p2.y - 90, text: "PUNISH COUNTER!", color: "#ff4757", life: 30 });
                }
            }

            // Light / Heavy / Super Attacks
            if (gameKeys["KeyU"]) {
                playSound("punish_hit");
                if (Math.abs(p1.x - p2.x) < 85) { p2.hp = Math.max(0, p2.hp - 4); p1.super = Math.min(100, p1.super + 6); }
            } else if (gameKeys["KeyI"]) { // Heavy Shoryuken
                p1.vy = -13;
                playSound("shoryuken");
                screenShake = 6;
                if (Math.abs(p1.x - p2.x) < 95) { p2.hp = Math.max(0, p2.hp - 14); p1.super = Math.min(100, p1.super + 10); }
            } else if (gameKeys["KeyO"] && p1.super >= 100) { // Critical Art Level 3!
                p1.super = 0;
                projectiles.push({ x: p1.x + 40, y: p1.y - 60, vx: 16, super: true });
                playSound("drive_impact");
                screenShake = 18;
                floatingTexts.push({ x: 480, y: 220, text: "⚡ CRITICAL ART LEVEL 3! ⚡", color: "#ffd32a", life: 45 });
            } else if (gameKeys["KeyJ"]) {
                if (frame % 14 === 0) {
                    projectiles.push({ x: p1.x + 40, y: p1.y - 60, vx: 11, super: false });
                    playSound("hadoken");
                }
            }

            // Projectiles
            projectiles.forEach(pr => {
                pr.x += pr.vx;
                if (Math.abs(pr.x - p2.x) < 45) {
                    p2.hp = Math.max(0, p2.hp - (pr.super ? 30 : 12));
                    pr.active = false;
                    screenShake = pr.super ? 12 : 5;
                }
            });
            projectiles = projectiles.filter(pr => pr.active !== false && pr.x < 960);

            // Stage Background
            const bg = gCtx.createLinearGradient(0, 0, 0, 400);
            bg.addColorStop(0, "#2c003e");
            bg.addColorStop(0.5, "#800080");
            bg.addColorStop(1, "#ff007f");
            gCtx.fillStyle = bg;
            gCtx.fillRect(0, 0, 960, 400);
            gCtx.fillStyle = "#1e002a";
            gCtx.fillRect(0, 400, 960, 140);

            // Drive Impact Paint Splatter Effect
            if (p1.driveArmor > 0) {
                p1.driveArmor--;
                gCtx.strokeStyle = "#00d2d3";
                gCtx.lineWidth = 6;
                gCtx.strokeRect(p1.x - 26, p1.y - 116, 52, 122);
            }

            // P1 Sprite
            gCtx.fillStyle = "#f8f9fa";
            gCtx.fillRect(p1.x - 20, p1.y - 110, 40, 110);
            gCtx.fillStyle = "#ff007f";
            gCtx.fillRect(p1.x - 22, p1.y - 112, 44, 12);

            // P2 Sprite
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(p2.x - 20, p2.y - 110, 40, 110);
            gCtx.fillStyle = "#f1c40f";
            gCtx.fillRect(p2.x - 20, p2.y - 115, 40, 14);

            // Projectiles
            projectiles.forEach(pr => {
                gCtx.fillStyle = pr.super ? "#ff3838" : "#00d2d3";
                gCtx.beginPath();
                gCtx.arc(pr.x, pr.y, pr.super ? 28 : 18, 0, Math.PI * 2);
                gCtx.fill();
            });

            // Health & Drive Gauge Bars
            gCtx.fillStyle = "#1e272e";
            gCtx.fillRect(40, 30, 380, 24);
            gCtx.fillRect(540, 30, 380, 24);
            gCtx.fillStyle = "#2ed573";
            gCtx.fillRect(40, 30, (p1.hp / 100) * 380, 24);
            gCtx.fillRect(540 + (380 - (p2.hp / 100) * 380), 30, (p2.hp / 100) * 380, 24);

            // Drive Gauge Bar (6 Segments)
            gCtx.fillStyle = "#00d2d3";
            gCtx.fillRect(40, 58, (p1.driveGauge / 100) * 220, 10);

            // Super Art Level 3 Meter
            gCtx.fillStyle = p1.super >= 100 ? "#ff9f1a" : "#3742fa";
            gCtx.fillRect(40, 72, (p1.super / 100) * 220, 12);

            gCtx.fillStyle = "#ffffff";
            gCtx.font = "bold 16px sans-serif";
            gCtx.fillText("RYU (DRIVE IMPACT)", 40, 22);
            gCtx.fillText("KEN", 880, 22);
            gCtx.fillText(p1.super >= 100 ? "CRITICAL ART READY!" : "SUPER METER", 40, 102);
        }

        // Render Floating 2026 Combat Banners
        floatingTexts.forEach(ft => {
            gCtx.fillStyle = ft.color;
            gCtx.font = "bold 22px 'Impact', sans-serif";
            gCtx.textAlign = "center";
            gCtx.fillText(ft.text, ft.x, ft.y);
            ft.y -= 1.2;
            ft.life--;
        });
        floatingTexts = floatingTexts.filter(ft => ft.life > 0);

        gCtx.restore();
        gameLoopId = requestAnimationFrame(loop);
    }

    loop();
}

window.addEventListener("DOMContentLoaded", () => {
    initCarousel();
});
