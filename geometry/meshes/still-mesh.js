/**
 * Helper creating a mesh with shadow defaults, optional static-caster layer marking, and
 * configurable `matrixAutoUpdate` (enabled by default so subsequent `position`/`rotation`/`scale`
 * edits take effect without manual `updateMatrix()` calls).
 *
 * ```js
 * scene.add(stillMesh(geometry, material));
 * ```
 *
 * @level matter
 * @need a mesh of something that stands still, with its shadow, in one line
 * @module
 */

import * as THREE from 'three';
import { markStill } from './still-mark.js';

/**
 * Builds a `THREE.Mesh` configured for static or repositionable world geometry, enabling shadow
 * reception, optional shadow casting and static-caster registration (`markStill`).
 *
 * `matrixAutoUpdate` defaults to `true` so callers can position or move the returned mesh without
 * remembering a manual `updateMatrix()` call; pass `{ matrixAutoUpdate: false }` to freeze the
 * local matrix immediately at the origin.
 *
 * @param {THREE.BufferGeometry} geometry Geometry to render.
 * @param {THREE.Material} material Material applied to the mesh.
 * @param {boolean} [shadow=true] Whether the mesh casts shadows (and joins the static-caster layer).
 * @param {object} [options]
 * @param {boolean} [options.matrixAutoUpdate=true] Keep Three.js automatic local-matrix updates enabled.
 * @param {boolean} [options.receiveShadow=true] Whether the mesh receives shadows.
 * @returns {THREE.Mesh}
 */
export function stillMesh(geometry, material, shadow = true, { matrixAutoUpdate = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = receiveShadow;
  mesh.matrixAutoUpdate = matrixAutoUpdate;
  if (!matrixAutoUpdate) mesh.updateMatrix();
  if (shadow) markStill(mesh);
  return mesh;
}
