/**
 * Sheets and ribbons of water as meshes: on the layer of the waters, which mirrors leave out, drawn after the land and never moving.
 *
 * ```js
 * import { waterMesh } from 'roamwright/rendering/water/water-meshes.js';
 * import { waterPlane } from 'roamwright/rendering/water/water-material.js';
 *
 * const lake = waterMesh(waterPlane(200, 120), material, { y: 4.5 });
 * ```
 *
 * @level part
 * @need a lake, a sea or a stream to be drawn where it stands
 * @module
 */

import * as THREE from 'three';

/** The layer all water is on: a camera sees it, a mirror's does not. */
export const WATER_LAYER = 1;

/** The draw order of still water, and of streams, which run out over it. */
export const WATER_ORDER = Object.freeze({ still: 5, stream: 6 });

/**
 * Makes the mesh of a water.
 * @param {THREE.BufferGeometry} geometry - Its sheet or ribbon.
 * @param {THREE.Material} material - Its water (`createWaterMaterials`).
 * @param {object} [options]
 * @param {number} [options.x=0] - Where it lies.
 * @param {number} [options.y=0] - The height of its surface, for a sheet whose own is 0.
 * @param {number} [options.z=0] - Where it lies.
 * @param {number} [options.order=WATER_ORDER.still] - Its draw order.
 * @returns {THREE.Mesh} The mesh.
 */
export function waterMesh(geometry, material, { x = 0, y = 0, z = 0, order = WATER_ORDER.still } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.renderOrder = order;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.layers.set(WATER_LAYER);
  return mesh;
}
