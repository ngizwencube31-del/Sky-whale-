import { Engine } from './core/engine.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { save } from './core/save.js';
import * as UI from './core/ui.js';
import { FIGHTERS, STAGES, fighterById, DEFAULT_FIGHTER } from './data/fighters.js';
import { TitleScene } from './screens/title.js';
import { HubScene } from './screens/hub.js';
import { FighterGame } from './games/fighter.js';
import { KartGame } from './games/kart.js';
import { BrawlerGame } from './games/brawler.js';
import { Tournament, ROUND_NAMES } from './systems/tournament.js';
import { buildLadder, endingFor } from './systems/arcade.js';

const DIFF_NAMES = ['Rookie', 'Fighter', 'Ace', 'Legend'];

const statBars = (stats) => Object.entries(stats).map(([k, v]) => `
  <div class="stat">${k.toUpperCase()}<b><i style="width:${Math.min(100, v * 20)}%"></i></b></div>`).join('');

const swatch = (def) => `linear-gradient(145deg, ${def.colors.primary} 0%, ${def.colors.secondary} 55%, ${def.colors.accent} 100%)`;

export class App {
  constructor() {
    this.canvas = document.getElementById('game');
    save.load();
    this.save = save;
    // Input is created first: the engine drives it once per simulation step.
    this.input = new Input();
    this.engine = new Engine(this.canvas, { input: this.input });
    this.engine.onContextLost = () => UI.toast('Graphics context lost — reload the page', 6000);
    this.engine.setQuality(save.data.settings.quality);
    this.audio = new AudioEngine(save.data.settings);
    this.audio.setMuted(!!save.data.settings.mute);

    this.currentGame = null;
    this.gameFactory = null;
    this.tournament = null;
    this.ladder = null;
    this.view = 'boot';
    this._keyHandler = null;
    this._versusTimer = null;

    this._bindGlobal();
  }

  /** Release everything the app owns (used by tests and hot reload). */
  dispose() {
    this._clearKey();
    this.engine.dispose();
    this.input.destroy();
    this.audio.destroy();
    this.currentGame = null;
    this.gameFactory = null;
  }

  // ------------------------------------------------------------------ bootstrap
  boot() {
    this.engine.start();
    this.showTitle();
    // Never leave a fight running behind a background tab.
    this._onHidden = () => this.pauseIfPlaying();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pauseIfPlaying(); });
    window.addEventListener('blur', this._onHidden);
    const bootEl = document.getElementById('boot');
    if (bootEl) setTimeout(() => bootEl.classList.add('hide'), 420);

    const unlock = () => {
      this.audio.ensure();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  _bindGlobal() {
    this.input.on('mute', () => this.toggleMute());
    this.input.on('fullscreen', () => this.toggleFullscreen());
    this.input.on('pause', () => this.onEscape());
  }

  toggleMute() {
    const next = !this.audio.muted;
    this.audio.setMuted(next);
    this.save.data.settings.mute = next;
    this.save.write();
    UI.toast(next ? 'Sound off' : 'Sound on', 1100);
  }

  toggleFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el.requestFullscreen?.().catch(() => UI.toast('Fullscreen blocked by browser', 1400));
  }

  /** Used when the tab loses focus: open the pause sheet instead of dying. */
  pauseIfPlaying() {
    const game = this.currentGame;
    if (game && !game.paused && this.view !== 'results' && this.view !== 'ending') this.togglePause();
  }

  onEscape() {
    if (this.currentGame) { this.togglePause(); return; }
    if (this.view !== 'title') { this.audio.sfx('back'); this.showTitle(); }
  }

  _clearKey() {
    if (this._keyHandler) {
      window.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    if (this._versusTimer) {
      clearTimeout(this._versusTimer);
      this._versusTimer = null;
    }
  }

  _menu(html, handlers, primary = null) {
    this._clearKey();
    // Any screen that forgot to start a track still gets menu music; game and
    // results tracks (started before this call) are left alone.
    if (!this.audio.current) this.audio.playMusic('menu');
    const root = UI.setScreen(html);
    UI.bindActions(root, handlers);
    this._bindMenuKeys(root, primary);
    return root;
  }

  /**
   * Keyboard navigation for every menu: arrows/WASD move focus, Enter activates
   * the focused button (falling back to the screen's primary action).
   */
  _bindMenuKeys(root, primary) {
    const buttons = () => Array.from(root.querySelectorAll('button:not([disabled])'));
    let index = Math.max(0, buttons().findIndex((b) => b.classList.contains('primary')));
    const focusAt = (i) => {
      const list = buttons();
      if (!list.length) return;
      index = (i + list.length) % list.length;
      list[index]?.focus({ preventScroll: true });
    };
    this._keyHandler = (e) => {
      switch (e.code) {
        case 'ArrowDown': case 'KeyS': e.preventDefault(); focusAt(index + 1); break;
        case 'ArrowUp': case 'KeyW': e.preventDefault(); focusAt(index - 1); break;
        case 'Enter': case 'NumpadEnter': {
          const active = document.activeElement;
          if (active && active.tagName === 'BUTTON' && root.contains(active)) {
            e.preventDefault();
            active.click();
          } else if (primary) {
            e.preventDefault();
            primary();
          }
          break;
        }
        default: break;
      }
    };
    window.addEventListener('keydown', this._keyHandler);
    // Put the cursor on the main action so Enter works immediately.
    if (buttons().length) buttons()[index]?.focus({ preventScroll: true });
  }

  backdrop() {
    if (!(this.engine.screen instanceof TitleScene)) {
      this.currentGame = null;
      UI.clearHud();
      this.engine.setScreen(new TitleScene(this));
    }
  }

  startGame(game, factory = null) {
    this._clearKey();
    this.currentGame = game;
    this.gameFactory = factory;
    UI.clearScreen();
    this.engine.setScreen(game);
  }

  quitToHub() {
    this._clearKey();
    this.currentGame = null;
    this.gameFactory = null;
    this.audio.stopMusic();
    this.showHub();
  }

  // ---------------------------------------------------------------------- title
  showTitle() {
    this.view = 'title';
    this.currentGame = null;
    this.ladder = null;
    this.tournament = null;
    this.backdrop();
    this.audio.playMusic('menu');
    UI.clearHud();

    const root = this._menu(`
      <div class="center">
        <div class="title-wrap">
          <div class="logo">SKYWHALE<span>ARCADE</span></div>
          <div class="tagline">3D Tournament Edition · Fighter · Kart · Brawler</div>
          <div class="menu">
            <button class="btn primary" data-act="arcade">Arcade Mode <span class="sub">7-fight Shadaloo ladder</span></button>
            <button class="btn" data-act="tournament">Grand Tournament <span class="sub">8-fighter bracket</span></button>
            <button class="btn" data-act="quick">Versus <span class="sub">Pick two fighters</span></button>
            <button class="btn" data-act="hub">Enter 3D Arcade <span class="sub">Walk the floor</span></button>
            <button class="btn" data-act="kart">Sky Kart GP <span class="sub">3D drift racing</span></button>
            <button class="btn" data-act="brawler">Street Brawl <span class="sub">Side-scrolling fights</span></button>
            <button class="btn ghost" data-act="controls">Controls &amp; Move List</button>
            <button class="btn ghost" data-act="settings">Settings</button>
          </div>
          <p class="tagline" style="margin-top:16px">ENTER start · ESC back · M mute · F fullscreen</p>
        </div>
      </div>
    `, {
      arcade: () => this.showFighterSelect('arcade'),
      tournament: () => this.showFighterSelect('tournament'),
      quick: () => this.showFighterSelect('quick'),
      hub: () => this.showHub(),
      kart: () => this.showKartSelect(),
      brawler: () => this.showBrawlerSelect(),
      controls: () => this.showControls(),
      settings: () => this.showSettings(),
    }, () => this.showFighterSelect('arcade'));
    return root;
  }

  // ------------------------------------------------------------------------ hub
  showHub() {
    this.view = 'hub';
    this.currentGame = null;
    this._clearKey();
    UI.clearScreen();
    const scene = new HubScene(this, {
      fighter: this.save.data.lastFighter || DEFAULT_FIGHTER,
      onStation: (id) => this._enterStation(id),
      onExit: () => this.showTitle(),
    });
    this.engine.setScreen(scene);
    this.audio.playMusic('menu');
  }

  _enterStation(id) {
    this.audio.sfx('confirm');
    switch (id) {
      case 'fighter':
      case 'arcade':
        this.showFighterSelect('arcade');
        break;
      case 'kart':
        this.showKartSelect();
        break;
      case 'brawler':
        this.showBrawlerSelect();
        break;
      case 'tournament':
        this.showFighterSelect('tournament');
        break;
      default:
        UI.toast('Station offline', 1200);
    }
  }

  // ------------------------------------------------------------- fighter select
  showFighterSelect(mode = 'quick') {
    this.view = 'select';
    this.currentGame = null;
    this.backdrop();
    this.audio.playMusic('menu');

    const sel = {
      p1: this.save.data.lastFighter || DEFAULT_FIGHTER,
      p2: this.save.data.lastFighter === 'ken' ? 'ryu' : 'ken',
      stage: 'castle',
      difficulty: 1,
    };
    const titles = {
      quick: ['VERSUS', 'Pick both fighters and a stage.'],
      arcade: ['ARCADE MODE', 'Seven opponents. Rising difficulty. Shadaloo rules.'],
      tournament: ['GRAND TOURNAMENT', 'An eight-fighter bracket. Win three matches.'],
    };
    const [heading, lede] = titles[mode] || titles.quick;

    const render = () => {
      const card = (def) => `
        <button class="card ${sel.p1 === def.id ? 'selected' : ''}" data-act="pick" data-id="${def.id}">
          <div class="swatch" style="background:${swatch(def)}"></div>
          <div class="cname">${def.name}</div>
          <div class="cstyle">${def.title}</div>
          <div class="stats">${statBars(def.stats)}</div>
        </button>`;

      const chips = (list, key, current, act) => list.map((item) => {
        const id = item.id || item;
        const label = item.name || item;
        return `<button class="toggle ${current === id ? 'on' : ''}" data-act="${act}" data-id="${id}">${label}</button>`;
      }).join('');

      const root = this._menu(`
        <div class="topbar">
          <button class="btn ghost" data-act="back">◀ Back</button>
          <div class="crumb"><b>${heading}</b></div>
          <div class="coins">${this.save.data.coins} ¢</div>
        </div>
        <div class="center" style="justify-content:flex-start;overflow:auto;gap:16px">
          <div style="text-align:center;max-width:760px">
            <h2 style="letter-spacing:.14em">CHOOSE YOUR FIGHTER</h2>
            <p class="lede" style="margin-top:6px">${lede}</p>
            <p class="quote" style="margin-top:10px;color:${fighterById(sel.p1).colors.accent}">
              “${fighterById(sel.p1).quote}”
              <span style="color:#7f8db0">— ${fighterById(sel.p1).name}, ${fighterById(sel.p1).style}</span>
            </p>
          </div>
          <div class="roster">${FIGHTERS.map(card).join('')}</div>

          <div class="panel" style="width:min(1080px,94vw);margin-top:6px">
            ${mode !== 'arcade' ? `
            <div class="field"><label>Opponent</label><div class="toggle">${chips(FIGHTERS.filter((f) => f.id !== sel.p1), 'p2', sel.p2, 'opp')}</div></div>
            <div class="field"><label>Stage</label><div class="toggle">${chips(STAGES, 'stage', sel.stage, 'stage')}</div></div>` : ''}
            <div class="field"><label>CPU difficulty</label><div class="toggle">${DIFF_NAMES.map((n, i) => `<button class="toggle ${sel.difficulty === i ? 'on' : ''}" data-act="diff" data-id="${i}">${n}</button>`).join('')}</div></div>
            <div class="field" style="border:0;padding-top:16px">
              <div class="lede">${mode === 'arcade' ? 'Runs end at M. Bison. Damage and reaction scale every two rounds.' : mode === 'tournament' ? 'Quarter-final → semi-final → grand final. Your bracket is seeded.' : 'Standard two-out-of-three rounds, 60 second timer.'}</div>
              <button class="btn primary" style="width:auto;padding:14px 28px" data-act="start">${mode === 'quick' ? 'FIGHT' : mode === 'arcade' ? 'START LADDER' : 'ENTER BRACKET'} ▸</button>
            </div>
          </div>
        </div>
      `, {
        back: () => { this.audio.sfx('back'); this.showTitle(); },
        pick: (el) => { sel.p1 = el.dataset.id; if (sel.p2 === sel.p1) sel.p2 = FIGHTERS.find((f) => f.id !== sel.p1).id; this.audio.sfx('select'); render(); },
        opp: (el) => { sel.p2 = el.dataset.id; this.audio.sfx('select'); render(); },
        stage: (el) => { sel.stage = el.dataset.id; this.audio.sfx('select'); render(); },
        diff: (el) => { sel.difficulty = Number(el.dataset.id); this.audio.sfx('select'); render(); },
        start: () => this._launchFromSelect(mode, sel),
      }, () => this._launchFromSelect(mode, sel));
      // Theme the screen with the highlighted fighter's accent colour.
      root.style.setProperty('--accent', fighterById(sel.p1).colors.accent);
      return root;
    };
    render();
  }

  _launchFromSelect(mode, sel) {
    this.save.data.lastFighter = sel.p1;
    this.save.write();
    this.audio.sfx('confirm');
    if (mode === 'arcade') this.startArcadeRun(sel.p1, sel.difficulty);
    else if (mode === 'tournament') this.startTournament(sel.p1, sel.difficulty);
    else this.showVersus({
      p1: sel.p1, p2: sel.p2, label: 'EXHIBITION', stage: sel.stage,
      onBegin: () => this.startFight({
        p1: sel.p1, p2: sel.p2, stage: sel.stage, difficulty: sel.difficulty,
        title: 'EXHIBITION', onEnd: (res) => this.showFightResults(res, mode, sel),
      }),
    });
  }

  // ------------------------------------------------------------------- vs card
  showVersus({ p1, p2, label, stage, onBegin }) {
    this.view = 'versus';
    this.currentGame = null;
    this.backdrop();
    const a = fighterById(p1);
    const b = fighterById(p2);
    const st = STAGES.find((s) => s.id === stage) || STAGES[0];
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      this._clearKey();
      onBegin();
    };
    const root = this._menu(`
      <div class="screen dim" style="pointer-events:auto">
        <div class="center">
          <div style="text-align:center;letter-spacing:.34em;font-size:11px;color:#9fb3d6;text-transform:uppercase">${label}</div>
          <div style="display:flex;align-items:center;gap:clamp(16px,4vw,60px);margin:18px 0 26px">
            <div style="text-align:center">
              <div style="width:clamp(120px,18vw,190px);height:clamp(150px,22vw,240px);border-radius:18px;background:${swatch(a)};border:2px solid rgba(255,255,255,.35);box-shadow:0 20px 50px rgba(0,0,0,.55)"></div>
              <div style="font-weight:900;font-size:clamp(20px,3vw,32px);margin-top:12px;letter-spacing:.06em">${a.name}</div>
              <div style="font-size:11px;color:#9fb3d6;letter-spacing:.16em;text-transform:uppercase">${a.title}</div>
            </div>
            <div style="font-weight:900;font-size:clamp(30px,6vw,64px);color:#ff2e93;text-shadow:0 0 30px rgba(255,46,147,.7)">VS</div>
            <div style="text-align:center">
              <div style="width:clamp(120px,18vw,190px);height:clamp(150px,22vw,240px);border-radius:18px;background:${swatch(b)};border:2px solid rgba(255,255,255,.35);box-shadow:0 20px 50px rgba(0,0,0,.55)"></div>
              <div style="font-weight:900;font-size:clamp(20px,3vw,32px);margin-top:12px;letter-spacing:.06em">${b.name}</div>
              <div style="font-size:11px;color:#9fb3d6;letter-spacing:.16em;text-transform:uppercase">${b.title}</div>
            </div>
          </div>
          <div class="badge">${st.name}</div>
          <div class="menu" style="margin-top:22px"><button class="btn primary" data-act="begin">FIGHT ▸</button></div>
          <p class="lede" style="margin-top:14px">Starting automatically…</p>
        </div>
      </div>
    `, { begin }, begin);
    this._versusTimer = setTimeout(begin, 2600);
    return root;
  }

  // ------------------------------------------------------------ versus a fight
  startFight(cfg) {
    this.audio.sfx('confirm');
    const factory = () => new FighterGame(this, cfg);
    this.startGame(factory(), factory);
  }

  showFightResults(res, mode, sel) {
    this.view = 'results';
    this.currentGame = null;
    this.backdrop();
    this.audio.playMusic('menu');
    if (res.playerWon) {
      this.save.data.fighter.wins++;
      this.save.addCoins(25);
    } else {
      this.save.data.fighter.losses++;
    }
    this.save.write();
    const won = res.playerWon;
    const p1 = fighterById(res.p1);
    const p2 = fighterById(res.p2);
    const root = this._menu(`
      <div class="screen dim"><div class="center results">
        <div class="verdict ${won ? '' : 'loss'}">${won ? 'YOU WIN' : 'YOU LOSE'}</div>
        <div class="line">${p1.name} ${res.wins[0]} — ${res.wins[1]} ${p2.name}</div>
        <div class="scoreboard">
          <div><div class="k">Damage</div><div class="v">${res.stats.damageDealt}</div></div>
          <div><div class="k">Hits</div><div class="v">${res.stats.hits}</div></div>
          <div><div class="k">Coins</div><div class="v">+${won ? 25 : 0}</div></div>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="again">Rematch</button>
          <button class="btn" data-act="pick">Change Fighters</button>
          <button class="btn ghost" data-act="title">Main Menu</button>
        </div>
      </div></div>
    `, {
      again: () => this._launchFromSelect(mode || 'quick', sel),
      pick: () => this.showFighterSelect(mode || 'quick'),
      title: () => this.showTitle(),
    }, () => this._launchFromSelect(mode || 'quick', sel));
    return root;
  }

  // -------------------------------------------------------------- arcade ladder
  startArcadeRun(playerId, difficulty) {
    this.ladder = { playerId, difficulty, step: 0, matches: buildLadder(playerId) };
    this.playLadderMatch();
  }

  playLadderMatch() {
    const run = this.ladder;
    if (!run) return this.showTitle();
    const m = run.matches[run.step];
    this.view = 'arcade';
    this.showVersus({
      p1: run.playerId, p2: m.id, label: `${m.label} · ${run.step + 1}/${run.matches.length}`,
      stage: m.stage,
      onBegin: () => this.startFight({
        p1: run.playerId, p2: m.id, stage: m.stage,
        difficulty: Math.max(m.difficulty, run.difficulty),
        title: m.label,
        onEnd: (res) => {
          if (!res.playerWon) { this.showArcadeFail(res); return; }
          run.step++;
          if (run.step >= run.matches.length) this.showArcadeEnding();
          else this.playLadderMatch();
        },
      }),
    });
  }

  showArcadeFail(res) {
    this.view = 'results';
    this.currentGame = null;
    this.backdrop();
    const p1 = fighterById(res.p1);
    const opp = fighterById(res.p2);
    const root = this._menu(`
      <div class="screen dim"><div class="center results">
        <div class="verdict loss">GAME OVER</div>
        <div class="line">${p1.name} falls to ${opp.name} · ${res.wins[0]} — ${res.wins[1]}</div>
        <div class="menu" style="margin-top:26px">
          <button class="btn primary" data-act="continue">Continue <span class="sub">costs 50 ¢ · keeps your progress</span></button>
          <button class="btn" data-act="restart">Restart Ladder</button>
          <button class="btn ghost" data-act="title">Main Menu</button>
        </div>
        <p class="lede" style="margin-top:14px">Coins: ${this.save.data.coins} ¢</p>
      </div></div>
    `, {
      continue: () => {
        if (this.save.data.coins < 50) { UI.toast('Not enough coins', 1500); return; }
        this.save.addCoins(-50);
        this.audio.sfx('confirm');
        this.playLadderMatch();
      },
      restart: () => this.startArcadeRun(this.ladder.playerId, this.ladder.difficulty),
      title: () => this.showTitle(),
    }, () => this.showTitle());
    return root;
  }

  showArcadeEnding() {
    this.view = 'ending';
    this.currentGame = null;
    this.backdrop();
    this.audio.playMusic('victory');
    this.save.data.fighter.bestStreak = Math.max(
      this.save.data.fighter.bestStreak || 0, this.ladder?.matches.length || 0,
    );
    this.save.addCoins(300);
    this.save.write();
    const run = this.ladder;
    const def = fighterById(run.playerId);
    const lines = endingFor(run.playerId);
    const root = this._menu(`
      <div class="screen dim"><div class="center results">
        <div class="badge">ARCADE CLEAR</div>
        <div class="verdict">${def.name}</div>
        <div class="line">${lines[0]}</div>
        <p class="lede" style="max-width:640px;margin:18px auto 0;font-size:15px">${lines[1] || ''}</p>
        <div class="scoreboard">
          <div><div class="k">Fights</div><div class="v">${run.matches.length}</div></div>
          <div><div class="k">Reward</div><div class="v">+300 ¢</div></div>
          <div><div class="k">Total coins</div><div class="v">${this.save.data.coins}</div></div>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="again">Run It Back</button>
          <button class="btn" data-act="tournament">Enter Tournament</button>
          <button class="btn ghost" data-act="title">Main Menu</button>
        </div>
      </div></div>
    `, {
      again: () => this.startArcadeRun(run.playerId, run.difficulty),
      tournament: () => this.showFighterSelect('tournament'),
      title: () => this.showTitle(),
    }, () => this.showTitle());
    return root;
  }

  // ----------------------------------------------------------------- tournament
  startTournament(playerId, difficulty) {
    this.tournament = new Tournament(playerId, undefined, difficulty);
    this.save.data.tournament.active = true;
    this.save.data.tournament.snapshot = this.tournament.snapshot();
    this.save.write();
    this.showBracket();
  }

  showBracket() {
    this.view = 'bracket';
    this.currentGame = null;
    this.backdrop();
    const t = this.tournament;
    if (!t) return this.showFighterSelect('tournament');

    if (t.champion) {
      const iWon = t.champion.isPlayer;
      if (iWon) { this.save.addCoins(500); }
      this.save.data.tournament.active = false;
      this.save.data.tournament.champion = t.champion.id;
      this.save.write();
      this.engine && this.audio.playMusic(iWon ? 'victory' : 'menu');
      const myDef = fighterById(t.playerId);
      const lossRound = t.rounds.findIndex((round) => round.some((m) => {
        const side = m.a.isPlayer ? 'a' : m.b.isPlayer ? 'b' : null;
        return side && m.winner && m.winner !== side;
      }));
      return this._menu(`
        <div class="screen dim"><div class="center results">
          <div class="badge">${iWon ? 'TOURNAMENT WON' : 'TOURNAMENT OVER'}</div>
          <div class="verdict ${iWon ? '' : 'loss'}">${t.champion.name}</div>
          <div class="line">Champion · ${myDef.name} ${iWon ? 'takes the belt' : `out in the ${ROUND_NAMES[lossRound] || 'bracket'}`}</div>
          <div class="scoreboard">
            <div><div class="k">Champion</div><div class="v">${t.champion.name}</div></div>
            <div><div class="k">Reward</div><div class="v">${iWon ? '+500 ¢' : '0 ¢'}</div></div>
            <div><div class="k">Coins</div><div class="v">${this.save.data.coins}</div></div>
          </div>
          <div class="menu">
            <button class="btn primary" data-act="new">New Tournament</button>
            <button class="btn ghost" data-act="title">Main Menu</button>
          </div>
        </div></div>
      `, {
        new: () => { this.tournament = null; this.showFighterSelect('tournament'); },
        title: () => this.showTitle(),
      }, () => this.showTitle());
    }

    const roundsHtml = t.rounds.map((round, ri) => `
      <div class="round">
        <h3>${ROUND_NAMES[ri] || 'ROUND ' + (ri + 1)}</h3>
        ${round.map((m) => {
          const winA = m.winner === 'a';
          const winB = m.winner === 'b';
          const slot = (e, win, lose) => `
            <div class="slot ${e.isPlayer ? 'player you' : ''} ${win ? 'winner' : ''} ${lose ? 'loser' : ''}">
              <span class="who"><span class="dot" style="background:${e.color}"></span>${e.name}</span>
              <span class="score">${win ? (m.score || '') : ''}</span>
            </div>`;
          return `<div style="display:flex;flex-direction:column;gap:4px">
            ${slot(m.a, winA, !!m.winner && !winA)}
            ${slot(m.b, winB, !!m.winner && !winB)}
          </div>`;
        }).join('')}
      </div>`).join('');

    const match = t.playerMatch;
    const opp = t.opponentOf(match);
    const action = match
      ? `<button class="btn primary" data-act="fight">Fight ${opp.name} · ${ROUND_NAMES[t.round]} ▸</button>`
      : `<button class="btn" data-act="sim">Simulate remaining rounds</button>`;

    return this._menu(`
      <div class="topbar">
        <button class="btn ghost" data-act="back">◀ Menu</button>
        <div class="crumb"><b>GRAND TOURNAMENT</b> · ${ROUND_NAMES[t.round]}</div>
        <div class="coins">${this.save.data.coins} ¢</div>
      </div>
      <div class="center" style="justify-content:flex-start;gap:20px;overflow:auto">
        <div class="bracket">${roundsHtml}</div>
        <div class="panel" style="width:min(760px,94vw);text-align:center">
          <p class="lede">${match ? `Your match: ${fighterById(t.playerId).name} vs ${opp.name}. Best of three rounds.` : 'Your run in this bracket has ended. Simulate the rest.'}</p>
          <div class="menu" style="margin-top:14px">
            ${action}
            <button class="btn ghost" data-act="reset">Reset Bracket</button>
          </div>
        </div>
      </div>
    `, {
      back: () => this.showTitle(),
      fight: () => this.startTournamentMatch(),
      sim: () => { t.simulateRound(); this.save.data.tournament.snapshot = t.snapshot(); this.save.write(); this.showBracket(); },
      reset: () => { this.tournament = null; this.showFighterSelect('tournament'); },
    }, () => (match ? this.startTournamentMatch() : null));
  }

  startTournamentMatch() {
    const t = this.tournament;
    const match = t?.playerMatch;
    if (!match) return;
    const opp = t.opponentOf(match);
    const stage = ['castle', 'harbor', 'coliseum'][Math.min(t.round, 2)];
    this.startFight({
      p1: t.playerId, p2: opp.id, stage,
      difficulty: Math.min(3, t.difficulty + t.round),
      title: ROUND_NAMES[t.round],
      onEnd: (res) => {
        const score = `${res.wins[0]}-${res.wins[1]}`;
        const snap = t.reportPlayerResult(res.playerWon, score);
        this.save.data.tournament.snapshot = snap;
        this.save.data.tournament.round = t.round;
        this.save.write();
        if (!res.playerWon) {
          // Bracket continues without the player.
          while (!t.champion) t.simulateRound();
          this.save.data.tournament.champion = t.champion.id;
          this.save.write();
        }
        this.showBracket();
      },
    });
  }

  // ----------------------------------------------------------------- kart mode
  showKartSelect() {
    this.view = 'kart-select';
    this.currentGame = null;
    this.backdrop();
    const tracks = [
      { id: 'skyway', name: 'Skyway Circuit', sub: 'Wide, fast, two chicane sections' },
      { id: 'sunset', name: 'Sunset Ridge', sub: 'Long sweepers, heavy drift lines' },
      { id: 'harbor', name: 'Dockyard Run', sub: 'Tight corners, short straights' },
    ];
    const sel = { track: 'skyway', difficulty: 1, laps: 3 };
    const render = () => {
      const root = this._menu(`
        <div class="topbar">
          <button class="btn ghost" data-act="back">◀ Menu</button>
          <div class="crumb"><b>SKY KART GP</b></div>
          <div class="coins">${this.save.data.coins} ¢</div>
        </div>
        <div class="center" style="justify-content:flex-start;gap:16px">
          <h2 style="letter-spacing:.14em">CHOOSE A CIRCUIT</h2>
          <div class="roster" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
            ${tracks.map((t) => `
              <button class="card ${sel.track === t.id ? 'selected' : ''}" data-act="track" data-id="${t.id}">
                <div class="swatch" style="background:linear-gradient(140deg,#0b2a4a,#1f6fd0 55%,#22e6ff)"></div>
                <div class="cname">${t.name}</div>
                <div class="cstyle">${t.sub}</div>
              </button>`).join('')}
          </div>
          <div class="panel" style="width:min(880px,94vw)">
            <div class="field"><label>Laps</label><div class="toggle">
              ${[3, 5].map((n) => `<button class="toggle ${sel.laps === n ? 'on' : ''}" data-act="laps" data-id="${n}">${n} laps</button>`).join('')}
            </div></div>
            <div class="field"><label>Rivals</label><div class="toggle">
              ${DIFF_NAMES.map((n, i) => `<button class="toggle ${sel.difficulty === i ? 'on' : ''}" data-act="diff" data-id="${i}">${n}</button>`).join('')}
            </div></div>
            <div class="field" style="border:0;padding-top:14px">
              <div class="lede">Hold <kbd>SHIFT</kbd> through a corner to drift; release for a mini-turbo. <kbd>SPACE</kbd> uses an item.</div>
              <button class="btn primary" style="width:auto;padding:14px 26px" data-act="start">RACE ▸</button>
            </div>
          </div>
        </div>
      `, {
        back: () => this.showTitle(),
        track: (el) => { sel.track = el.dataset.id; this.audio.sfx('select'); render(); },
        laps: (el) => { sel.laps = Number(el.dataset.id); this.audio.sfx('select'); render(); },
        diff: (el) => { sel.difficulty = Number(el.dataset.id); this.audio.sfx('select'); render(); },
        start: () => this.startKart(sel),
      }, () => this.startKart(sel));
      return root;
    };
    render();
  }

  startKart(sel) {
    this.audio.sfx('confirm');
    const cfg = {
      track: sel.track, laps: sel.laps, difficulty: sel.difficulty, mode: 'gp',
      onEnd: (res) => this.showKartResults(res, sel),
    };
    const factory = () => new KartGame(this, cfg);
    this.startGame(factory(), factory);
  }

  showKartResults(res, sel) {
    this.view = 'results';
    this.currentGame = null;
    this.backdrop();
    this.save.data.kart.races++;
    if (res.playerWon) this.save.data.kart.wins++;
    const key = `${sel.track}-${sel.laps}`;
    const best = this.save.data.kart.bestTimes[key];
    if (!best || res.time < best) this.save.data.kart.bestTimes[key] = res.time;
    if (res.playerWon) this.save.addCoins(80);
    this.save.write();
    const root = this._menu(`
      <div class="screen dim"><div class="center results">
        <div class="verdict ${res.position <= 1 ? '' : 'loss'}">${res.position === 1 ? '1ST PLACE' : `P${res.position}`}</div>
        <div class="line">${sel.track.toUpperCase()} · ${sel.laps} LAPS</div>
        <div class="scoreboard">
          <div><div class="k">Time</div><div class="v">${res.time.toFixed(2)}s</div></div>
          <div><div class="k">Best lap</div><div class="v">${res.bestLap.toFixed(2)}s</div></div>
          <div><div class="k">Coins</div><div class="v">+${res.playerWon ? 80 : 0}</div></div>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="again">Race Again</button>
          <button class="btn" data-act="tracks">Change Circuit</button>
          <button class="btn ghost" data-act="title">Main Menu</button>
        </div>
      </div></div>
    `, {
      again: () => this.startKart(sel),
      tracks: () => this.showKartSelect(),
      title: () => this.showTitle(),
    }, () => this.startKart(sel));
    return root;
  }

  // -------------------------------------------------------------- brawler mode
  showBrawlerSelect() {
    this.view = 'brawler-select';
    this.currentGame = null;
    this.backdrop();
    const sel = { fighter: this.save.data.lastFighter || DEFAULT_FIGHTER, difficulty: 1 };
    const render = () => {
      const root = this._menu(`
        <div class="topbar">
          <button class="btn ghost" data-act="back">◀ Menu</button>
          <div class="crumb"><b>STREET BRAWL</b></div>
          <div class="coins">${this.save.data.coins} ¢</div>
        </div>
        <div class="center" style="justify-content:flex-start;gap:14px;overflow:auto">
          <h2 style="letter-spacing:.14em">PICK YOUR FIGHTER</h2>
          <p class="lede">Three streets, eight waves each, one boss. Ghosts hit harder every stage.</p>
          <div class="roster">${FIGHTERS.map((def) => `
            <button class="card ${sel.fighter === def.id ? 'selected' : ''}" data-act="pick" data-id="${def.id}">
              <div class="swatch" style="background:${swatch(def)}"></div>
              <div class="cname">${def.name}</div>
              <div class="cstyle">${def.style}</div>
              <div class="stats">${statBars(def.stats)}</div>
            </button>`).join('')}
          </div>
          <div class="panel" style="width:min(880px,94vw)">
            <div class="field"><label>Difficulty</label><div class="toggle">
              ${DIFF_NAMES.map((n, i) => `<button class="toggle ${sel.difficulty === i ? 'on' : ''}" data-act="diff" data-id="${i}">${n}</button>`).join('')}
            </div></div>
            <div class="field" style="border:0;padding-top:14px">
              <div class="lede"><kbd>A</kbd><kbd>D</kbd> move · <kbd>W</kbd><kbd>S</kbd> lane · <kbd>J</kbd> punch · <kbd>K</kbd> kick · <kbd>L</kbd> heavy · <kbd>SPACE</kbd> jump</div>
              <button class="btn primary" style="width:auto;padding:14px 26px" data-act="start">FIGHT ▸</button>
            </div>
          </div>
        </div>
      `, {
        back: () => this.showTitle(),
        pick: (el) => { sel.fighter = el.dataset.id; this.audio.sfx('select'); render(); },
        diff: (el) => { sel.difficulty = Number(el.dataset.id); this.audio.sfx('select'); render(); },
        start: () => this.startBrawler(sel),
      }, () => this.startBrawler(sel));
      return root;
    };
    render();
  }

  startBrawler(sel) {
    this.audio.sfx('confirm');
    this.save.data.lastFighter = sel.fighter;
    this.save.write();
    const cfg = {
      fighter: sel.fighter, difficulty: sel.difficulty,
      onEnd: (res) => this.showBrawlerResults(res, sel),
    };
    const factory = () => new BrawlerGame(this, cfg);
    this.startGame(factory(), factory);
  }

  showBrawlerResults(res, sel) {
    this.view = 'results';
    this.currentGame = null;
    this.backdrop();
    const best = this.save.data.brawler.bestScore;
    if (res.score > best) this.save.data.brawler.bestScore = res.score;
    if (res.cleared) {
      this.save.data.brawler.stagesCleared++;
      this.save.data.brawler.wins++;
      this.save.addCoins(150);
    }
    this.save.write();
    const root = this._menu(`
      <div class="screen dim"><div class="center results">
        <div class="verdict ${res.cleared ? '' : 'loss'}">${res.cleared ? 'STAGE CLEAR' : 'KNOCKED DOWN'}</div>
        <div class="line">${fighterById(sel.fighter).name} · stage ${res.stage}</div>
        <div class="scoreboard">
          <div><div class="k">Score</div><div class="v">${res.score}</div></div>
          <div><div class="k">Waves</div><div class="v">${res.wavesCleared}</div></div>
          <div><div class="k">Coins</div><div class="v">+${res.cleared ? 150 : 0}</div></div>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="again">Run It Back</button>
          <button class="btn ghost" data-act="title">Main Menu</button>
        </div>
      </div></div>
    `, {
      again: () => this.startBrawler(sel),
      title: () => this.showTitle(),
    }, () => this.startBrawler(sel));
    return root;
  }

  // -------------------------------------------------------------------- overlays
  togglePause() {
    const g = this.currentGame;
    if (!g) return;
    if (g.paused) {
      g.resume?.();
      UI.clearScreen();
      this.audio.ensure();
      return;
    }
    g.pause?.();
    this.audio.sfx('back');
    this._menu(`
      <div class="screen dim"><div class="center">
        <div class="panel pause-sheet">
          <h2>PAUSED</h2>
          <p class="lede" style="margin-bottom:16px">Esc resumes.</p>
          <div class="menu">
            <button class="btn primary" data-act="resume">Resume</button>
            <button class="btn" data-act="restart">Restart</button>
            <button class="btn ghost" data-act="hub">Quit to Hub</button>
            <button class="btn ghost" data-act="title">Main Menu</button>
          </div>
        </div>
      </div></div>
    `, {
      resume: () => this.togglePause(),
      restart: () => {
        const f = this.gameFactory;
        if (!f) return this.quitToHub();
        this.startGame(f(), f);
      },
      hub: () => { this._clearKey(); this.quitToHub(); },
      title: () => { this._clearKey(); this.showTitle(); },
    }, () => this.togglePause());
  }

  showSettings() {
    this.view = 'settings';
    this.backdrop();
    const s = this.save.data.settings;
    const render = () => {
      const root = this._menu(`
        <div class="topbar">
          <button class="btn ghost" data-act="back">◀ Menu</button>
          <div class="crumb"><b>SETTINGS</b></div>
          <div class="coins">${this.save.data.coins} ¢</div>
        </div>
        <div class="center">
          <div class="panel" style="width:min(560px,94vw)">
            <h2>Audio</h2>
            <div class="field"><label>Music</label><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-act="music"></div>
            <div class="field"><label>Effects</label><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-act="sfx"></div>
            <div class="field"><label>Mute everything</label>
              <div class="toggle"><button class="${s.mute ? 'on' : ''}" data-act="mute">${s.mute ? 'On' : 'Off'}</button></div>
            </div>
            <h2 style="margin-top:18px">Graphics</h2>
            <div class="field"><label>Render quality</label><div class="toggle">
              ${['low', 'high'].map((q) => `<button class="toggle ${s.quality === q ? 'on' : ''}" data-act="quality" data-id="${q}">${q.toUpperCase()}</button>`).join('')}
            </div></div>
            <div class="field"><label>Controls &amp; move list</label><button class="btn ghost" data-act="controls">Open</button></div>
            <div class="field" style="border:0"><label>Reset all progress</label><button class="btn ghost" data-act="reset">Reset</button></div>
          </div>
          <p class="lede" style="margin-top:16px;text-align:center">Unofficial fan project · Street Fighter © Capcom</p>
        </div>
      `, {
        back: () => this.showTitle(),
        mute: () => { s.mute = !s.mute; this.audio.setMuted(s.mute); this.save.write(); render(); },
        quality: (el) => {
          s.quality = el.dataset.id;
          this.engine.setQuality(s.quality);
          this.save.write();
          render();
        },
        controls: () => this.showControls(),
        reset: () => {
          if (!confirm('Erase coins, tournament and arcade progress?')) return;
          this.save.reset();
          this.engine.setQuality(this.save.data.settings.quality);
          UI.toast('Progress reset', 1400);
          render();
        },
      }, () => this.showTitle());
      const music = root.querySelector('[data-act="music"]');
      const sfx = root.querySelector('[data-act="sfx"]');
      music?.addEventListener('input', (e) => {
        s.music = Number(e.target.value);
        this.audio.setLevels({ music: s.music });
        this.save.write();
      });
      sfx?.addEventListener('input', (e) => {
        s.sfx = Number(e.target.value);
        this.audio.setLevels({ sfx: s.sfx });
        this.audio.sfx('hit');
        this.save.write();
      });
    };
    render();
  }

  showControls() {
    this.view = 'controls';
    this.backdrop();
    const row = (k, d) => `<div class="field"><label>${d}</label><kbd>${k}</kbd></div>`;
    this._menu(`
      <div class="topbar">
        <button class="btn ghost" data-act="back">◀ Back</button>
        <div class="crumb"><b>CONTROLS &amp; MOVE LIST</b></div>
        <div></div>
      </div>
      <div class="center" style="justify-content:flex-start;overflow:auto">
        <div class="panel" style="width:min(980px,94vw)">
          <h2>Fighter</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 28px">
            ${row('A / D', 'Walk')}
            ${row('W', 'Jump')}
            ${row('S', 'Crouch')}
            ${row('Hold back', 'Block')}
            ${row('J', 'Punch')}
            ${row('K', 'Kick')}
            ${row('L', 'Fierce / heavy')}
            ${row('I', 'Special shortcut')}
          </div>
          <h2 style="margin-top:18px">Command specials</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 28px">
            ${row('↓ ↘ → + J', 'Fireball (Hadoken / Sonic Boom / Tiger Shot)')}
            ${row('→ ↓ ↘ + J', 'Anti-air uppercut (Shoryuken / Flash Kick)')}
            ${row('↓ ↙ ← + K', 'Rush special (Tatsumaki / Spinning Bird Kick)')}
            ${row('← ↙ ↓ ↘ → + L', 'Dash strike')}
            ${row('↓ ↘ → ↓ ↘ → + L', 'Super (needs full meter)')}
            ${row('J or K in air', 'Jump attack')}
            ${row('S + K', 'Low sweep')}
            ${row('S + J', 'Crouch punch')}
          </div>
          <h2 style="margin-top:18px">Kart</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 28px">
            ${row('A / D', 'Steer')}
            ${row('W', 'Accelerate')}
            ${row('S', 'Brake')}
            ${row('SHIFT', 'Drift (release for mini-turbo)')}
            ${row('SPACE', 'Use item')}
          </div>
          <h2 style="margin-top:18px">Brawler</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 28px">
            ${row('A / D', 'Move')}
            ${row('W / S', 'Change lane')}
            ${row('J / K / L', 'Punch / kick / heavy')}
            ${row('SPACE', 'Jump')}
          </div>
          <p class="lede" style="margin-top:16px">Gamepads are auto-detected: stick/d-pad moves, X punches, B kicks, Y heavy, A confirms, Start pauses.</p>
        </div>
      </div>
    `, { back: () => this.showTitle() }, () => this.showTitle());
  }
}
