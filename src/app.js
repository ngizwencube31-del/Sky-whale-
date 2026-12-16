/**
 * RED HORIZON — application shell.
 *
 * Owns the DOM menus (title, character select, results), the persistent save,
 * audio and input, and hands control to `FightScreen` for actual matches.
 *
 * Flow: title → select → arcade ladder (6 fights) → ending → title.
 * Versus swaps the CPU for a second human on the same keyboard.
 */
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { save } from './core/save.js';
import { FightScreen } from './fight/screen.js';
import { ROSTER, fighterById } from './fight/data.js';

/** Arcade ladder. The last fight is the boss. */
export const LADDER = [
  { foe: 'ken', stage: 'dohyo', tier: 0, label: 'SEMIFINAL' },
  { foe: 'chunli', stage: 'harbor', tier: 0, label: 'SEMIFINAL' },
  { foe: 'guile', stage: 'coliseum', tier: 1, label: 'QUARTERFINAL' },
  { foe: 'zangief', stage: 'castle', tier: 1, label: 'QUARTERFINAL' },
  { foe: 'sagat', stage: 'coliseum', tier: 2, label: 'FINAL' },
  { foe: 'bison', stage: 'castle', tier: 3, label: 'GRAND FINAL' },
];

export class App {
  constructor() {
    this.input = new Input();
    this.audio = new AudioEngine(save.data.settings);
    this.screen = null;
    this.ui = null;
    this.stageEl = null;
    this.mode = 'title';
    this.cursor = Math.max(0, ROSTER.findIndex((f) => f.id === save.data.lastFighter));
    this.ladderIndex = 0;
    this.fighterId = save.data.lastFighter ?? 'ryu';
    this.lastResult = null;
    this._onKey = this._onKey.bind(this);
  }

  boot() {
    this.ui = document.getElementById('ui');
    this.stageEl = document.getElementById('stage');
    document.body.classList.add('booted');
    save.load();
    this.audio = new AudioEngine(save.data.settings);
    this.input.bind();
    window.addEventListener('keydown', this._onKey);
    this.showTitle();
  }

  // ------------------------------------------------------------------ utils
  setUi(html) {
    this.ui.innerHTML = html;
    this.ui.classList.add('visible');
  }

  clearUi() {
    this.ui.innerHTML = '';
    this.ui.classList.remove('visible');
  }

  teardownFight() {
    if (this.screen) {
      this.screen.destroy();
      this.screen = null;
    }
    this.stageEl.innerHTML = '';
  }

  /** Keyboard + click wiring for any `[data-action]` element. */
  wire(root = this.ui) {
    root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', () => this.act(el.dataset.action, el.dataset.value));
      el.addEventListener('mouseenter', () => this.audio.sfx('select'));
    });
  }

  act(action, value) {
    switch (action) {
      case 'arcade': this.showSelect('arcade'); break;
      case 'versus': this.showSelect('versus'); break;
      case 'help': this.showHelp(); break;
      case 'back': this.showTitle(); break;
      case 'pick': this.pickFighter(value); break;
      case 'menu': this.teardownFight(); this.showTitle(); break;
      case 'continue': this.nextLadderFight(); break;
      case 'retry': this.startFight(this.lastConfig); break;
      case 'resume': this.resumeFight(); break;
      case 'quit': this.teardownFight(); this.showTitle(); break;
      default: break;
    }
  }

  // ----------------------------------------------------------------- screens
  showTitle() {
    this.teardownFight();
    this.mode = 'title';
    this.audio.playMusic('title');
    const wins = save.data.career?.wins ?? 0;
    const clears = save.data.career?.clears ?? 0;
    this.setUi(`
      <section class="title-screen">
        <div class="logo">
          <span class="logo-top">RED</span>
          <span class="logo-bottom">HORIZON</span>
          <em>THE GRAND TOURNAMENT</em>
        </div>
        <div class="title-menu">
          <button data-action="arcade" class="menu-item"><b>ARCADE</b><span>Six fights. One ending.</span></button>
          <button data-action="versus" class="menu-item"><b>VERSUS</b><span>Two players, one keyboard.</span></button>
          <button data-action="help" class="menu-item"><b>HOW TO PLAY</b><span>Six buttons, motions, parries.</span></button>
        </div>
        <footer class="title-foot">
          <span>WINS <b>${wins}</b></span>
          <span>TOURNAMENTS <b>${clears}</b></span>
          <span class="credit">Unofficial fan project · Street Fighter © Capcom</span>
        </footer>
      </section>
    `);
    this.wire();
  }

  showSelect(mode = 'arcade') {
    this.teardownFight();
    this.mode = 'select';
    this.selectMode = mode;
    this.audio.playMusic('select');
    this.renderSelect();
  }

  renderSelect() {
    const cards = ROSTER.map((f, i) => `
      <button class="fighter-card ${i === this.cursor ? 'active' : ''}" data-action="pick" data-value="${f.id}"
        style="--accent:${f.palette.accent ?? f.palette.gi};--gi:${f.palette.gi};--skin:${f.palette.skin}">
        <span class="portrait"><i class="head" style="background:${f.palette.skin}"></i><i class="hair" style="background:${f.palette.hair}"></i></span>
        <span class="fname">${f.name}</span>
        <span class="fstyle">${f.style}</span>
      </button>`).join('');
    const f = ROSTER[this.cursor];
    this.setUi(`
      <section class="select-screen">
        <header class="select-head">
          <h2>SELECT YOUR FIGHTER</h2>
          <span class="mode-tag">${this.selectMode === 'versus' ? 'VERSUS' : 'ARCADE'}</span>
        </header>
        <div class="roster">${cards}</div>
        <aside class="fighter-info" style="--accent:${f.palette.accent ?? f.palette.gi}">
          <h3>${f.name}</h3>
          <p class="title-line">${f.title ?? ''}</p>
          <p class="bio">${f.bio}</p>
          <p class="quote">“${f.quote}”</p>
          <dl class="stats">
            <div><dt>WALK</dt><dd>${f.mods.walk.toFixed(2)}×</dd></div>
            <div><dt>POWER</dt><dd>${f.mods.power.toFixed(2)}×</dd></div>
            <div><dt>HEALTH</dt><dd>${Math.round(f.mods.health)}</dd></div>
          </dl>
          <button class="confirm" data-action="pick" data-value="${f.id}">FIGHT AS ${f.name}</button>
          <button class="ghost" data-action="back">BACK</button>
        </aside>
        <p class="select-hint">← → choose · ENTER fight · ESC back</p>
      </section>
    `);
    this.wire();
  }

  showHelp() {
    this.setUi(`
      <section class="help-screen">
        <h2>HOW TO PLAY</h2>
        <div class="help-grid">
          <div>
            <h3>MOVE</h3>
            <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, crouch, jump · double-tap a direction to dash</p>
            <h3>ATTACK — six buttons</h3>
            <p><kbd>J</kbd> light punch · <kbd>K</kbd> medium · <kbd>L</kbd> heavy</p>
            <p><kbd>U</kbd> light kick · <kbd>I</kbd> medium · <kbd>O</kbd> heavy</p>
          </div>
          <div>
            <h3>SPECIALS</h3>
            <p><b>↓ ↘ →</b> + punch — projectile</p>
            <p><b>→ ↓ ↘</b> + punch — dragon punch (invincible start)</p>
            <p><b>↓ ↙ ←</b> + kick — rush special</p>
            <p><b>↓ ↘ → ↓ ↘ →</b> + punch — SUPER (1 bar)</p>
            <h3>DEFENCE</h3>
            <p>Hold back to block · hold back during a low for crouch-block · tap forward just before a hit to <b>PARRY</b></p>
            <p><kbd>LP</kbd>+<kbd>LK</kbd> at point blank throws · press throw as you are grabbed to tech</p>
          </div>
        </div>
        <button class="ghost" data-action="back">BACK</button>
      </section>
    `);
    this.wire();
  }

  pickFighter(id) {
    this.audio.sfx('confirm');
    save.data.lastFighter = id;
    save.write();
    if (this.selectMode === 'versus') {
      this.startFight({ p1: id, p2: 'ken', stage: 'dohyo', tier: 2, humanP2: true, title: 'VERSUS' });
    } else {
      this.ladderIndex = 0;
      this.startArcade(id);
    }
  }

  startArcade(fighterId) {
    this.fighterId = fighterId;
    this.startLadderFight();
  }

  startLadderFight() {
    const step = LADDER[this.ladderIndex];
    this.startFight({
      p1: this.fighterId,
      p2: step.foe,
      stage: step.stage,
      tier: step.tier,
      title: step.label,
      ladder: true,
    });
  }

  /** @param {object} cfg */
  startFight(cfg) {
    this.lastConfig = cfg;
    this.clearUi();
    this.teardownFight();
    this.mode = 'fight';
    window.removeEventListener('keydown', this._onKey);
    const screen = new FightScreen(this, {
      ...cfg,
      onEnd: (result) => this.onFightEnd(result),
    });
    screen.mount(this.stageEl);
    screen.start();
    this.screen = screen;
    this.paused = false;
    window.addEventListener('keydown', this._onKey);
  }

  onFightEnd(result) {
    this.lastResult = result;
    const win = result.winner === 0;
    save.data.career = save.data.career ?? { wins: 0, losses: 0, clears: 0, bestStreak: 0 };
    if (win) save.data.career.wins += 1;
    else save.data.career.losses += 1;
    if (win && this.lastConfig?.ladder && this.ladderIndex === LADDER.length - 1) {
      save.data.career.clears = (save.data.career.clears ?? 0) + 1;
      save.addCoins(300);
    }
    save.write();
    this.teardownFight();
    this.mode = 'result';
    this.audio.playMusic(win ? 'title' : 'title');
    this.showResult(win);
  }

  showResult(win) {
    const isFinal = this.lastConfig?.ladder && this.ladderIndex === LADDER.length - 1;
    const foe = fighterById(this.lastConfig?.p2 ?? 'ken');
    const heading = isFinal && win ? 'CHAMPION' : win ? 'YOU WIN' : 'YOU LOSE';
    const body = isFinal && win
      ? `<p class="ending">The Grand Tournament is over. ${foe.name} is beaten, the horizon burns red, and the world remembers your name.</p>`
      : `<p class="ending">${win ? `${foe.name} falls. The ladder continues.` : `${foe.name} holds the line. Try again.`}</p>`;
    this.setUi(`
      <section class="result-screen ${win ? 'win' : 'lose'}">
        <h2>${heading}</h2>
        ${body}
        <div class="result-actions">
          ${win && !isFinal ? '<button class="confirm" data-action="continue">NEXT FIGHT</button>' : ''}
          ${!win && this.lastConfig?.ladder ? '<button class="confirm" data-action="retry">REMATCH</button>' : ''}
          <button class="ghost" data-action="retry">${win ? 'RUN IT BACK' : 'REMATCH'}</button>
          <button class="ghost" data-action="menu">MAIN MENU</button>
        </div>
      </section>
    `);
    this.wire();
  }

  nextLadderFight() {
    this.ladderIndex += 1;
    if (this.ladderIndex >= LADDER.length) {
      this.showResult(true);
      return;
    }
    this.startLadderFight();
  }

  // ------------------------------------------------------------ pause / keys
  _onKey(e) {
    if (this.mode === 'fight') {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.paused) this.resumeFight();
        else this.pauseFight();
      } else if (e.code === 'KeyQ' && this.paused) {
        this.teardownFight();
        this.showTitle();
      }
      return;
    }
    if (this.mode === 'select') {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.cursor = (this.cursor + 1) % ROSTER.length;
        this.audio.sfx('select');
        this.renderSelect();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.cursor = (this.cursor - 1 + ROSTER.length) % ROSTER.length;
        this.audio.sfx('select');
        this.renderSelect();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        this.pickFighter(ROSTER[this.cursor].id);
      } else if (e.code === 'Escape') {
        this.showTitle();
      }
    } else if (this.mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.showSelect('arcade');
      }
    } else if (this.mode === 'result') {
      if (e.code === 'Enter' || e.code === 'Space') {
        const win = this.lastResult?.winner === 0;
        if (win && this.ladderIndex < LADDER.length - 1) this.nextLadderFight();
        else if (this.lastConfig) this.startFight(this.lastConfig);
      } else if (e.code === 'Escape') {
        this.showTitle();
      }
    }
  }

  pauseFight() {
    if (!this.screen) return;
    this.paused = true;
    this.screen.pause();
  }

  resumeFight() {
    if (!this.screen) return;
    this.paused = false;
    this.screen.resume();
  }
}
