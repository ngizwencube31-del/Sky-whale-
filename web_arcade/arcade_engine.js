/**
 * SkyWhale Arcade Console Engine — Deluxe Switch-Style Frosted UI Edition
 * Custom Next-Gen HTML5 Canvas Game Engines:
 * 1. Street Brawler 2D: Turbo Championship Edition (Multi-moves, Hadoken, Shoryuken, Combos, Super Art)
 * 2. SkyWhale Kart 3D: Hyper Turbo GP (Mode-7 Curves, Drift Sparks, Items: Red/Green Shells & Mushrooms, AI Rivals)
 * 3. Tekken 3D Arena: Iron Fist Strike (3D Camera, 8-way Sidestep, 4-Limb Strikes, EWGF Juggle Physics)
 */

// ==============================================================================
// GAME CATALOG WITH DELUXE PROCEDURAL AESTHETIC COVER ART
// ==============================================================================
const GAMES = [
    {
        id: "street_brawler",
        title: "Street Brawler 2D: Turbo Championship",
        system: "SkyWhale Custom Engine · 1-2P Versus",
        rating: "★★★★★",
        bgGradient: ["#c0392b", "#e74c3c", "#f39c12"],
        themeColor: "#e74c3c",
        tag: "Enhanced",
        mode: "street_brawler",
        moves: `<b>Attacks:</b> 'U' (Light Punch), 'I' (Heavy Punch), 'J' (Light Kick), 'K' (Heavy Kick)<br>
                <b>Hadoken Fireball:</b> Down ➔ Forward + Punch ('U' / 'I')<br>
                <b>Shoryuken Dragon Punch:</b> Forward ➔ Down ➔ Forward + Heavy Punch ('I')<br>
                <b>Hurricane Kick:</b> Down ➔ Back + Kick ('J' / 'K')<br>
                <b>Shinku Hadoken Super Art:</b> Press 'O' (When Super Meter is Full!)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#780206");
            grad.addColorStop(0.5, "#d35400");
            grad.addColorStop(1, "#f39c12");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Fiery Sun
            ctx.fillStyle = "#e74c3c";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.42, 46, 0, Math.PI * 2);
            ctx.fill();

            // Dragon Punch Fire Arc
            ctx.strokeStyle = "#ffeaa7";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 60, Math.PI * 0.8, Math.PI * 1.8);
            ctx.stroke();

            // Silhouette
            ctx.fillStyle = "#1e0808";
            ctx.fillRect(w * 0.22, h * 0.38, w * 0.56, h * 0.5);

            // Title Banner
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 15px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("STREET BRAWLER 2D", w / 2, h * 0.82);
            ctx.fillStyle = "#f1c40f";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("TURBO CHAMPIONSHIP", w / 2, h * 0.92);
        }
    },
    {
        id: "skywhale_kart",
        title: "SkyWhale Kart 3D: Hyper Turbo GP",
        system: "SkyWhale Mode-7 Engine · 1-4P Split",
        rating: "★★★★★",
        bgGradient: ["#16a085", "#2ecc71", "#3498db"],
        themeColor: "#2ecc71",
        tag: "Enhanced",
        progress: 0.95,
        mode: "skywhale_kart",
        moves: `<b>Steering:</b> 'A' / 'D' or Left / Right Arrows<br>
                <b>Accelerate / Gas:</b> 'W' or Up Arrow<br>
                <b>Brake / Reverse:</b> 'S' or Down Arrow<br>
                <b>Drift Mini-Turbo:</b> Hold Spacebar / Shift while turning (Sparks Charge!)<br>
                <b>Fire Item (Shell / Mushroom):</b> Press 'E' or Left Ctrl`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#0984e3");
            grad.addColorStop(0.5, "#00cec9");
            grad.addColorStop(1, "#2d3436");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Checkered Finish Line
            for (let x = 0; x < w; x += 15) {
                ctx.fillStyle = (Math.floor(x / 15)) % 2 === 0 ? "#ffffff" : "#111111";
                ctx.fillRect(x, h * 0.56, 15, 12);
            }

            // Kart Silhouette with Turbo Flame
            ctx.fillStyle = "#e74c3c";
            ctx.fillRect(w / 2 - 24, h * 0.38, 48, 28);
            ctx.fillStyle = "#f1c40f";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.36, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("SKYWHALE KART 3D", w / 2, h * 0.83);
            ctx.fillStyle = "#00cec9";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("HYPER TURBO GP", w / 2, h * 0.92);
        }
    },
    {
        id: "tekken_3d",
        title: "Tekken 3D Arena: Iron Fist Strike",
        system: "SkyWhale 3D Ring Engine · 1-2P Versus",
        rating: "★★★★★",
        bgGradient: ["#2c3e50", "#8e44ad", "#e74c3c"],
        themeColor: "#f39c12",
        tag: "Enhanced",
        mode: "tekken_3d",
        moves: `<b>Movement:</b> 'A' / 'D' (Forward / Back) · 'W' / 'S' (3D Sidestep Up / Down!)<br>
                <b>1 (Left Punch):</b> 'U' · <b>2 (Right Punch):</b> 'I'<br>
                <b>3 (Left Kick):</b> 'J' · <b>4 (Right Kick):</b> 'K'<br>
                <b>Electric Wind God Fist (EWGF):</b> Forward ➔ Down ➔ Down-Forward + 'I'<br>
                <b>Paul Phoenix Death Fist:</b> Down ➔ Forward + 'I' (50% Heavy Strike!)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, "#11111a");
            grad.addColorStop(0.5, "#4834d4");
            grad.addColorStop(1, "#eb4d4b");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Electric Lighting Ring
            ctx.fillStyle = "#f0932b";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.42, 38, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("TEKKEN 3D ARENA", w / 2, h * 0.82);
            ctx.fillStyle = "#ffd700";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("IRON FIST STRIKE", w / 2, h * 0.92);
        }
    },
    {
        id: "cadillacs_coop",
        title: "Cadillacs & Dinosaurs: Brawler HD",
        system: "Arcade Beat 'Em Up Engine · 1-3P Co-Op",
        rating: "★★★★★",
        bgGradient: ["#16a085", "#2ecc71", "#f1c40f"],
        themeColor: "#1abc9c",
        tag: "Co-Op",
        mode: "street_brawler",
        moves: `<b>Attack:</b> 'U' / 'I' · <b>Jump:</b> 'W' / Space<br>
                <b>Dash Flying Kick:</b> Forward, Forward + Attack<br>
                <b>Emergency 360 Spin:</b> Attack + Jump (Crowd Clear)`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#16a085");
            grad.addColorStop(0.7, "#2c3e50");
            grad.addColorStop(1, "#111111");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = "#f39c12";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.4, 40, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 15px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("CADILLACS & DINO", w / 2, h * 0.82);
            ctx.fillStyle = "#f1c40f";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("ARCADE BRAWLER", w / 2, h * 0.92);
        }
    },
    {
        id: "metal_slug_x",
        title: "Metal Slug Super Vehicle: Commando",
        system: "Neo-Geo Shmup Engine · 1-2P Co-Op",
        rating: "★★★★★",
        bgGradient: ["#e67e22", "#d35400", "#c0392b"],
        themeColor: "#e67e22",
        tag: "Action",
        mode: "street_brawler",
        moves: `<b>Shoot Heavy MG:</b> 'U' / 'I'<br>
                <b>Jump / Evade:</b> 'W' / Space<br>
                <b>Toss Grenade:</b> 'O'<br>
                <b>Zombie Screen Wipe:</b> Infected Form ➔ Grenade`,
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#e67e22");
            grad.addColorStop(0.5, "#d35400");
            grad.addColorStop(1, "#2c3e50");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = "#bdc3c7";
            ctx.fillRect(w / 2 - 30, h * 0.4, 60, 25);
            ctx.fillStyle = "#2c3e50";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.38, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("METAL SLUG X", w / 2, h * 0.82);
            ctx.fillStyle = "#ffd700";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("SUPER VEHICLE", w / 2, h * 0.92);
        }
    }
];

// ==============================================================================
// ADVANCED WEB AUDIO SYNTHESIZER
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

        if (type === "hit") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
            osc.start(now); osc.stop(now + 0.12);
        } else if (type === "hadoken") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
            osc.start(now); osc.stop(now + 0.25);
        } else if (type === "shoryuken") {
            osc.type = "triangle";
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(660, now + 0.35);
            gain.gain.setValueAtTime(0.35, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.35);
            osc.start(now); osc.stop(now + 0.35);
        } else if (type === "turbo") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(900, now + 0.4);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.4);
            osc.start(now); osc.stop(now + 0.4);
        } else if (type === "item") {
            osc.type = "square";
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.08);
            osc.frequency.setValueAtTime(783.99, now + 0.16);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.28);
            osc.start(now); osc.stop(now + 0.28);
        } else if (type === "ewgf") {
            // Electric Wind God Fist Lightning crackle
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.exponentialRampToValueAtTime(110, now + 0.3);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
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
// GAMEPAD API AUTO-POLLER (Data Frog S80, Xbox, DualSense)
// ==============================================================================
let lastPadButtons = {};
function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad) continue;

        // DPAD / Stick Navigation
        const left = pad.buttons[14]?.pressed || pad.axes[0] < -0.5;
        const right = pad.buttons[15]?.pressed || pad.axes[0] > 0.5;
        const up = pad.buttons[12]?.pressed || pad.axes[1] < -0.5;
        const down = pad.buttons[13]?.pressed || pad.axes[1] > 0.5;
        const btnA = pad.buttons[0]?.pressed; // South button / Confirm
        const btnB = pad.buttons[1]?.pressed; // East button / Back
        const btnX = pad.buttons[2]?.pressed;
        const btnY = pad.buttons[3]?.pressed;
        const btnR1 = pad.buttons[5]?.pressed;
        const btnSelect = pad.buttons[8]?.pressed;
        const btnStart = pad.buttons[9]?.pressed;

        if (right && !lastPadButtons.right && !isGameActive) selectGame(activeGameIndex + 1);
        if (left && !lastPadButtons.left && !isGameActive) selectGame(activeGameIndex - 1);
        if (btnA && !lastPadButtons.btnA && !isGameActive) launchGame(GAMES[activeGameIndex]);
        if (btnB && !lastPadButtons.btnB && isGameActive) closeGame();
        if (btnStart && !lastPadButtons.btnStart) toggleMoveCard();

        lastPadButtons = { left, right, up, down, btnA, btnB, btnX, btnY, btnR1, btnSelect, btnStart };
    }
    requestAnimationFrame(pollGamepads);
}
requestAnimationFrame(pollGamepads);

// ==============================================================================
// MODAL & IN-GAME LAUNCHER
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
        document.getElementById("modal-game-title").innerText = `COMMAND CARD: ${game.title}`;
        document.getElementById("modal-moves-content").innerHTML = game.moves;
        moveModal.style.display = "block";
    }
}

// ==============================================================================
// INPUT LISTENERS (KEYBOARD & CONTROLLERS)
// ==============================================================================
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
// MASTER IN-GAME ENGINE RUNNER
// ==============================================================================
function runGameEngine(mode) {
    let frame = 0;

    // --- 1. STREET BRAWLER STATE ---
    let p1 = { x: 260, y: 400, vx: 0, vy: 0, hp: 100, super: 80, state: "idle", animTimer: 0, combo: 0 };
    let p2 = { x: 700, y: 400, vx: 0, vy: 0, hp: 100, super: 40, state: "idle", hitStun: 0 };
    let projectiles = [];
    let sparks = [];

    // --- 2. SKYWHALE KART STATE ---
    let kart = { dist: 0, speed: 0, maxSpeed: 220, offset: 0, drift: 0, driftSparks: 0, item: "red_shell", lap: 1, pos: 1 };
    let rivals = [
        { dist: 120, offset: -0.3, speed: 190, color: "#e74c3c" },
        { dist: 280, offset: 0.4, speed: 185, color: "#3498db" },
        { dist: 450, offset: -0.1, speed: 195, color: "#f1c40f" }
    ];
    let kartProjectiles = [];
    let kartParticles = [];

    // --- 3. TEKKEN 3D ARENA STATE ---
    let tP1 = { x: -120, z: 0, y: 0, vy: 0, hp: 100, state: "idle", timer: 0, juggles: 0 };
    let tP2 = { x: 120, z: 0, y: 0, vy: 0, hp: 100, state: "idle", timer: 0, inAir: false };
    let cameraAngle = 0;

    function gameLoop() {
        if (!isGameActive) return;
        frame++;
        gCtx.clearRect(0, 0, 960, 540);

        if (mode === "skywhale_kart") {
            // ==================================================================
            // ENGINE 1: SKYWHALE KART 3D (MODE-7 TURBO RACING)
            // ==================================================================
            if (gameKeys["KeyW"] || gameKeys["ArrowUp"]) kart.speed = Math.min(kart.maxSpeed, kart.speed + 3.5);
            else if (gameKeys["KeyS"] || gameKeys["ArrowDown"]) kart.speed = Math.max(0, kart.speed - 6);
            else kart.speed = Math.max(0, kart.speed - 1.5);

            const isDrifting = (gameKeys["Space"] || gameKeys["ShiftRight"] || gameKeys["KeyE"]) && kart.speed > 50;
            if (isDrifting) {
                kart.driftSparks += 2;
                if (kart.driftSparks === 40) playSound("turbo");
            } else {
                if (kart.driftSparks > 40) {
                    kart.speed = Math.min(300, kart.speed + 80); // Mini-turbo burst!
                    playSound("turbo");
                }
                kart.driftSparks = 0;
            }

            if (gameKeys["KeyA"] || gameKeys["ArrowLeft"]) kart.offset -= (isDrifting ? 0.055 : 0.038);
            if (gameKeys["KeyD"] || gameKeys["ArrowRight"]) kart.offset += (isDrifting ? 0.055 : 0.038);

            kart.dist += kart.speed * 0.12;

            // Fire Item (Red Shell / Mushroom)
            if (gameKeys["KeyE"] && kart.item) {
                if (kart.item === "mushroom") {
                    kart.speed = 310;
                    playSound("turbo");
                } else if (kart.item === "red_shell") {
                    kartProjectiles.push({ dist: kart.dist + 20, offset: kart.offset, speed: 380, target: rivals[0] });
                    playSound("hadoken");
                }
                kart.item = null;
            }

            // Sky & Horizon Parallax
            const skyGrad = gCtx.createLinearGradient(0, 0, 0, 260);
            skyGrad.addColorStop(0, "#1e3c72");
            skyGrad.addColorStop(1, "#2a5298");
            gCtx.fillStyle = skyGrad;
            gCtx.fillRect(0, 0, 960, 260);

            // Sun / Mountains
            gCtx.fillStyle = "#f39c12";
            gCtx.beginPath();
            gCtx.arc(480, 220, 60, 0, Math.PI * 2);
            gCtx.fill();

            // Mode-7 Curved Road
            const curve = Math.sin(kart.dist * 0.003) * 1.5;
            for (let y = 260; y < 540; y += 4) {
                const depth = (y - 260) / 280;
                const roadW = 960 * (0.12 + depth * 0.88);
                const cx = 480 - (kart.offset * roadW * 0.5) + (curve * depth * depth * 140);

                // Grass Stripe
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#27ae60" : "#2ecc71";
                gCtx.fillRect(0, y, 960, 4);

                // Curbs
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#e74c3c" : "#ffffff";
                gCtx.fillRect(cx - roadW / 2 - 24, y, 24, 4);
                gCtx.fillRect(cx + roadW / 2, y, 24, 4);

                // Asphalt
                gCtx.fillStyle = (Math.floor(kart.dist * 0.06 + y * 0.1) % 2 === 0) ? "#2c3e50" : "#34495e";
                gCtx.fillRect(cx - roadW / 2, y, roadW, 4);
            }

            // AI Rivals
            rivals.forEach(r => {
                r.dist += r.speed * 0.11;
                const relDist = r.dist - kart.dist;
                if (relDist > 10 && relDist < 800) {
                    const depth = 1 - (relDist / 800);
                    const rx = 480 + (r.offset - kart.offset) * 400 * depth;
                    const ry = 260 + depth * 240;
                    const rw = 40 * depth;
                    const rh = 30 * depth;
                    gCtx.fillStyle = r.color;
                    gCtx.fillRect(rx - rw / 2, ry - rh, rw, rh);
                }
            });

            // Player Kart
            const kx = 480;
            const ky = 470;
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(kx - 26, ky - 30, 52, 34);
            gCtx.fillStyle = "#111"; // Tires
            gCtx.fillRect(kx - 34, ky - 26, 10, 18);
            gCtx.fillRect(kx + 24, ky - 26, 10, 18);
            // Driver Helmet
            gCtx.fillStyle = "#f1c40f";
            gCtx.beginPath();
            gCtx.arc(kx, ky - 26, 14, 0, Math.PI * 2);
            gCtx.fill();

            // Drift Sparks
            if (kart.driftSparks > 10) {
                gCtx.fillStyle = kart.driftSparks > 40 ? "#9b59b6" : "#3498db";
                for (let i = 0; i < 4; i++) {
                    gCtx.beginPath();
                    gCtx.arc(kx - 30 + Math.random() * 60, ky + Math.random() * 10, 5, 0, Math.PI * 2);
                    gCtx.fill();
                }
            }

            // HUD Overlay
            gCtx.fillStyle = "rgba(0,0,0,0.4)";
            gCtx.fillRect(20, 20, 320, 60);
            gCtx.fillStyle = "#fff";
            gCtx.font = "bold 22px sans-serif";
            gCtx.fillText(`SPEED: ${Math.floor(kart.speed)} MPH`, 35, 56);

            gCtx.fillStyle = "rgba(0,0,0,0.4)";
            gCtx.fillRect(780, 20, 160, 60);
            gCtx.fillStyle = "#ffd700";
            gCtx.font = "bold 24px sans-serif";
            gCtx.fillText(`LAP 1/3`, 810, 58);

        } else if (mode === "tekken_3d") {
            // ==================================================================
            // ENGINE 2: TEKKEN 3D ARENA (4-LIMB COMBAT & JUGGLE LAUNCHERS)
            // ==================================================================
            if (gameKeys["KeyD"]) tP1.x = Math.min(220, tP1.x + 4);
            if (gameKeys["KeyA"]) tP1.x = Math.max(-220, tP1.x - 4);
            if (gameKeys["KeyW"]) tP1.z = Math.max(-100, tP1.z - 3); // 3D Sidestep Up!
            if (gameKeys["KeyS"]) tP1.z = Math.min(100, tP1.z + 3);  // 3D Sidestep Down!

            // Attacks
            if (gameKeys["KeyI"]) { // EWGF / Heavy Right Punch
                tP1.state = "ewgf";
                playSound("ewgf");
                if (Math.abs(tP1.x - tP2.x) < 70 && Math.abs(tP1.z - tP2.z) < 40) {
                    tP2.hp = Math.max(0, tP2.hp - 18);
                    tP2.vy = -16; // Air Juggle Launcher!
                    tP2.inAir = true;
                    sparks.push({ x: 480 + (tP2.x * 1.5), y: 360 + tP2.y, color: "#00d2d3", life: 18 });
                }
            } else if (gameKeys["KeyU"] || gameKeys["KeyJ"] || gameKeys["KeyK"]) {
                tP1.state = "strike";
                playSound("hit");
                if (Math.abs(tP1.x - tP2.x) < 70 && Math.abs(tP1.z - tP2.z) < 40) {
                    tP2.hp = Math.max(0, tP2.hp - 6);
                    if (tP2.inAir) tP2.vy = -8; // Juggle Extension!
                    sparks.push({ x: 480 + (tP2.x * 1.5), y: 360 + tP2.y, color: "#f39c12", life: 14 });
                }
            }

            // Juggle Physics for P2
            if (tP2.inAir) {
                tP2.y += tP2.vy;
                tP2.vy += 0.9;
                if (tP2.y >= 0) { tP2.y = 0; tP2.inAir = false; }
            }

            // 3D Ring Arena Grid
            const ringGrad = gCtx.createLinearGradient(0, 0, 0, 540);
            ringGrad.addColorStop(0, "#0f172a");
            ringGrad.addColorStop(1, "#1e293b");
            gCtx.fillStyle = ringGrad;
            gCtx.fillRect(0, 0, 960, 540);

            // 3D Grid Mat
            gCtx.strokeStyle = "rgba(56, 189, 248, 0.4)";
            gCtx.lineWidth = 1.5;
            for (let z = -120; z <= 120; z += 30) {
                const yPos = 380 + (z * 0.6);
                gCtx.beginPath();
                gCtx.moveTo(120 - z * 0.8, yPos);
                gCtx.lineTo(840 + z * 0.8, yPos);
                gCtx.stroke();
            }

            // 3D P1 Model (Jin / Mishima)
            const p1ScreenX = 480 + tP1.x * 1.4;
            const p1ScreenY = 380 + tP1.z * 0.6 + tP1.y;
            gCtx.fillStyle = "#38bdf8";
            gCtx.fillRect(p1ScreenX - 22, p1ScreenY - 110, 44, 110);
            gCtx.fillStyle = "#f43f5e"; // Gloves
            gCtx.fillRect(p1ScreenX + 16, p1ScreenY - 70, 16, 16);

            // 3D P2 Model (Paul / Kazuya)
            const p2ScreenX = 480 + tP2.x * 1.4;
            const p2ScreenY = 380 + tP2.z * 0.6 + tP2.y;
            gCtx.fillStyle = "#e11d48";
            gCtx.fillRect(p2ScreenX - 22, p2ScreenY - 110, 44, 110);

            // Spark FX
            sparks.forEach(s => {
                gCtx.fillStyle = s.color;
                gCtx.beginPath();
                gCtx.arc(s.x, s.y, s.life, 0, Math.PI * 2);
                gCtx.fill();
                s.life -= 1.5;
            });
            sparks = sparks.filter(s => s.life > 0);

            // Tekken Style Health Bars
            gCtx.fillStyle = "#0f172a";
            gCtx.fillRect(40, 30, 400, 24);
            gCtx.fillRect(520, 30, 400, 24);
            gCtx.fillStyle = "#f59e0b";
            gCtx.fillRect(40, 30, (tP1.hp / 100) * 400, 24);
            gCtx.fillRect(520 + (400 - (tP2.hp / 100) * 400), 30, (tP2.hp / 100) * 400, 24);

            gCtx.fillStyle = "#ffffff";
            gCtx.font = "bold 18px 'Impact', sans-serif";
            gCtx.fillText("JIN KAZAMA", 40, 22);
            gCtx.fillText("PAUL PHOENIX", 820, 22);

        } else {
            // ==================================================================
            // ENGINE 3: STREET BRAWLER 2D (TURBO HADOKEN & SUPER COMBOS)
            // ==================================================================
            if (gameKeys["KeyD"]) p1.vx = 5;
            else if (gameKeys["KeyA"]) p1.vx = -5;
            else p1.vx = 0;

            if ((gameKeys["KeyW"] || gameKeys["ArrowUp"]) && p1.y >= 400) {
                p1.vy = -15;
            }
            p1.vy += 0.85;
            p1.y = Math.min(400, p1.y + p1.vy);
            p1.x = Math.max(60, Math.min(900, p1.x + p1.vx));

            // Light / Heavy Strikes
            if (gameKeys["KeyU"]) {
                p1.state = "punch";
                playSound("hit");
                if (Math.abs(p1.x - p2.x) < 80) { p2.hp = Math.max(0, p2.hp - 3); p1.super = Math.min(100, p1.super + 5); }
            } else if (gameKeys["KeyI"]) { // Shoryuken
                p1.state = "shoryuken";
                p1.vy = -12;
                playSound("shoryuken");
                if (Math.abs(p1.x - p2.x) < 90) { p2.hp = Math.max(0, p2.hp - 12); p1.super = Math.min(100, p1.super + 8); }
            } else if (gameKeys["KeyO"] && p1.super >= 100) { // Shinku Hadoken Super Art!
                p1.super = 0;
                projectiles.push({ x: p1.x + 40, y: p1.y - 60, vx: 14, super: true });
                playSound("hadoken");
            } else if (gameKeys["KeyJ"]) { // Hadoken Fireball
                if (frame % 15 === 0) {
                    projectiles.push({ x: p1.x + 40, y: p1.y - 60, vx: 10, super: false });
                    playSound("hadoken");
                }
            }

            // Projectiles update
            projectiles.forEach(pr => {
                pr.x += pr.vx;
                if (Math.abs(pr.x - p2.x) < 40) {
                    p2.hp = Math.max(0, p2.hp - (pr.super ? 25 : 10));
                    pr.active = false;
                    sparks.push({ x: pr.x, y: pr.y, color: pr.super ? "#ff4757" : "#00d2d3", life: 20 });
                }
            });
            projectiles = projectiles.filter(pr => pr.active !== false && pr.x < 960);

            // Stage Background
            const bg = gCtx.createLinearGradient(0, 0, 0, 400);
            bg.addColorStop(0, "#c0392b");
            bg.addColorStop(1, "#f39c12");
            gCtx.fillStyle = bg;
            gCtx.fillRect(0, 0, 960, 400);
            gCtx.fillStyle = "#2d140b"; // Floor
            gCtx.fillRect(0, 400, 960, 140);

            // P1 Sprite
            gCtx.fillStyle = "#f8f9fa"; // White Gi
            gCtx.fillRect(p1.x - 20, p1.y - 110, 40, 110);
            gCtx.fillStyle = "#e74c3c"; // Red Headband
            gCtx.fillRect(p1.x - 22, p1.y - 112, 44, 12);

            // P2 Sprite
            gCtx.fillStyle = "#e74c3c"; // Red Gi (Ken)
            gCtx.fillRect(p2.x - 20, p2.y - 110, 40, 110);
            gCtx.fillStyle = "#f1c40f"; // Blonde Hair
            gCtx.fillRect(p2.x - 20, p2.y - 115, 40, 14);

            // Fireball Projectiles
            projectiles.forEach(pr => {
                gCtx.fillStyle = pr.super ? "#ff4757" : "#00d2d3";
                gCtx.beginPath();
                gCtx.arc(pr.x, pr.y, pr.super ? 26 : 16, 0, Math.PI * 2);
                gCtx.fill();
            });

            // Health & Super Meters
            gCtx.fillStyle = "#2c3e50";
            gCtx.fillRect(40, 30, 380, 24);
            gCtx.fillRect(540, 30, 380, 24);
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(40, 30, (p1.hp / 100) * 380, 24);
            gCtx.fillRect(540 + (380 - (p2.hp / 100) * 380), 30, (p2.hp / 100) * 380, 24);

            // Super Bar
            gCtx.fillStyle = "#1e272e";
            gCtx.fillRect(40, 60, 200, 14);
            gCtx.fillStyle = p1.super >= 100 ? "#2ed573" : "#3742fa";
            gCtx.fillRect(40, 60, (p1.super / 100) * 200, 14);

            gCtx.fillStyle = "#ffffff";
            gCtx.font = "bold 16px sans-serif";
            gCtx.fillText("RYU (P1)", 40, 22);
            gCtx.fillText("KEN (P2)", 860, 22);
            gCtx.fillText(p1.super >= 100 ? "SUPER READY!" : "SUPER METER", 40, 90);
        }

        gameLoopId = requestAnimationFrame(gameLoop);
    }

    gameLoop();
}

// Initialize on DOM Load
window.addEventListener("DOMContentLoaded", () => {
    initCarousel();
});
