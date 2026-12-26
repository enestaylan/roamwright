/**
 * What a map of lawns holds at a place: turf that stops a little short of what bounds the lawn, and the gravel walks across it, each with a soft edge
 * about as wide as a texel of the map. For the bake of a town's ground. Worker-safe: no Three.js.
 *
 * ```js
 * import { lawnAt } from 'roamwright/geometry/land/lawn-map.js';
 *
 * const lawn = { r: [0, 0, 8, 6], w: [[0, 6, 0, -2]] }; // 16 m by 12 m, a walk up its middle
 * lawnAt(lawn, 3, 1).turf; // 1: on the grass
 * lawnAt(lawn, 0.4, 1).walk; // 1: on the gravel
 * ```
 *
 * @level matter
 * @need lawns and gravel walks on a town's ground, as the shares of a map
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} Lawn
 * @property {number[]} r Its middle and half its breadth and depth, `[x, z, halfX, halfZ]`, metres.
 * @property {number[][]} w Its walks, each from one point to another, `[x, z, x, z]`.
 */

/**
 * The shares of turf and of gravel at a place.
 *
 * @param {Lawn} lawn Where it lies.
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @param {object} [options]
 * @param {number} [options.inset=0.9] How far inside its bounds the turf ends, metres.
 * @param {number} [options.walk=1.35] Half the breadth of a walk.
 * @param {number} [options.soft=0.25] Metres to either side over which turf goes over into what is beside it; a walk's edge is a little firmer.
 * @returns {{ turf: number, walk: number }} Each 0 to 1.
 */
export function lawnAt({ r: [middleX, middleZ, halfX, halfZ], w: walks }, x, z, { inset = 0.9, walk = 1.35, soft = 0.25 } = {}) {
  let near = 1e9;
  for (const [ax, az, bx, bz] of walks) {
    const [dx, dz] = [bx - ax, bz - az],
      t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  const over = Math.max(Math.abs(x - middleX) - halfX, Math.abs(z - middleZ) - halfZ) + inset;
  return { turf: sstep(soft, -soft, over), walk: sstep(walk + soft * 0.6, walk - soft * 0.6, near) };
}
