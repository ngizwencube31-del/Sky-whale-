/**
 * Input: keyboard + gamepad, normalised into the six-button fighting layout.
 *
 * Two players on one keyboard:
 *   P1  WASD to move · J K L = light/medium/heavy punch · U I O = light/medium/heavy kick
 *   P2  arrows to move · numpad 1 2 3 = punches · numpad 4 5 6 = kicks
 *
 * `read(player)` returns one frame of input as `{dir, mask, press}` where `dir`
 * is numpad notation, `mask` is the held buttons and `press` is the buttons that
 * went down since the previous read. The simulation consumes exactly that.
 */
import { BTN } from '../fight/data.js';

const BUTTON_BITS = {
  LP: BTN.LP, MP: BTN.MP, HP: BTN.HP, LK: BTN.LK, MK: BTN.MK, HK: BTN.HK,
};

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyJ: 'LP', KeyK: 'MP', KeyL: 'HP', KeyU: 'LK', KeyI: 'MK', KeyO: 'HK',
};

const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Numpad1: 'LP', Numpad2: 'MP', Numpad3: 'HP', Numpad4: 'LK', Numpad5: 'MK', Numpad6: 'HK',
};

const PAD_AXES = { left: 14, right: 15, up: 12, down: 13 };
const PAD_BUTTONS = { LP: 2, MP: 3, HP: 5, LK: 0, MK: 1, HK: 7 };

export class Input {
  constructor() {
    this.held = [new Set(), new Set()];
    this.queue = [0, 0];
    this.anyPress = false;
    this.padPrev = [[], []];
    this.listeners = new Map();
    this.enabled = true;

    this._onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const p1 = P1_KEYS[e.code];
      const p2 = P2_KEYS[e.code];
      if (!p1 && !p2) return;
      if (e.repeat) return;
      e.preventDefault();
      if (p1) this._down(0, p1);
      if (p2) this._down(1, p2);
    };

    this._onKeyUp = (e) => {
      const p1 = P1_KEYS[e.code];
      const p2 = P2_KEYS[e.code];
      if (p1) this.held[0].delete(p1);
      if (p2) this.held[1].delete(p2);
    };

    this._onBlur = () => {
      this.held.forEach((set) => set.clear());
      this.queue = [0, 0];
    };
  }

  bind() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  unbind() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  _down(player, action) {
    if (this.held[player].has(action)) return;
    this.held[player].add(action);
    const bit = BUTTON_BITS[action];
    if (bit) this.queue[player] |= bit;
    this.anyPress = true;
    this.listeners.get(action)?.forEach((fn) => fn());
  }

  on(action, fn) {
    if (!this.listeners.has(action)) this.listeners.set(action, new Set());
    this.listeners.get(action).add(fn);
    return () => this.listeners.get(action)?.delete(fn);
  }

  isDown(player, action) { return this.held[player].has(action); }

  /** Poll gamepads and fold their edges into the same queues. */
  pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let p = 0; p < 2; p += 1) {
      const pad = pads?.[p];
      if (!pad) continue;
      let mask = 0;
      for (const [action, index] of Object.entries(PAD_BUTTONS)) {
        const btn = pad.buttons[index];
        const down = btn?.pressed || (btn?.value ?? 0) > 0.5;
        if (down) {
          mask |= BUTTON_BITS[action];
          if (!this.padPrev[p][index]) this.queue[p] |= BUTTON_BITS[action];
        }
        this.padPrev[p][index] = down;
      }
      this.padMasks = this.padMasks ?? [0, 0];
      this.padMasks[p] = mask;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      this.padDir = this.padDir ?? [5, 5];
      const dead = 0.4;
      let x = 0;
      let y = 0;
      if (pad.buttons[PAD_AXES.left]?.pressed || ax < -dead) x = -1;
      if (pad.buttons[PAD_AXES.right]?.pressed || ax > dead) x = 1;
      if (pad.buttons[PAD_AXES.up]?.pressed || ay < -dead) y = -1;
      if (pad.buttons[PAD_AXES.down]?.pressed || ay > dead) y = 1;
      this.padDir[p] = x === 0 && y === 0 ? 5 : x === 0 ? (y > 0 ? 2 : 8) : y === 0 ? (x > 0 ? 6 : 4) : (x > 0 ? (y > 0 ? 3 : 9) : (y > 0 ? 1 : 7));
    }
  }

  /** One frame of input for a player. Clears that player's press queue. */
  read(player) {
    const set = this.held[player];
    const x = (set.has('right') ? 1 : 0) - (set.has('left') ? 1 : 0);
    const y = (set.has('down') ? 1 : 0) - (set.has('up') ? 1 : 0);
    let dir = x === 0 && y === 0 ? 5 : x === 0 ? (y > 0 ? 2 : 8) : y === 0 ? (x > 0 ? 6 : 4) : (x > 0 ? (y > 0 ? 3 : 9) : (y > 0 ? 1 : 7));

    let mask = 0;
    for (const [action, bit] of Object.entries(BUTTON_BITS)) if (set.has(action)) mask |= bit;
    if (this.padMasks?.[player]) {
      mask |= this.padMasks[player];
      if (this.padDir?.[player] !== 5) dir = this.padDir[player];
    }
    const press = this.queue[player];
    this.queue[player] = 0;
    return { dir, mask, press };
  }

  /** Menu helper: was any attack/confirm button pressed this frame? */
  consumeAny() {
    const hit = this.anyPress;
    this.anyPress = false;
    return hit;
  }

  destroy() {
    this.unbind();
    this.held.forEach((set) => set.clear());
  }
}
