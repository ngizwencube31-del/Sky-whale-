/**
 * External art assets, all CC0 (Poly Haven — see public/assets/CREDITS.md).
 *
 * Two rules keep this safe:
 *  1. Nothing here is allowed to block a frame. Characters and stages are built
 *     with procedural materials immediately; real maps are patched in when (and
 *     if) they finish downloading.
 *  2. Everything degrades to a no-op without a DOM, so the headless test harness
 *     can still construct rigs and stages.
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { textureAnisotropy } from '../core/engine.js';

const CAN_LOAD = typeof document !== 'undefined';
const BASE = `${import.meta.env?.BASE_URL ?? './'}assets/`;

/** Photographic HDRIs used for image-based lighting, per scene mood. */
export const ENV_PRESETS = {
  studio: `${BASE}hdri/studio.hdr`,
  neon: `${BASE}hdri/neon.hdr`,
};

/**
 * PBR map sets. `normal` is an OpenGL-convention normal map; `arm` packs
 * ambient occlusion / roughness / metalness into R/G/B, which is exactly the
 * layout three.js samples for roughnessMap (green) and metalnessMap (blue).
 */
const MATERIAL_URLS = {
  fabric: { normal: `${BASE}materials/fabric/normal.jpg`, arm: `${BASE}materials/fabric/arm.jpg` },
  leather: { normal: `${BASE}materials/leather/normal.jpg`, arm: `${BASE}materials/leather/arm.jpg` },
  metal: { normal: `${BASE}materials/metal/normal.jpg`, arm: `${BASE}materials/metal/arm.jpg` },
  concrete: { normal: `${BASE}materials/concrete/normal.jpg` },
};

/**
 * Every asset path this module may request, relative to the public root.
 * `tests/smoke.mjs` asserts each one exists, so a typo fails CI instead of
 * silently degrading to the procedural fallback.
 */
export const ASSET_PATHS = [
  ...Object.values(ENV_PRESETS),
  ...Object.values(MATERIAL_URLS).flatMap((set) => Object.values(set)),
].map((url) => url.replace(/^\.\//, '').replace(/^\//, ''));

const loader = CAN_LOAD ? new THREE.TextureLoader() : null;
const setCache = new Map();
const tileCache = new Map();

function loadSet(kind) {
  if (setCache.has(kind)) return setCache.get(kind);
  const urls = MATERIAL_URLS[kind];
  const promise = new Promise((resolve) => {
    if (!urls || !loader) {
      resolve(null);
      return;
    }
    const out = {};
    let remaining = Object.keys(urls).length;
    const done = () => {
      remaining -= 1;
      if (remaining === 0) resolve(out);
    };
    for (const [slot, url] of Object.entries(urls)) {
      loader.load(
        url,
        (tex) => {
          // Normal + ARM data are linear; only albedo may be sRGB.
          tex.colorSpace = THREE.NoColorSpace;
          out[slot] = tex;
          done();
        },
        undefined,
        () => done(),
      );
    }
  });
  setCache.set(kind, promise);
  return promise;
}

/** One tiled texture per (kind, slot, repeat) — never one upload per material. */
function tiled(kind, slot, tex, repeat) {
  const key = `${kind}:${slot}:${repeat}`;
  if (tileCache.has(key)) return tileCache.get(key);
  const clone = tex.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeat, repeat);
  clone.anisotropy = textureAnisotropy(8);
  clone.needsUpdate = true;
  tileCache.set(key, clone);
  return clone;
}

/**
 * Patch a material with a real PBR surface. Safe to call before the maps load
 * and idempotent afterwards.
 *
 * @param {THREE.MeshStandardMaterial} material
 * @param {'fabric'|'leather'|'metal'|'concrete'} kind
 * @param {{repeat?: number, normalScale?: number, roughness?: boolean}} [opts]
 */
export function surface(material, kind, opts = {}) {
  if (!CAN_LOAD || !material || !MATERIAL_URLS[kind]) return material;
  const { repeat = 2, normalScale = 0.4, roughness = true } = opts;
  loadSet(kind).then((maps) => {
    if (!maps || material.userData.surface === kind) return;
    if (maps.normal) {
      material.normalMap = tiled(kind, 'normal', maps.normal, repeat);
      material.normalScale.set(normalScale, normalScale);
    }
    if (roughness && maps.arm) {
      const arm = tiled(kind, 'arm', maps.arm, repeat);
      material.roughnessMap = arm;
      material.metalnessMap = arm;
    }
    material.userData.surface = kind;
    material.needsUpdate = true;
  });
  return material;
}

const envCache = new Map();

/**
 * Load an equirectangular HDR. Resolves to null when there is no browser (the
 * engine then keeps its procedural RoomEnvironment lighting).
 * @param {string} url
 * @returns {Promise<THREE.Texture|null>}
 */
export function loadEquirect(url) {
  if (!CAN_LOAD) return Promise.resolve(null);
  if (envCache.has(url)) return envCache.get(url);
  const promise = new Promise((resolve) => {
    new RGBELoader().load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        resolve(tex);
      },
      undefined,
      () => {
        console.warn('[assets] HDR unavailable, keeping procedural IBL:', url);
        resolve(null);
      },
    );
  });
  envCache.set(url, promise);
  return promise;
}
