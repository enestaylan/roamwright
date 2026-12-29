/**
 * A limb of two bones brought to a place in space, its knee or elbow to a side one chooses: the turns of its first bone and the bend of its joint. For
 * poses that lie in no one plane, as a leg folded under one who sits on the ground. Worked out once for a body, and then kept.
 *
 * ```js
 * // a left leg of a person's size, the ankle before the other knee and its own knee out to the side
 * const { turns, bend } = limbTo({ long: [0.46, 0.39], from: [-0.1, 0.13, 0], to: [0.1, 0.07, 0.3], joint: [-1, 0.3, 0.5] });
 * ```
 *
 * @level part
 * @need a leg or an arm that ends where I say, with its knee or elbow pointing where I say
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { cross, dot, unit } from '../../math/numbers/vectors.js';

const STRAIGHT = 0.999; // of the limb's whole length: a joint locked to the end looks like a stilt

/**
 * @param {object} o
 * @param {number[]} o.long How long its two bones are.
 * @param {number[]} o.from Where it begins. @param {number[]} o.to Where its end is to come: what is out of reach, it points at.
 * @param {number[]} o.joint The way its middle joint points, roughly: only what of it lies across the limb counts.
 * @param {1 | -1} [o.bends=1] 1 for a knee, whose lower bone folds back; -1 for an elbow.
 * @returns {{ turns: number[], bend: number }} The first bone's turns about x, y and z (in the order XYZ, from hanging straight down), and the second's about x.
 */
export function limbTo({ long: [first, second], from, to, joint, bends = 1 }) {
  const way = to.map((v, k) => v - from[k]),
    far = clamp(Math.hypot(...way), Math.abs(first - second) + 1e-3, (first + second) * STRAIGHT),
    along = unit(way),
    aside = unit(joint.map((v, k) => v - along[k] * dot(joint, along))),
    share = (first * first + far * far - second * second) / (2 * first * far),
    out = Math.sqrt(Math.max(0, 1 - share * share)),
    upper = along.map((v, k) => v * share + aside[k] * out),
    lower = along.map((v, k) => (v * far - upper[k] * first) / second),
    bend = Math.acos(clamp(dot(upper, lower), -1, 1)),
    // the first bone's own axes: down its length, and the way its joint faces
    up = upper.map(v => -v),
    ahead = unit(upper.map((v, k) => bends * (Math.cos(bend) * v - lower[k]))),
    across = cross(up, ahead);
  return {
    turns: [Math.atan2(-ahead[1], ahead[2]), Math.asin(clamp(ahead[0], -1, 1)), Math.atan2(-up[0], across[0])],
    bend: bends * bend,
  };
}
