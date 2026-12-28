/**
 * Lays something long from one place to another, whichever way that is and however far: tongs from the coin they hold to the hand that holds them, a staff
 * from the ground to a fist, a rope to what it hauls. For what is built standing on its origin along y.
 *
 * ```js
 * import { Object3D, Vector3 } from 'three';
 * import { layBetween } from 'roamwright/motion/machines/held-between.js';
 *
 * const tongs = new Object3D(); // 0.5 m long from its origin up
 * layBetween(tongs, new Vector3(0, 1, 0), new Vector3(0.3, 1.2, 0), { long: 0.5 });
 * ```
 *
 * @level part
 * @need tongs, a staff or a rope that reaches from one moving thing to another
 * @module
 */
import { Vector3 } from 'three';

const UP = new Vector3(0, 1, 0),
  way = new Vector3();

/**
 * @param {import('three').Object3D} object
 * @param {Vector3} foot Where its origin is, in its parent's frame.
 * @param {Vector3} end What it reaches to. May be the vector of anything else: neither is changed.
 * @param {{ long?: number, most?: number }} [told] `long`: metres of it as it is built, by which it is drawn out to reach; `most`: metres it is
 *   drawn out at most, so that it falls short of what is too far.
 * @returns {number} Metres from the one to the other. Where that is nothing, it is left as it was.
 */
export function layBetween(object, foot, end, { long = 1, most = Infinity } = {}) {
  const far = way.copy(end).sub(foot).length();
  object.position.copy(foot);
  if (far < 1e-4) return far;
  object.quaternion.setFromUnitVectors(UP, way.divideScalar(far));
  object.scale.y = Math.min(far, most) / long;
  return far;
}
