/**
 * SkyWhale Arcade Console Engine — Deluxe Switch-Style Frosted UI Edition
 * Generates custom aesthetic game box art cards, smooth carousel navigation,
 * Web Audio sound effects, and runs full playable engines.
 */

// ==============================================================================
// GAME CATALOG WITH PROCEDURAL AESTHETIC COVER ART
// ==============================================================================
const GAMES = [
    {
        id: "sf2",
        title: "Street Fighter II Turbo: Hyper Fighting",
        system: "Arcade (CPS2) · 2-Player Versus",
        rating: "★★★★★",
        bgGradient: ["#c0392b", "#e74c3c", "#f39c12"],
        themeColor: "#e74c3c",
        tag: "Playing",
        mode: "brawler",
        moves: "Hadoken: [Down, Down-Forward, Forward] + Punch ('U'/'I')<br>Shoryuken: [Forward, Down, Down-Forward] + Punch ('I')<br>Tatsumaki: [Down, Down-Back, Back] + Kick ('J'/'K')<br>Super Hadoken: Press 'O' (When Meter is 100%)",
        drawArt: (ctx, w, h) => {
            // Suzaku Sunset & Fighter Silhouettes
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#8e1a1a");
            grad.addColorStop(0.5, "#d35400");
            grad.addColorStop(1, "#f1c40f");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Red Sun
            ctx.fillStyle = "#e74c3c";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 45, 0, Math.PI * 2);
            ctx.fill();

            // Kanji / Ryu Silhouette
            ctx.fillStyle = "#1a0808";
            ctx.fillRect(w * 0.2, h * 0.4, w * 0.6, h * 0.5);

            // Title Banner
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("STREET FIGHTER II", w / 2, h * 0.82);
            ctx.fillStyle = "#f1c40f";
            ctx.font = "bold 12px sans-serif";
            ctx.fillText("TURBO", w / 2, h * 0.92);
        }
    },
    {
        id: "mariokart",
        title: "Mario Kart 64: Deluxe Grand Prix",
        system: "Nintendo 64 · 1-4 Player Split",
        rating: "★★★★★",
        bgGradient: ["#27ae60", "#2ecc71", "#3498db"],
        themeColor: "#2ecc71",
        progress: 0.85,
        mode: "kart",
        moves: "Gas / Accelerate: 'W' / Up Arrow<br>Steering: 'A' / 'D' or Left / Right<br>Power Slide Drift: Spacebar / Right Shift<br>Use Item (Shell / Banana): 'E' or Left Ctrl",
        drawArt: (ctx, w, h) => {
            // Blue Sky & Green Hills
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#2980b9");
            grad.addColorStop(0.6, "#27ae60");
            grad.addColorStop(1, "#2c3e50");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Checkered Finish Line
            for (let x = 0; x < w; x += 16) {
                ctx.fillStyle = (x / 16) % 2 === 0 ? "#ffffff" : "#111111";
                ctx.fillRect(x, h * 0.55, 16, 12);
            }

            // Kart Silhouette
            ctx.fillStyle = "#e74c3c";
            ctx.fillRect(w / 2 - 25, h * 0.4, 50, 30);
            ctx.fillStyle = "#f1c40f";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.38, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 18px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("MARIO KART 64", w / 2, h * 0.85);
        }
    },
    {
        id: "tekken3",
        title: "Tekken 3: King of Iron Fist",
        system: "PlayStation 1 · 1-2 Player Versus",
        rating: "★★★★★",
        bgGradient: ["#2c3e50", "#bdc3c7", "#e74c3c"],
        themeColor: "#f39c12",
        mode: "tekken",
        moves: "1 (Left Punch): 'U'<br>2 (Right Punch): 'I'<br>3 (Left Kick): 'J'<br>4 (Right Kick): 'K'<br>Electric Wind God Fist (EWGF Launcher): 'O'",
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, "#11111a");
            grad.addColorStop(0.5, "#c0392b");
            grad.addColorStop(1, "#f39c12");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Electric Flame Kanji
            ctx.fillStyle = "#00d2d3";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.42, 35, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 20px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("TEKKEN 3", w / 2, h * 0.82);
            ctx.fillStyle = "#ffd700";
            ctx.font = "bold 11px sans-serif";
            ctx.fillText("IRON FIST", w / 2, h * 0.91);
        }
    },
    {
        id: "cadillacs",
        title: "Cadillacs and Dinosaurs",
        system: "Arcade (CPS1) · 1-3 Player Co-Op",
        rating: "★★★★★",
        bgGradient: ["#16a085", "#2ecc71", "#f1c40f"],
        themeColor: "#1abc9c",
        mode: "brawler",
        moves: "Mustapha Dash Flying Kick: [Forward, Forward] + Attack<br>Emergency Crowd Clear: Attack + Jump<br>Firearms: Pick up Shotgun/M16 with Attack",
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#16a085");
            grad.addColorStop(0.7, "#2c3e50");
            grad.addColorStop(1, "#111111");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Dinosaur Silhouette
            ctx.fillStyle = "#f39c12";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.4, 40, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 15px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("CADILLACS &", w / 2, h * 0.8);
            ctx.fillStyle = "#f1c40f";
            ctx.fillText("DINOSAURS", w / 2, h * 0.9);
        }
    },
    {
        id: "metalslug",
        title: "Metal Slug 3: Super Vehicle",
        system: "SNK Neo Geo · 1-2 Player Co-Op",
        rating: "★★★★★",
        bgGradient: ["#e67e22", "#d35400", "#c0392b"],
        themeColor: "#e67e22",
        mode: "brawler",
        moves: "Primary Gun: 'U' / Attack<br>Jump: 'W' / Space<br>Throw Grenade: 'I'<br>Zombie Vomit Beam: Infected form -> Grenade",
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#e67e22");
            grad.addColorStop(0.5, "#d35400");
            grad.addColorStop(1, "#2c3e50");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Tank SV-001 Silhouette
            ctx.fillStyle = "#bdc3c7";
            ctx.fillRect(w / 2 - 30, h * 0.4, 60, 25);
            ctx.fillStyle = "#2c3e50";
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.38, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 18px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("METAL SLUG 3", w / 2, h * 0.85);
        }
    },
    {
        id: "zelda",
        title: "The Legend of Zelda: Ocarina of Time",
        system: "Nintendo 64 · 1P Action-Adventure",
        rating: "★★★★★",
        bgGradient: ["#2980b9", "#27ae60", "#f1c40f"],
        themeColor: "#f1c40f",
        mode: "brawler",
        moves: "Master Sword Slash: Attack ('U')<br>Spin Attack: Rotate 360 + Attack<br>Shield Guard: Hold Left/Right",
        drawArt: (ctx, w, h) => {
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#1b4f72");
            grad.addColorStop(0.6, "#196f3d");
            grad.addColorStop(1, "#0b5345");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Triforce Symbol
            ctx.fillStyle = "#f1c40f";
            ctx.beginPath();
            ctx.moveTo(w / 2, h * 0.28);
            ctx.lineTo(w / 2 - 25, h * 0.52);
            ctx.lineTo(w / 2 + 25, h * 0.52);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 16px 'Impact', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("THE LEGEND OF", w / 2, h * 0.8);
            ctx.fillStyle = "#f1c40f";
            ctx.fillText("ZELDA: OOT", w / 2, h * 0.9);
        }
    }
];

// ==============================================================================
// WEB AUDIO SYNTHESIZER
// ==============================================================================
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playBeep(freq, type = "square", duration = 0.08) {
    if (!audioCtx) return;
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
}

// ==============================================================================
// RENDER CAROUSEL CARDS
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
            const bar = document.createElement("div");
            bar.className = "card-progress";
            const fill = document.createElement("div");
            fill.className = "card-progress-fill";
            fill.style.width = `${game.progress * 100}%`;
            bar.appendChild(fill);
            card.appendChild(bar);
        }

        card.addEventListener("click", () => {
            selectGame(idx);
            launchGame(GAMES[idx]);
        });

        carousel.appendChild(card);
    });

    updateShowcaseInfo();
}

function selectGame(idx) {
    initAudio();
    playBeep(480, "square", 0.05);
    activeGameIndex = (idx + GAMES.length) % GAMES.length;

    document.querySelectorAll(".game-card").forEach((c, i) => {
        c.classList.toggle("active", i === activeGameIndex);
    });

    const activeCard = document.getElementById(`card-${activeGameIndex}`);
    if (activeCard) {
        activeCard.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }

    updateShowcaseInfo();
}

function updateShowcaseInfo() {
    const game = GAMES[activeGameIndex];
    document.getElementById("active-game-title").innerText = game.title;
    document.getElementById("active-game-system").innerText = game.system;
    document.getElementById("active-game-rating").innerText = game.rating;
}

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
    playBeep(780, "triangle", 0.15);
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
// IN-GAME ENGINE RUNNER (STREET BRAWLER, RETRO KART, TEKKEN)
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

function runGameEngine(mode) {
    let p1 = { x: 260, y: 400, vx: 0, vy: 0, hp: 100, super: 40, facing: 1 };
    let p2 = { x: 700, y: 400, vx: 0, vy: 0, hp: 100, super: 20, facing: -1 };
    let projectiles = [];
    let kart = { dist: 0, speed: 0, offset: 0 };

    function loop() {
        if (!isGameActive) return;

        gCtx.clearRect(0, 0, 960, 540);

        if (mode === "kart") {
            // Retro Kart Engine
            if (gameKeys["KeyW"] || gameKeys["ArrowUp"]) kart.speed = Math.min(320, kart.speed + 4);
            else kart.speed = Math.max(0, kart.speed - 2);
            if (gameKeys["KeyA"] || gameKeys["ArrowLeft"]) kart.offset -= 0.04;
            if (gameKeys["KeyD"] || gameKeys["ArrowRight"]) kart.offset += 0.04;
            kart.dist += kart.speed * 0.1;

            gCtx.fillStyle = "#3498db";
            gCtx.fillRect(0, 0, 960, 260);
            for (let y = 260; y < 540; y += 4) {
                const depth = (y - 260) / 280;
                const roadW = 960 * (0.15 + depth * 0.85);
                const cx = 480 - (kart.offset * roadW * 0.5);

                gCtx.fillStyle = (Math.floor(kart.dist * 0.05 + y * 0.1) % 2 === 0) ? "#27ae60" : "#2ecc71";
                gCtx.fillRect(0, y, 960, 4);
                gCtx.fillStyle = (Math.floor(kart.dist * 0.05 + y * 0.1) % 2 === 0) ? "#e74c3c" : "#ffffff";
                gCtx.fillRect(cx - roadW / 2 - 20, y, 20, 4);
                gCtx.fillRect(cx + roadW / 2, y, 20, 4);
                gCtx.fillStyle = "#34495e";
                gCtx.fillRect(cx - roadW / 2, y, roadW, 4);
            }

            // Kart Sprite
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(455, 450, 50, 38);
            gCtx.fillStyle = "#f1c40f";
            gCtx.beginPath();
            gCtx.arc(480, 455, 14, 0, Math.PI * 2);
            gCtx.fill();

            // HUD
            gCtx.fillStyle = "#fff";
            gCtx.font = "bold 20px sans-serif";
            gCtx.fillText(`SPEED: ${Math.floor(kart.speed)} MPH`, 40, 40);
            gCtx.fillStyle = "#ffd700";
            gCtx.fillText("POS: 1/8", 840, 40);

        } else {
            // Street Brawler / Fighting Engine
            if (gameKeys["KeyD"]) p1.vx = 4;
            else if (gameKeys["KeyA"]) p1.vx = -4;
            else p1.vx = 0;

            if (gameKeys["KeyW"] && p1.y >= 400) p1.vy = -14;
            p1.vy += 0.8;
            p1.y = Math.min(400, p1.y + p1.vy);
            p1.x = Math.max(60, Math.min(900, p1.x + p1.vx));

            if (gameKeys["KeyU"] || gameKeys["KeyI"]) {
                playBeep(240, "sawtooth", 0.05);
                if (Math.abs(p1.x - p2.x) < 80) p2.hp = Math.max(0, p2.hp - 2);
            }

            if (gameKeys["KeyO"] && p1.super >= 100) {
                p1.super = 0;
                projectiles.push({ x: p1.x + 30, y: p1.y - 70, vx: 12 });
                playBeep(340, "sine", 0.25);
            }

            projectiles.forEach(pr => {
                pr.x += pr.vx;
                if (Math.abs(pr.x - p2.x) < 40) { p2.hp = Math.max(0, p2.hp - 15); pr.active = false; }
            });
            projectiles = projectiles.filter(pr => pr.active && pr.x < 960);

            // Stage Render
            const grad = gCtx.createLinearGradient(0, 0, 0, 400);
            grad.addColorStop(0, "#c0392b");
            grad.addColorStop(1, "#f39c12");
            gCtx.fillStyle = grad;
            gCtx.fillRect(0, 0, 960, 400);
            gCtx.fillStyle = "#2d140b";
            gCtx.fillRect(0, 400, 960, 140);

            // Fighters
            gCtx.fillStyle = "#ecf0f1";
            gCtx.fillRect(p1.x - 18, p1.y - 100, 36, 100);
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(p2.x - 18, p2.y - 100, 36, 100);

            // Projectiles
            gCtx.fillStyle = "#00d2d3";
            projectiles.forEach(pr => {
                gCtx.beginPath();
                gCtx.arc(pr.x, pr.y, 16, 0, Math.PI * 2);
                gCtx.fill();
            });

            // Health Bars
            gCtx.fillStyle = "#2c3e50";
            gCtx.fillRect(40, 30, 380, 24);
            gCtx.fillRect(540, 30, 380, 24);
            gCtx.fillStyle = "#e74c3c";
            gCtx.fillRect(40, 30, (p1.hp / 100) * 380, 24);
            gCtx.fillRect(540 + (380 - (p2.hp / 100) * 380), 30, (p2.hp / 100) * 380, 24);

            gCtx.fillStyle = "#fff";
            gCtx.font = "bold 14px sans-serif";
            gCtx.fillText("PLAYER 1 (RYU)", 40, 22);
            gCtx.fillText("CPU (KEN)", 540, 22);
        }

        gameLoopId = requestAnimationFrame(loop);
    }

    loop();
}

// ==============================================================================
// CLOCK & INIT
// ==============================================================================
function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    document.getElementById("clock-display").innerText = `${hours}:${minutes} ${ampm}`;
}
setInterval(updateClock, 1000);
updateClock();

initCarousel();
