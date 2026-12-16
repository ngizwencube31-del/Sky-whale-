/**
 * AudioEngine — 100% procedurally synthesised arcade sound.
 * Nothing is loaded from disk: every hit, boost, coin and music loop is built
 * from oscillators and noise buffers, which keeps the build offline-friendly.
 */

const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  pent: [0, 3, 5, 7, 10],
};

const MUSIC = {
  menu: { bpm: 96, root: 45, scale: 'minor', bass: [0, 0, 7, 0, 5, 5, 3, 0], lead: [12, 15, 19, 15, 22, 19, 15, 12], hat: 2, pad: true },
  fight: { bpm: 138, root: 41, scale: 'minor', bass: [0, 0, 12, 0, 3, 3, 10, 0], lead: [24, 22, 19, 22, 24, 27, 24, 19], hat: 1, pad: false },
  kart: { bpm: 152, root: 43, scale: 'major', bass: [0, 7, 5, 7, 0, 7, 10, 7], lead: [12, 14, 16, 19, 16, 14, 12, 9], hat: 1, pad: false },
  brawl: { bpm: 128, root: 38, scale: 'minor', bass: [0, 0, 3, 3, 5, 5, 7, 10], lead: [12, 15, 12, 17, 19, 17, 15, 12], hat: 1, pad: true },
  story: { bpm: 84, root: 48, scale: 'minor', bass: [0, 0, 5, 5, 3, 3, 7, 7], lead: [19, 24, 22, 19, 17, 15, 14, 12], hat: 4, pad: true },
  victory: { bpm: 132, root: 48, scale: 'major', bass: [0, 4, 7, 12, 7, 4, 0, 0], lead: [24, 28, 31, 36, 31, 28, 24, 24], hat: 2, pad: true },
};

function midiToFreq(n) { return 440 * Math.pow(2, (n - 69) / 12); }

export class AudioEngine {
  constructor(settings = {}) {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.muted = !!settings.mute;
    this.musicLevel = settings.music ?? 0.42;
    this.sfxLevel = settings.sfx ?? 0.75;
    this.current = null;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._fade = 1;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    this.master.connect(comp).connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicLevel * 0.5;
    this.musicBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxLevel;
    this.sfxBus.connect(this.master);

    // One shared noise buffer for impacts, tyres and crowd texture.
    const len = Math.floor(this.ctx.sampleRate * 1.2);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.master) this.master.gain.value = mute ? 0 : 0.9;
  }

  setLevels({ music, sfx }) {
    if (typeof music === 'number') {
      this.musicLevel = music;
      if (this.musicBus) this.musicBus.gain.value = music * 0.5;
    }
    if (typeof sfx === 'number') {
      this.sfxLevel = sfx;
      if (this.sfxBus) this.sfxBus.gain.value = sfx;
    }
  }

  // ---------------------------------------------------------------- primitives
  tone({ freq = 440, freqEnd = null, type = 'square', dur = 0.15, gain = 0.3, attack = 0.005, lowpass = null, bus = 'sfx', detune = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (detune) osc.detune.value = detune;
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(lowpass, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(120, lowpass * 0.35), t + dur);
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(bus === 'music' ? this.musicBus : this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise({ dur = 0.2, gain = 0.3, type = 'highpass', freq = 900, q = 1, bus = 'sfx' }) {
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus === 'music' ? this.musicBus : this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // -------------------------------------------------------------------- effects
  sfx(name) {
    if (!this.ctx && !this.ensure()) return;
    switch (name) {
      case 'hit':
        this.noise({ dur: 0.09, gain: 0.42, freq: 1400 });
        this.tone({ freq: 220, freqEnd: 70, type: 'square', dur: 0.1, gain: 0.22 });
        break;
      case 'heavy':
        this.noise({ dur: 0.16, gain: 0.5, freq: 700 });
        this.tone({ freq: 160, freqEnd: 42, type: 'sawtooth', dur: 0.22, gain: 0.34, lowpass: 900 });
        break;
      case 'block':
        this.noise({ dur: 0.07, gain: 0.3, freq: 3200, type: 'bandpass', q: 4 });
        this.tone({ freq: 880, freqEnd: 520, type: 'triangle', dur: 0.08, gain: 0.16 });
        break;
      case 'whiff':
        this.noise({ dur: 0.13, gain: 0.16, freq: 2400, type: 'bandpass', q: 2 });
        break;
      case 'dash':
        this.noise({ dur: 0.18, gain: 0.22, freq: 1700, type: 'bandpass', q: 1.2 });
        this.tone({ freq: 300, freqEnd: 880, type: 'triangle', dur: 0.15, gain: 0.1 });
        break;
      case 'jump':
        this.tone({ freq: 300, freqEnd: 660, type: 'square', dur: 0.13, gain: 0.16 });
        break;
      case 'fireball':
        this.tone({ freq: 180, freqEnd: 900, type: 'sawtooth', dur: 0.28, gain: 0.2, lowpass: 1800 });
        this.noise({ dur: 0.28, gain: 0.14, freq: 2200 });
        break;
      case 'super':
        this.tone({ freq: 90, freqEnd: 40, type: 'sawtooth', dur: 0.9, gain: 0.32, lowpass: 600 });
        this.tone({ freq: 400, freqEnd: 1600, type: 'square', dur: 0.5, gain: 0.2 });
        this.noise({ dur: 0.9, gain: 0.2, freq: 600, type: 'lowpass' });
        break;
      case 'ko':
        this.tone({ freq: 220, freqEnd: 30, type: 'sawtooth', dur: 1.1, gain: 0.34, lowpass: 700 });
        this.noise({ dur: 0.7, gain: 0.28, freq: 400, type: 'lowpass' });
        break;
      case 'select':
        this.tone({ freq: 720, freqEnd: 1080, type: 'square', dur: 0.07, gain: 0.14 });
        break;
      case 'back':
        this.tone({ freq: 520, freqEnd: 260, type: 'square', dur: 0.09, gain: 0.13 });
        break;
      case 'confirm':
        this.tone({ freq: 660, freqEnd: 990, type: 'triangle', dur: 0.12, gain: 0.2 });
        this.tone({ freq: 990, freqEnd: 1320, type: 'sine', dur: 0.16, gain: 0.12 });
        break;
      case 'countdown':
        this.tone({ freq: 520, type: 'square', dur: 0.16, gain: 0.2 });
        break;
      case 'go':
        this.tone({ freq: 1040, type: 'square', dur: 0.3, gain: 0.24 });
        this.tone({ freq: 1560, type: 'triangle', dur: 0.35, gain: 0.14 });
        break;
      case 'boost':
        this.tone({ freq: 180, freqEnd: 1200, type: 'sawtooth', dur: 0.5, gain: 0.2, lowpass: 2600 });
        break;
      case 'coin':
        this.tone({ freq: 1320, type: 'square', dur: 0.06, gain: 0.16 });
        this.tone({ freq: 1760, type: 'square', dur: 0.1, gain: 0.12 });
        break;
      case 'item':
        this.tone({ freq: 520, freqEnd: 1040, type: 'triangle', dur: 0.14, gain: 0.16 });
        break;
      case 'lap':
        this.tone({ freq: 880, type: 'square', dur: 0.1, gain: 0.16 });
        this.tone({ freq: 1320, type: 'square', dur: 0.16, gain: 0.14 });
        break;
      case 'hurt':
        this.tone({ freq: 180, freqEnd: 90, type: 'sawtooth', dur: 0.2, gain: 0.24 });
        this.noise({ dur: 0.12, gain: 0.22, freq: 500 });
        break;
      case 'thunder':
        this.noise({ dur: 1.1, gain: 0.32, freq: 220, type: 'lowpass' });
        this.tone({ freq: 70, freqEnd: 28, type: 'sawtooth', dur: 0.7, gain: 0.18 });
        break;
      case 'win':
        [0, 4, 7, 12].forEach((semi, i) => {
          setTimeout(() => this.tone({ freq: midiToFreq(60 + semi), type: 'triangle', dur: 0.3, gain: 0.2 }), i * 110);
        });
        break;
      case 'lose':
        [0, -2, -5, -9].forEach((semi, i) => {
          setTimeout(() => this.tone({ freq: midiToFreq(57 + semi), type: 'sawtooth', dur: 0.36, gain: 0.18, lowpass: 1200 }), i * 140);
        });
        break;
      case 'whale':
        this.tone({ freq: 120, freqEnd: 260, type: 'sine', dur: 1.4, gain: 0.22 });
        this.tone({ freq: 240, freqEnd: 180, type: 'sine', dur: 1.6, gain: 0.12 });
        break;
      default:
        this.tone({ freq: 440, dur: 0.08, gain: 0.12 });
    }
  }

  // --------------------------------------------------------------------- music
  playMusic(trackName) {
    if (!MUSIC[trackName]) return;
    this.ensure();
    // No AudioContext (headless test, blocked autoplay, ancient browser):
    // music is a no-op, never a crash.
    if (!this.ctx) return;
    if (this.current === trackName && this._timer) return;
    this.stopMusic();
    this.current = trackName;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.06;
    this._timer = setInterval(() => this._schedule(), 30);
  }

  stopMusic() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this.current = null;
  }

  _schedule() {
    if (!this.ctx) return;
    const cfg = MUSIC[this.current];
    if (!cfg) return;
    const stepDur = 60 / cfg.bpm / 2; // eighth notes
    while (this._nextTime < this.ctx.currentTime + 0.16) {
      const step = this._step % 8;
      const scale = SCALES[cfg.scale];
      const bassNote = cfg.root + cfg.bass[step];
      const leadNote = cfg.root + cfg.lead[step];

      this._noteAt(bassNote, this._nextTime, stepDur * 1.7, 'triangle', 0.16, 420);
      if (step % 2 === 0 || cfg.hat < 2) {
        this._noteAt(leadNote, this._nextTime, stepDur * 0.9, 'square', 0.075, 3200);
      }
      if (step % cfg.hat === 0) this._noiseAt(this._nextTime, 0.045, 0.05);
      if (step === 0) this._noteAt(cfg.root + scale[0] + 24, this._nextTime, stepDur * 3, 'sine', 0.05, 6000);
      if (cfg.pad && step === 4) this._noteAt(cfg.root + scale[2] + 12, this._nextTime, stepDur * 4, 'sine', 0.05, 2400);

      this._nextTime += stepDur;
      this._step++;
    }
  }

  _noteAt(midi, time, dur, type, gain, lowpass) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    osc.type = type;
    osc.frequency.value = midiToFreq(midi);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(f).connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  /** Close the audio graph (tests, hot reload, teardown). */
  destroy() {
    this.stopMusic();
    try { this.ctx?.close?.(); } catch { /* already closed */ }
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
  }

  _noiseAt(time, dur, gain) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(g).connect(this.musicBus);
    src.start(time);
    src.stop(time + dur + 0.02);
  }
}
