import * as THREE from 'three';
import { clearHud } from './ui.js';
import { disposeScene } from './dispose.js';

/**
 * Shared lifecycle for every playable mode.
 *
 * Contract (enforced by the engine):
 *   mount(engine) -> build() -> update(dt)* -> [pause/resume]* -> unmount() -> teardown()
 *
 * The important property is that all game-flow delays are simulation timers
 * (`this.after`), not `setTimeout`. That means they pause with the game, they
 * stop when the screen is torn down, and headless tests can drive them by
 * stepping `update()` instead of waiting on the wall clock.
 */
export class Game {
  constructor(app, opts = {}) {
    this.app = app;
    this.opts = opts;
    this.paused = false;
    this.time = 0;
    this.musicTrack = null;
    this._timers = [];
    this._disposed = false;
  }

  mount(engine) {
    this.engine = engine;
    this.input = this.app.input;
    this.audio = this.app.audio;
    this.scene = new THREE.Scene();
    this.time = 0;
    this._disposed = false;
    this.build();
    if (this.musicTrack) this.audio?.playMusic(this.musicTrack);
  }

  update(dt) {
    if (this.paused || this._disposed) return;
    this.time += dt;
    this._runTimers(dt);
    this.step(dt);
  }

  // ------------------------------------------------------------- subclass hooks
  /** Build the 3D world, entities and HUD. */
  build() {}
  /** Advance one fixed simulation step. */
  step() {}
  /** Optional: release GPU resources owned by the mode. HUD/music are handled here. */
  teardown() {}
  /** Optional: react to being paused (e.g. release a held note). */
  onPause() {}
  /** Optional: react to resuming (e.g. reset engine.timeScale). */
  onResume() {}
  /** Optional: screen resized. */
  resize() {}
  /** Optional: post-render hook. */
  render() {}

  // ------------------------------------------------------------------- lifecycle
  pause() {
    if (this.paused || this._disposed) return;
    this.paused = true;
    this.audio?.stopMusic();
    this.onPause();
  }

  resume() {
    if (!this.paused || this._disposed) return;
    this.paused = false;
    this.audio?.ensure?.();
    if (this.musicTrack) this.audio?.playMusic(this.musicTrack);
    this.onResume();
  }

  unmount() {
    if (this._disposed) return;
    this._disposed = true;
    this._timers.length = 0;
    try {
      this.teardown();
    } finally {
      clearHud();
      this.audio?.stopMusic?.();
      disposeScene(this.scene);
      this.paused = false;
    }
  }

  // ---------------------------------------------------------------------- timers
  /**
   * Schedule `fn` after `seconds` of simulated time. Returns a handle that
   * `cancel` can drop, e.g. when a round is interrupted.
   */
  after(seconds, fn) {
    const timer = { left: Math.max(0, seconds), fn, dead: false };
    if (this._disposed) return timer;
    this._timers.push(timer);
    return timer;
  }

  cancel(timer) {
    if (timer) timer.dead = true;
  }

  _runTimers(dt) {
    if (!this._timers.length) return;
    for (const timer of this._timers) {
      if (timer.dead) continue;
      timer.left -= dt;
      if (timer.left <= 0) {
        timer.dead = true;
        timer.fn();
      }
    }
    if (this._timers.some((t) => t.dead)) this._timers = this._timers.filter((t) => !t.dead);
  }
}
