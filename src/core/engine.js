import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ENV_PRESETS, loadEquirect } from '../render/assets.js';

/**
 * Engine: renderer, scene, camera, fixed-timestep loop and screen routing.
 *
 * Simulation runs at a fixed 60 Hz so fighting-game frame data, kart physics
 * and AI timing behave identically on 60/120/144 Hz displays. Rendering
 * happens once per animation frame.
 */
export class Engine {
  constructor(canvas, { input = null } = {}) {
    this.canvas = canvas;
    this.input = input;
    this.onContextLost = null;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.quality = 'high';
    // Respect the OS "reduce motion" setting for screen shake.
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    // Best anisotropy the GPU offers; stage textures sharpen their ground
    // planes at grazing angles with it.
    shared.maxAniso = this.renderer.capabilities?.getMaxAnisotropy?.() ?? 4;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05060f');
    this.scene.fog = new THREE.Fog('#05060f', 26, 84);

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
    this.camera.position.set(0, 3.2, 8);

    this.fixedStep = 1 / 60;
    this.acc = 0;
    this.last = 0;
    this.maxFrame = 0.1;
    this.timeScale = 1;
    this.running = false;
    this.screen = null;
    this._shake = 0;
    this._shakeTime = 0;
    this.elapsed = 0;
    this.fps = 60;

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    // A lost GPU context is unrecoverable for our purposes; surface it instead
    // of freezing on a black canvas.
    this._onContextLost = (event) => {
      event.preventDefault();
      this.stop();
      this.onContextLost?.(event);
    };
    canvas.addEventListener('webglcontextlost', this._onContextLost, false);

    this.resize();

    this._loop = this._loop.bind(this);
    this.composer = null;
  }

  /**
   * Bloom is what makes the neon stages read as arcade hardware rather than
   * polygons. It costs a downsample + blur chain, so it is a "high" preset
   * feature only.
   */
  /**
   * Image-based lighting. RoomEnvironment is generated in code (no HDR file),
   * and gives every PBR material soft studio reflections instead of flat
   * directional-only shading.
   */
  _initEnvironment() {
    if (this.roomEnv) return;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      const rt = pmrem.fromScene(room, 0.04);
      this.roomEnv = rt.texture;
      this.roomEnvRT = rt;
      room.dispose?.();
      pmrem.dispose();
    } catch (err) {
      console.warn('[engine] environment map unavailable', err);
    }
  }

  /**
   * Swap in a photographic HDR environment (PMREM-filtered) for the current
   * scene. Falls back silently to the procedural room when the file cannot be
   * fetched, and keeps the previous map until the new one is ready so there is
   * never an unlit frame.
   * @param {'studio'|'neon'|string} preset
   */
  async setEnvironment(preset = 'studio') {
    this.envPreset = preset;
    const url = ENV_PRESETS[preset] ?? ENV_PRESETS.studio;
    // PMREM filtering is expensive; filter each preset exactly once.
    const cached = this.envRTs?.get(url);
    if (cached) {
      this.envMap = cached.texture;
      this._applyEnvironment();
      return;
    }
    const texture = await loadEquirect(url);
    // A screen change during the download means this result is stale.
    if (!texture || this.envPreset !== preset || this.disposed) return;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const rt = pmrem.fromEquirectangular(texture);
      pmrem.dispose();
      if (!this.envRTs) this.envRTs = new Map();
      this.envRTs.set(url, rt);
      this.envMap = rt.texture;
      this._applyEnvironment();
    } catch (err) {
      console.warn('[engine] HDR environment rejected', err);
    }
  }

  _applyEnvironment() {
    const map = this.envMap ?? this.roomEnv;
    if (!this.scene || !map) return;
    this.scene.environment = map;
    // Keep the IBL subtle so the authored stage lighting still reads.
    this.scene.environmentIntensity = this.quality === 'low' ? 0.3 : 0.55;
  }

  _buildComposer() {
    const size = this.renderer.getSize(new THREE.Vector2());
    // MSAA has to live on the composer's render target; the context's own
    // antialias setting only applies to the default framebuffer.
    const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const composer = new EffectComposer(this.renderer, target);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(size.x, size.y);
    this.renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(this.renderPass);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.5, 0.82);
    composer.addPass(this.bloomPass);
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  _dropComposer() {
    if (!this.composer) return;
    this.composer.dispose?.();
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    this.camera.aspect = w / h;
    // Widen the field of view a touch on portrait screens so both fighters fit.
    this.camera.fov = this.camera.aspect < 1 ? 66 : 52;
    this.camera.updateProjectionMatrix();
    if (this.screen?.resize) this.screen.resize(w, h);
  }

  setScreen(screen) {
    if (this.screen?.unmount) {
      try { this.screen.unmount(); } catch (err) { console.error('unmount failed', err); }
    }
    this.screen = screen;
    this.acc = 0;
    this.timeScale = 1;
    // The previous screen disposed its own scene; start from a clean one rather
    // than reusing (and clearing) a dead object.
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05060f');
    this.scene.fog = new THREE.Fog('#05060f', 26, 84);
    if (screen?.mount) screen.mount(this);
    // Screens build their own scene and hand it to the engine for rendering.
    if (screen?.scene) this.scene = screen.scene;
    this._initEnvironment();
    this.envMap = null;
    this._applyEnvironment();
    // Scenes opt into a mood via `scene.userData.env`; everything else gets the
    // neutral studio HDR used by the title, select and fight screens.
    this.setEnvironment(this.scene.userData?.env ?? 'studio');
    if (this.screen?.resize) this.screen.resize(window.innerWidth, window.innerHeight);
  }

  shake(amount = 0.2, time = 0.18) {
    if (this.reducedMotion) return;
    this._shake = Math.max(this._shake, amount);
    this._shakeTime = Math.max(this._shakeTime, time);
  }

  /**
   * Render quality preset. Low drops the render resolution and shadows, which
   * is the difference between 60 fps and 25 fps on integrated GPUs.
   */
  setQuality(level) {
    this.quality = level === 'low' ? 'low' : 'high';
    const ratio = this.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = this.quality === 'high';
    this.renderer.shadowMap.needsUpdate = true;
    if (this.quality === 'high' && !this.composer) this._buildComposer();
    if (this.quality === 'low') this._dropComposer();
    this._applyEnvironment();
    // Materials cache the shadow state, so force a recompile of what is loaded.
    this.scene?.traverse?.((object) => {
      const material = object.material;
      if (!material) return;
      const list = Array.isArray(material) ? material : [material];
      for (const m of list) m.needsUpdate = true;
    });
    this.resize();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
  }

  _loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this._loop);

    let delta = (now - this.last) / 1000;
    this.last = now;
    if (!Number.isFinite(delta)) delta = 0;
    delta = Math.min(delta, this.maxFrame);
    this.fps = this.fps * 0.92 + delta * 0.08;
    this.elapsed += delta;

    const scaled = delta * this.timeScale;
    this.acc += scaled;
    let steps = 0;
    while (this.acc >= this.fixedStep && steps < 5) {
      // Input edges are consumed exactly once per simulation step, so a key
      // pressed between frames is seen by one tick and then cleared.
      this.input?.pollGamepad?.();
      this.screen?.update?.(this.fixedStep);
      this.input?.endTick?.();
      this.acc -= this.fixedStep;
      steps++;
    }
    if (steps === 5) this.acc = 0;

    // Camera shake is applied around the screen's own camera work.
    const cam = this.camera;
    let sx = 0, sy = 0, sz = 0;
    let shook = false;
    if (this._shakeTime > 0) {
      this._shakeTime -= delta;
      const k = Math.max(0, this._shakeTime) * this._shake;
      sx = (Math.random() - 0.5) * k;
      sy = (Math.random() - 0.5) * k;
      sz = (Math.random() - 0.5) * k * 0.4;
      cam.position.x += sx; cam.position.y += sy; cam.position.z += sz;
      shook = true;
    }

    if (this.composer && this.renderPass) {
      // Each screen owns its own scene, so the passes follow the engine.
      this.renderPass.scene = this.scene;
      this.renderPass.camera = cam;
      this.composer.render(delta);
    } else {
      this.renderer.render(this.scene, cam);
    }

    if (shook) {
      cam.position.x -= sx; cam.position.y -= sy; cam.position.z -= sz;
    }

    this.screen?.render?.(delta);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.stop();
    this.screen?.unmount?.();
    this._dropComposer();
    this.disposed = true;
    this.envMap?.dispose?.();
    this.envMap = null;
    for (const rt of this.envRTs?.values?.() ?? []) rt.dispose();
    this.envRTs = null;
    this.roomEnv?.dispose?.();
    this.roomEnvRT?.dispose?.();
    this.renderer.dispose();
  }
}

/** Standard three-point arcade lighting used by every stage. */
export function addLighting(scene, opts = {}) {
  const {
    hemi = ['#93c9ff', '#0a1030'],
    hemiIntensity = 0.65,
    sun = '#ffffff',
    sunIntensity = 1.6,
    sunPos = [6, 14, 8],
    shadows = true,
    rim = '#ff2e93',
    rimIntensity = 1.2,
  } = opts;

  const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemiIntensity);
  scene.add(h);

  const key = new THREE.DirectionalLight(sun, sunIntensity);
  key.position.set(...sunPos);
  key.castShadow = shadows;
  if (shadows) {
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 60;
    key.shadow.camera.left = -18;
    key.shadow.camera.right = 18;
    key.shadow.camera.top = 18;
    key.shadow.camera.bottom = -18;
    key.shadow.bias = -0.0009;
    key.shadow.normalBias = 0.035;
  }
  scene.add(key);

  const back = new THREE.DirectionalLight(rim, rimIntensity);
  back.position.set(-8, 6, -10);
  scene.add(back);

  return { hemi: h, key, rim: back };
}

/** Shared geometry/material caches keep the procedural cast cheap to build. */
export const shared = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 12),
  cone: new THREE.ConeGeometry(1, 1, 12),
  capsule: new THREE.CapsuleGeometry(1, 1, 4, 10),
  mats: new Map(),
};

export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (shared.mats.has(key)) return shared.mats.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.05,
    flatShading: opts.flat ?? true,
    emissive: new THREE.Color(opts.emissive ?? '#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
  shared.mats.set(key, m);
  return m;
}

/** A cheap glowing material for neon trim, projectiles and UI-in-world bits. */
/** Clamped texture anisotropy for ground/prop textures. */
export function textureAnisotropy(limit = 8) {
  return Math.min(shared.maxAniso ?? 4, limit);
}

export function glowMat(color, intensity = 2.2) {
  const key = `glow:${color}:${intensity}`;
  if (shared.mats.has(key)) return shared.mats.get(key);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), toneMapped: false });
  m.color.multiplyScalar(Math.min(intensity, 3));
  shared.mats.set(key, m);
  return m;
}

/** Adds a box mesh sized in world units. */
export function boxMesh(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(shared.box, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * True for materials that come from the shared cache. Screens must not dispose
 * these on teardown or the next screen renders with a dead material.
 */
export function isSharedMaterial(candidate) {
  if (!candidate) return false;
  for (const material of shared.mats.values()) if (material === candidate) return true;
  return false;
}

export function rand(min, max) { return min + Math.random() * (max - min); }
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function damp(a, b, lambda, dt) { return lerp(a, b, 1 - Math.exp(-lambda * dt)); }
export function approach(a, b, step) { return a < b ? Math.min(a + step, b) : Math.max(a - step, b); }
export function randPick(arr) { return arr[(Math.random() * arr.length) | 0]; }
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
