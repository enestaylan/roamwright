/**
 * A crowd figure's welded arrays as a geometry, and a geometry's arrays as the weld takes them.
 *
 * ```js
 * const geometry = crowdGeometry(farCrowdArrays('distant')); // arrays that a worker has welded
 * ```
 *
 * @level part
 * @need my own dressed figure as one of a crowd
 * @module
 */

import * as THREE from 'three';
import { crowdArrays } from './crowd-weld.js';

/**
 * Borrows the welded typed arrays from `crowdArrays` into a `THREE.BufferGeometry` ready for instanced crowd skinning.
 *
 * @param {ReturnType<typeof crowdArrays>} arrays Welded crowd arrays.
 * @returns {THREE.BufferGeometry}
 */
export function crowdGeometry(arrays) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3, true));
  geo.setAttribute('aPalette', new THREE.BufferAttribute(arrays.aPalette, 1));
  geo.setAttribute('aTag', new THREE.BufferAttribute(arrays.aTag, 1));
  geo.setAttribute('aJoints', new THREE.BufferAttribute(arrays.aJoints, 2));
  geo.setAttribute('aWeight', new THREE.BufferAttribute(arrays.aWeight, 1, true));
  if (arrays.aSewn) {
    geo.setAttribute('aSewn', new THREE.BufferAttribute(arrays.aSewn, 4));
    geo.setAttribute('aCut', new THREE.BufferAttribute(arrays.aCut, 4));
  }
  if (arrays.aMore) geo.setAttribute('aMore', new THREE.BufferAttribute(arrays.aMore, 4));
  geo.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  return geo;
}

/**
 * Extracts raw attribute arrays from a `BufferGeometry` in the shape expected by `crowdArrays`.
 *
 * @param {THREE.BufferGeometry|null} g Geometry to inspect.
 * @returns {object|null}
 */
export function arraysOf(g) {
  return (
    g && {
      position: g.attributes.position.array,
      normal: g.attributes.normal.array,
      color: g.attributes.color.array,
      aTag: g.attributes.aTag?.array,
      skinIndex: g.attributes.skinIndex.array,
      skinWeight: g.attributes.skinWeight.array,
      index: g.index?.array,
    }
  );
}

/**
 * Welds a built figure geometry and optional accessory geometry into one crowd-skinned `BufferGeometry`.
 *
 * @param {THREE.BufferGeometry} g Base figure geometry.
 * @param {THREE.BufferGeometry|null} [extras=null] Optional accessory geometry.
 * @returns {THREE.BufferGeometry}
 */
export function crowdFigure(g, extras = null) {
  return crowdGeometry(crowdArrays(arraysOf(g), arraysOf(extras)));
}
