/**
 * Meshes of a land's own ground from plain arrays, as workers and the geometry modules make them: the rings of the plain past a land's border,
 * and what is laid over a sheet in its own earth, a cliff's face, a wall's stump or a ditch.
 *
 * ```js
 * import { landEdgeRings } from 'roamwright/geometry/land/land-edge.js';
 * import { groundRingsMesh } from 'roamwright/rendering/land/ground-meshes.js';
 *
 * const rings = landEdgeRings({
 *     half: 500,
 *     past: [0, 40, 100, 300, 900],
 *     along: 50,
 *     level: 12,
 *     colourAt: (x, z, out) => ((out[0] = 0.2), (out[1] = 0.24), (out[2] = 0.1), out),
 *     meanFrom: [40, 300],
 *     nearRings: 2,
 *   }),
 *   plain = groundRingsMesh(rings, [material, material]); // the ground near the border, and the far plain's
 * ```
 *
 * @level part
 * @need the plain past a land's border, or a face, a wall or a ditch of a land's own earth, as a mesh
 * @module
 */

import * as THREE from 'three';
import { cardOnly } from '../../geometry/rooms/card-only.js';

const ITEM_SIZES = { position: 3, normal: 3, color: 3, uv: 2 };

function geometryOf(arrays) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(ITEM_SIZES))
    if (arrays[name]) geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name], size));
  geometry.setIndex(ArrayBuffer.isView(arrays.index) ? new THREE.BufferAttribute(arrays.index, 1) : arrays.index);
  return geometry;
}

/**
 * Makes the mesh of a piece of ground, which never moves. Its arrays are let go once they are on the card.
 * @param {{ position: Float32Array, normal?: Float32Array, color?: Float32Array, uv?: Float32Array, index: Uint16Array | Uint32Array | number[] }} arrays
 *   - Its corners, in world coordinates, and its triangles.
 * @param {THREE.Material | THREE.Material[]} material - The ground it is of.
 * @param {object} [options]
 * @param {string} [options.name=''] - The mesh's name.
 * @param {boolean} [options.castShadow=false] - Whether it casts a shadow; it always takes one.
 * @returns {THREE.Mesh} The mesh.
 */
export function groundMesh(arrays, material, { name = '', castShadow = false } = {}) {
  const mesh = new THREE.Mesh(cardOnly(geometryOf(arrays)), material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Makes the mesh of the plain past a land's border, its normals smoothed over the plain's swells.
 * @param {{ position: Float32Array, normal: Float32Array, color: Float32Array, uv: Float32Array, index: number[], nearCount: number }} rings -
 *   What `landEdgeRings` returns.
 * @param {[THREE.Material, THREE.Material]} materials - The ground near the border, and the far plain's.
 * @returns {THREE.Mesh} The mesh, in two groups.
 */
export function groundRingsMesh({ nearCount, ...arrays }, materials) {
  const geometry = geometryOf(arrays);
  geometry.computeVertexNormals();
  geometry.addGroup(0, nearCount, 0);
  geometry.addGroup(nearCount, arrays.index.length - nearCount, 1);
  const mesh = new THREE.Mesh(cardOnly(geometry), materials);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
