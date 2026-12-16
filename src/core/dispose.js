/**
 * GPU resource teardown.
 *
 * Three.js does not free GPU buffers on garbage collection: a geometry or
 * material is only released when `.dispose()` is called. Because this game
 * builds a new scene for every match, race and wave set, skipping teardown
 * leaks VRAM for the whole session. This walks a scene once on unmount.
 *
 * Some resources are deliberately shared between screens (the material cache in
 * engine.js, the geometry cache inside the character rig builder). Those must
 * survive teardown, so they are skipped by identity.
 */
import { isSharedMaterial } from './engine.js';
import { isSharedGeometry } from '../render/character.js';

function disposeMaterial(material) {
  if (!material || isSharedMaterial(material)) return;
  for (const value of Object.values(material)) {
    if (value && value.isTexture) value.dispose();
  }
  material.dispose?.();
}

/** Dispose every geometry, material and texture under `root` that we own. */
export function disposeObject(root) {
  if (!root || !root.traverse) return;
  root.traverse((object) => {
    if (!object.isMesh && !object.isPoints && !object.isLine) return;
    const geometry = object.geometry;
    if (geometry && !isSharedGeometry(geometry)) geometry.dispose?.();
    const material = object.material;
    if (Array.isArray(material)) material.forEach(disposeMaterial);
    else disposeMaterial(material);
  });
}

/** Dispose the whole scene graph and empty it. */
export function disposeScene(scene) {
  if (!scene) return;
  disposeObject(scene);
  scene.clear();
}
