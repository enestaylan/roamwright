/**
 * A frame that points along something: a blade by the way it hangs, a crest by the way it stands.
 *
 * ```js
 * import { aimedFrame } from 'roamwright/geometry/builder/aimed-frame.js';
 *
 * const hanging = aimedFrame([0.2, 1, 0], [0, -1, 0.1], [1, 0, 0]); // from the hip down and a little forward
 * ```
 *
 * @level matter
 * @need to lay a thing along a line, one side of it turned as you want
 * @module
 */
import * as THREE from 'three';

/**
 * A frame that is aimed.
 *
 * @param {number[]} at Where its origin is.
 * @param {number[]} along The way its z runs.
 * @param {number[]} facing What its y is square to, as to its z: the way its x comes nearest to.
 * @returns {THREE.Matrix4} The frame.
 */
export function aimedFrame(at, along, facing) {
  const z = new THREE.Vector3(...along).normalize(),
    y = new THREE.Vector3().crossVectors(z, new THREE.Vector3(...facing)).normalize(),
    x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}
