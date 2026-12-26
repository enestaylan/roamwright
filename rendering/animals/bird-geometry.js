/**
 * Turns a bird's plain arrays, which a worker can make, into the geometry the graphics card draws.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';

const SIZES = { position: 3, normal: 3, color: 3, aTag: 1, aThin: 1, skinIndex: 4, skinWeight: 4 },
  WHOLE = new Set(['position', 'aTag', 'skinIndex']); // read as they are; the rest are shares of their type's range

/**
 * The geometry of a bird's arrays (geometry/animals/bird-body.js), or of a part of one (bird-parts.js), which has no bones.
 *
 * @param {Record<string, ArrayBufferView>} arrays The arrays by attribute, and `index`. They are not copied.
 * @returns {THREE.BufferGeometry}
 */
export function birdGeometry(arrays) {
  const geometry = new THREE.BufferGeometry();
  for (const name in SIZES)
    if (arrays[name]) geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name], SIZES[name], !WHOLE.has(name)));
  geometry.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  return geometry;
}
