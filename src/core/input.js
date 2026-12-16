/**
 * Input: keyboard + gamepad unified into named actions with per-tick edge
 * detection. Directions are also recorded in numpad notation (1-9) so the
 * fighting game can recognise quarter-circles and dragon punches.
 */

const KEY_ACTIONS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'punch',
  KeyK: 'kick',
  KeyL: 'heavy',
  Space: 'action',
  KeyI: 'special',
  ShiftLeft: 'drift', ShiftRight: 'drift',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Escape: 'pause',
  KeyM: 'mute',
  KeyF: 'fullscreen',
  KeyH: 'help',
  KeyR: 'restart',
};

const PAD_BUTTONS = {
  0: ['confirm', 'action'],
  1: ['kick'],
  2: ['punch'],
  3: ['heavy'],
  4: ['block'],
  5: ['special'],
  6: ['special'],
  7: ['special'],
  8: ['pause', 'back'],
  9: ['pause'],
  12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'],
};

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.axis = { x: 0, y: 0 };
    this.padIndex = null;
    this.padPrev = [];
    this.dirBuffer = [];
    this.listeners = new Map();
    this.enabled = true;

    this._onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const action = KEY_ACTIONS[e.code];
      if (!action) return;
      // Let the game own the keyboard, but never trap browser reload/devtools keys.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) {
        e.preventDefault();
      }
      // Ignore OS key-repeat so a held key is not treated as repeated presses.
      if (this.held.has(action)) return;
      this._press(action);
      this.held.add(action);
      this._emitAction(action);
    };
    this._onKeyUp = (e) => {
      const action = KEY_ACTIONS[e.code];
      if (!action) return;
      this.held.delete(action);
      this.released.add(action);
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this._onBlur = () => {
      // Losing focus must not leave a key latched or a press pending.
      this.held.clear();
      this.pressed.clear();
      this.released.clear();
      this.axis.x = 0;
      this.axis.y = 0;
    };
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('gamepadconnected', (e) => { this.padIndex = e.gamepad.index; });
    window.addEventListener('gamepaddisconnected', () => { this.padIndex = null; });
  }

  on(action, fn) {
    if (!this.listeners.has(action)) this.listeners.set(action, new Set());
    this.listeners.get(action).add(fn);
    return () => this.listeners.get(action)?.delete(fn);
  }

  _emitAction(action) {
    this.listeners.get(action)?.forEach((fn) => fn());
  }

  _press(action) {
    this.pressed.add(action);
    // Feed the motion buffer with a fresh direction entry.
    this._recordDir(action);
  }

  _recordDir(action) {
    const dx = (this.held.has('right') || action === 'right' ? 1 : 0) - (this.held.has('left') || action === 'left' ? 1 : 0);
    const dy = (this.held.has('down') || action === 'down' ? 1 : 0) - (this.held.has('up') || action === 'up' ? 1 : 0);
    if (dx === 0 && dy === 0) return;
    const num = dx === 0 ? (dy > 0 ? 2 : 8) : dy === 0 ? (dx > 0 ? 6 : 4) : dy > 0 ? (dx > 0 ? 3 : 1) : (dx > 0 ? 9 : 7);
    const last = this.dirBuffer[this.dirBuffer.length - 1];
    if (!last || last.d !== num) this.dirBuffer.push({ d: num, t: performance.now() });
  }

  isDown(action) { return this.held.has(action); }
  wasPressed(action) { return this.pressed.has(action); }
  wasReleased(action) { return this.released.has(action); }

  /** Analogue-friendly horizontal axis in [-1, 1]. */
  get x() { return (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0); }
  get y() { return (this.held.has('down') ? 1 : 0) - (this.held.has('up') ? 1 : 0); }

  pollGamepad() {
    if (this.padIndex === null) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[this.padIndex];
    if (!pad) return;
    const dead = 0.35;
    this.axis.x = Math.abs(pad.axes[0] || 0) > dead ? pad.axes[0] : 0;
    this.axis.y = Math.abs(pad.axes[1] || 0) > dead ? pad.axes[1] : 0;

    const now = performance.now();
    for (let i = 0; i < pad.buttons.length; i++) {
      const down = pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.5;
      const was = !!this.padPrev[i];
      if (down && !was) {
        for (const a of PAD_BUTTONS[i] || []) {
          this.held.add(a);
          this._press(a);
          this._emitAction(a);
        }
      } else if (!down && was) {
        for (const a of PAD_BUTTONS[i] || []) {
          // Only clear when no other pad button still maps to the action.
          const stillDown = (PAD_BUTTONS[i] || []).some((other) => other !== a && this.held.has(other));
          if (!stillDown) this.held.delete(a);
          this.released.add(a);
        }
      }
      this.padPrev[i] = down;
    }

    for (const [axisIndex, neg, pos] of [[0, 'left', 'right'], [1, 'up', 'down']]) {
      const v = pad.axes[axisIndex] || 0;
      if (v < -dead && !this.held.has(neg)) { this.held.add(neg); this._press(neg); }
      else if (v > dead && !this.held.has(pos)) { this.held.add(pos); this._press(pos); }
      else if (Math.abs(v) <= dead) { this.held.delete(neg); this.held.delete(pos); }
    }
    if (pad.axes[0] && Math.abs(pad.axes[0]) > dead) this.dirBuffer.push({ d: pad.axes[0] > 0 ? 6 : 4, t: now });
  }

  /** Directional input relative to a facing (+1 right / -1 left) as numpad. */
  dirRelative(facing) {
    const dx = this.x * facing;
    const dy = this.y;
    if (dx === 0 && dy === 0) return 5;
    if (dx === 0) return dy > 0 ? 2 : 8;
    if (dy === 0) return dx > 0 ? 6 : 4;
    return dy > 0 ? (dx > 0 ? 3 : 1) : (dx > 0 ? 9 : 7);
  }

  /** Returns true when `pattern` (array of numpad dirs) is a suffix of recent input. */
  matchMotion(pattern, facing, windowMs = 320) {
    const now = performance.now();
    const recent = this.dirBuffer.filter((e) => now - e.t < windowMs);
    const seq = [];
    for (const e of recent) {
      const rel = this._relativeNumpad(e.d, facing);
      if (seq[seq.length - 1] !== rel) seq.push(rel);
    }
    let pi = 0;
    for (let i = 0; i < seq.length && pi < pattern.length; i++) {
      if (seq[i] === pattern[pi]) pi++;
    }
    return pi === pattern.length;
  }

  _relativeNumpad(d, facing) {
    if (facing >= 0) return d;
    // Mirror horizontally: 6<->4, 3<->1, 9<->7.
    return { 1: 3, 2: 2, 3: 1, 4: 6, 5: 5, 6: 4, 7: 9, 8: 8, 9: 7 }[d];
  }

  clearMotions() { this.dirBuffer.length = 0; }

  /** Call once per simulation tick, after all systems read the frame input. */
  endTick() {
    this.pressed.clear();
    this.released.clear();
    if (this.dirBuffer.length > 24) this.dirBuffer.splice(0, this.dirBuffer.length - 24);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.listeners.clear();
    this.held.clear();
    this.pressed.clear();
    this.released.clear();
  }
}
