/**
 * The fight screen: simulation + camera + rendering + input + sound.
 *
 * Fixed 60 Hz simulation, variable-rate rendering, and every visual element is
 * derived from simulation state, so a paused frame can never desync the art.
 */
import { Match } from './sim.js';
import { Brain, AI_TIERS } from './ai.js';
import { drawFighter, drawSpark, drawFocusLines } from './art.js';
import { buildStage, drawStage } from './stage.js';
import { drawHud, drawBanner } from './hud.js';
import { fighterById, stageById } from './data.js';

const STEP = 1 / 60;

export class FightScreen {
  /**
   * @param {import('../app.js').App} app
   * @param {object} opts
   */
  constructor(app, opts = {}) {
    this.app = app;
    this.opts = {
      p1: 'ryu', p2: 'ken', stage: 'dohyo', tier: 1,
      roundsToWin: 2, timer: 99, humanP2: false, seed: Date.now() & 0xffff,
      ...opts,
    };
    this.match = new Match({
      p1: fighterById(this.opts.p1),
      p2: fighterById(this.opts.p2),
      stage: this.opts.stage,
      roundsToWin: this.opts.roundsToWin,
      timer: this.opts.timer,
      seed: this.opts.seed,
    });
    this.brain = new Brain(this.match, 1, this.opts.tier, () => this.match.rng());
    this.stage = buildStage(stageById(this.opts.stage));
    this.sparks = [];
    this.ghost = [1, 1];
    this.cam = { x: 0, zoom: 1, shakeX: 0, shakeY: 0 };
    this.acc = 0;
    this.raf = 0;
    this.time = 0;
    this.bannerT = 0;
    this.banner = null;
    this.done = false;
    this.paused = false;
    this.resultSent = false;
    this.last = 0;
    this._loop = this._loop.bind(this);
  }

  // ------------------------------------------------------------- lifecycle
  mount(container) {
    const canvas = document.createElement('canvas');
    canvas.className = 'fight-canvas';
    container.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this._loadStageArt();
    this.app.audio?.sfx('select');
    this.app.audio?.playMusic('fight');
  }

  /** Optional painted panel for the stage background; the code-drawn backdrop
   *  renders until (and if) it arrives. */
  _loadStageArt() {
    if (typeof Image === 'undefined' || !this.stage?.def?.back) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { this.stage.image = img; };
    img.onerror = () => { this.stage.image = null; };
    img.src = this.stage.def.back;
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.view = { w, h, dpr };
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._loop);
  }

  pause() { this.paused = true; }
  resume() { this.paused = false; this.last = performance.now(); }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener('resize', this._onResize);
    this.canvas?.remove();
    this.canvas = null;
  }

  get alive() { return !!this.canvas; }

  // ----------------------------------------------------------------- loop
  _loop(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= STEP && guard < 5) {
        this.step();
        this.acc -= STEP;
        guard += 1;
      }
      this.time += dt;
    }
    this.render();
    this.raf = requestAnimationFrame(this._loop);
  }

  /** One fixed simulation frame. */
  step() {
    const m = this.match;
    const input = this.app.input;
    input.pollGamepads();

    const i1 = input.read(0);
    const i2 = this.opts.humanP2 ? input.read(1) : (m.phase === 'fight' ? this.brain.update() : { dir: 5, mask: 0, press: 0 });

    m.step(i1, i2);
    this._consume(m.drainEvents());

    // Health ghosts chase the real value for a readable damage trail.
    this.ghost[0] += (m.p1.health / m.p1.fullHealth - this.ghost[0]) * 0.06;
    this.ghost[1] += (m.p2.health / m.p2.fullHealth - this.ghost[1]) * 0.06;

    this.sparks = this.sparks.filter((s) => (s.t += STEP) < 0.5);
    if (this.bannerT > 0) this.bannerT -= STEP;

    if (m.phase === 'matchEnd' && !this.resultSent) {
      this.resultSent = true;
      this.banner = { text: m.result.winner === 0 ? 'YOU WIN' : 'YOU LOSE', sub: this._matchSub() };
      this.bannerT = 2.2;
      this.app.audio?.sfx(m.result.winner === 0 ? 'win' : 'lose');
      setTimeout(() => { if (!this.done) { this.done = true; this.opts.onEnd?.(m.result); } }, 1600);
    }
  }

  _matchSub() {
    const r = this.match.result;
    if (!r) return '';
    return `${this.match.p1.def.name} ${r.wins[0]} — ${r.wins[1]} ${this.match.p2.def.name}`;
  }

  /** Turn simulation events into sound, sparks and screen motion. */
  _consume(events) {
    for (const e of events) {
      switch (e.type) {
        case 'hit':
          this.sparks.push({ x: e.x, y: e.y, t: 0, r: e.heavy ? 46 : 30, color: e.color ?? '#ffe08a' });
          this.app.audio?.sfx(e.heavy ? 'heavy' : 'hit');
          break;
        case 'block':
          this.sparks.push({ x: e.x, y: e.y, t: 0, r: 20, color: '#9fd8ff' });
          this.app.audio?.sfx('block');
          break;
        case 'parry':
          this.sparks.push({ x: e.x, y: e.y, t: 0, r: 34, color: '#b7ffe6' });
          this.app.audio?.sfx('block');
          break;
        case 'clash':
          this.sparks.push({ x: e.x, y: e.y, t: 0, r: 40, color: '#ffffff' });
          this.app.audio?.sfx('block');
          break;
        case 'wallBounce':
          this.sparks.push({ x: e.x, y: 120, t: 0, r: 44, color: '#ffd166' });
          this.app.audio?.sfx('heavy');
          break;
        case 'fireball':
          this.app.audio?.sfx('fireball');
          break;
        case 'special':
          this.app.audio?.sfx('fireball');
          break;
        case 'whiff':
          this.app.audio?.sfx('whiff');
          break;
        case 'jump':
        case 'prejump':
          this.app.audio?.sfx('jump');
          break;
        case 'land':
          this.sparks.push({ x: e.x, y: 12, t: 0, r: 24, color: '#c9b8a0' });
          break;
        case 'throw':
          this.app.audio?.sfx('heavy');
          break;
        case 'dizzy':
        case 'guardBreak':
          this.sparks.push({ x: this.match.fighters[e.side].x, y: 150, t: 0, r: 30, color: '#ffd166' });
          break;
        case 'roundStart':
          this.banner = { text: `ROUND ${e.round}` };
          this.bannerT = 0.9;
          this.app.audio?.sfx('go');
          break;
        case 'ko':
          this.banner = { text: 'K.O.', sub: e.perfect ? 'PERFECT' : '' };
          this.bannerT = 3;
          this.focus = 1;
          this.app.audio?.sfx('ko');
          break;
        case 'timeOver':
          this.banner = { text: 'TIME OVER' };
          this.bannerT = 2.4;
          break;
        default:
          break;
      }
    }
  }

  // --------------------------------------------------------------- render
  render() {
    const ctx = this.ctx;
    if (!ctx || !this.view) return;
    const { w, h } = this.view;
    const m = this.match;

    // Camera: frame both fighters, zooming in when they close the distance.
    const mid = (m.p1.x + m.p2.x) / 2;
    const dist = Math.abs(m.p1.x - m.p2.x);
    const targetZoom = Math.max(0.92, Math.min(1.45, (w * 0.66) / (dist + 460)));
    this.cam.zoom += (targetZoom - this.cam.zoom) * 0.08;
    this.cam.x += (mid - this.cam.x) * 0.12;
    const scale = (h * 0.44 / 180) * this.cam.zoom;
    const groundY = h * 0.82;

    const shake = m.shake * 14;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    ctx.save();
    ctx.translate(sx, sy);

    drawStage(ctx, { w, h }, { x: this.cam.x, zoom: this.cam.zoom, groundY }, this.stage, this.time);

    const project = (wx) => w / 2 + (wx - this.cam.x) * scale;

    // projectiles
    for (const p of m.projectiles) {
      const x = project(p.x);
      const y = groundY - p.y * scale * 0.62;
      const r = p.spec.radius * scale * 0.8;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, p.spec.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(10,8,14,0.8)';
      ctx.stroke();
    }

    // fighters: the one further from camera (higher x on screen = nearer) last
    const order = [m.p1, m.p2].sort((a, b) => (a === m.p1 ? -1 : 1));
    for (const f of order) {
      drawFighter(ctx, f, { x: project(f.x), groundY, scale, time: this.time });
    }

    for (const s of this.sparks) {
      drawSpark(ctx, project(s.x), groundY - s.y * scale * 0.62, s.r * scale * 0.8, s.color, s.t);
    }

    ctx.restore();

    // Super / KO emphasis
    if (this.focus > 0) {
      drawFocusLines(ctx, w, h, Math.min(1, this.focus));
      this.focus = Math.max(0, this.focus - 0.02);
    }
    if (m.phase === 'ko' && m.phaseT < 10) {
      ctx.fillStyle = `rgba(255,255,255,${0.75 - m.phaseT * 0.07})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawHud(ctx, m, { w, h }, {
      ghost: this.ghost, combo: m.combo, tier: AI_TIERS[this.opts.tier]?.name,
    });

    if (this.bannerT > 0 && this.banner) {
      drawBanner(ctx, { w, h }, this.banner.text, this.banner.sub, 1 - this.bannerT / 0.3);
    } else if (m.phase === 'intro' && m.phaseT > 20) {
      drawBanner(ctx, { w, h }, 'FIGHT!', null, m.phaseT / 54, '#ff8a5a');
    }

    if (this.paused) {
      ctx.fillStyle = 'rgba(6,4,10,0.72)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe6a8';
      ctx.font = `900 ${Math.round(h * 0.06)}px "Arial Black", Impact, sans-serif`;
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.font = `600 ${Math.round(h * 0.022)}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(246,236,216,0.75)';
      ctx.fillText('ESC to resume · Q to quit to menu', w / 2, h / 2 + h * 0.06);
    }
  }
}
