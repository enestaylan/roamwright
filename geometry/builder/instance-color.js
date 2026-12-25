/**
 * The colours of instances: a white one for a batch that has none of its own.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';

/**
 * Attach a unit-white `instanceColor` buffer `(1, 1, 1)` to an `InstancedMesh` so untinted instanced meshes
 * share `USE_INSTANCING_COLOR` WebGL programs with tinted batches of the same material without changing shading.
 *
 * @template {THREE.InstancedMesh} T
 * @param {T} mesh
 * @returns {T}
 */
export function whiteInstanceColor(mesh) {
  if (!mesh.instanceColor) {
    const count = mesh.instanceMatrix.count;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  }
  return mesh;
}
