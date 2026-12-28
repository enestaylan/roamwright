/**
 * Where birds sit in a broad crown: places by chance along its boughs, for a flock that has settled in a tree. Worker-safe.
 *
 * ```js
 * import { crownRoosts } from 'roamwright/geometry/plants/crown-roosts.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * // a dozen birds in an acacia that is drawn twice its size
 * const places = crownRoosts({ x: 4, y: 0.6, z: -9, size: 2, count: 12, random: mulberry32(7) });
 * console.log(places[0]); // { x, y, z, yaw }, as a flock at rest takes them
 * ```
 *
 * @level part
 * @need birds that sit in the crown of a tree
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Finds them.
 *
 * @param {object} tree
 * @param {number} tree.x Its foot, metres; `y` and `z` likewise.
 * @param {number} tree.y
 * @param {number} tree.z
 * @param {number} [tree.size=1] How many times its model's size it is drawn.
 * @param {number} [tree.count=14] How many sit in it.
 * @param {[number, number]} [tree.reach=[1.2, 3.8]] How near its trunk and how far from it, metres of the model.
 * @param {[number, number]} [tree.up=[4.4, 6.8]] How low in the crown and how high, metres of the model.
 * @param {() => number} tree.random Numbers from 0 to 1.
 * @returns {{ x: number, y: number, z: number, yaw: number }[]} Metres, and radians about the upright.
 */
export function crownRoosts({ x, y, z, size = 1, count = 14, reach: [near, far] = [1.2, 3.8], up: [low, high] = [4.4, 6.8], random }) {
  return Array.from({ length: count }, () => {
    const angle = random() * TAU,
      away = size * (near + random() * (far - near));
    return {
      x: x + Math.cos(angle) * away,
      z: z + Math.sin(angle) * away,
      y: y + size * (low + random() * (high - low)),
      yaw: random() * TAU,
    };
  });
}
