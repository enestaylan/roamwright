/**
 * What colours a bare hide: noise in three dimensions, a blend of two linear colours, and marks laid over it.
 *
 * ```js
 * const [dark, pale] = [[0.05, 0.04, 0.03], [0.2, 0.16, 0.12]];
 * blend(dark, pale, mottle(0.1 * 9, 0.4 * 9, 0.2 * 9)); // the colour at a place of the hide: marks a ninth of a metre across
 * ```
 *
 * @level matter
 * @need the mottled colour of a bare hide
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { clamp, eased, lerp } from '../../math/numbers/scalar.js';

const hash = createHash(41);

/**
 * Smooth noise, 0 to 1, a cell to a unit.
 *
 * @param {number} x The place, a cell of the noise to a unit; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number} 0 to 1.
 */
function mottle(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    u = eased(x - i),
    v = eased(y - j),
    w = eased(z - k),
    at = (a, b, c) => hash(i + a, j + b, k + c),
    plane = c => lerp(lerp(at(0, 0, c), at(1, 0, c), u), lerp(at(0, 1, c), at(1, 1, c), u), v);
  return lerp(plane(0), plane(1), w);
}
/**
 * Two linear colours mixed.
 *
 * @param {number[]} a One.
 * @param {number[]} b The other.
 * @param {number} t 0 or less all of `a`, 1 or more all of `b`.
 * @returns {number[]} A new colour.
 */
const blend = (a, b, t) => {
  const s = clamp(t, 0, 1);
  return [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
};
/**
 * A linear colour made lighter or darker.
 *
 * @param {number[]} a The colour.
 * @param {number} by Times as light.
 * @returns {number[]} A new colour.
 */
const shade = (a, by) => [a[0] * by, a[1] * by, a[2] * by];

export { blend, mottle, shade };
