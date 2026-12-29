/**
 * Sums with points, ways and colours held as plain `[x, y, z]` arrays, for building shapes. Each gives a new array, but for
 * those named `…Into` and `…InPlace`, which write into one they are given: work done in every frame takes only these.
 *
 * ```js
 * const up = unit(cross([0, 0, 2], [1, 0, 0]));
 * const top = moved([0, 1, 0], up, 2.5);
 * ```
 *
 * @level matter
 * @need to add, turn and cross points held as three numbers in a row, without Three.js
 * @module
 */

import { lerp } from './scalar.js';

/**
 * The way square to two others, by the right hand: along x and y it is z. As long as the area between the two.
 *
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]} `[x, y, z]`.
 */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * How far one way goes along another: the cosine between them where both are 1 long, 0 where they are square to each other.
 *
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number} The sum of the products.
 */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A way made 1 long. One without length stays as it is, all zeros.
 *
 * @param {ArrayLike<number>} way
 * @returns {number[]} `[x, y, z]`.
 */
const unit = way => {
  const length = Math.hypot(way[0], way[1], way[2]) || 1;
  return [way[0] / length, way[1] / length, way[2] / length];
};

/**
 * The way from `b` to `a`.
 *
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {number[]} `[x, y, z]`, `a` less `b`.
 */
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * The point reached from `start` by going along `way`.
 *
 * @param {number[]} start
 * @param {number[]} way
 * @param {number} [far=1] How many times the length of `way`; metres, where that is 1 long.
 * @returns {number[]} `[x, y, z]`.
 */
const moved = (start, way, far = 1) => [start[0] + way[0] * far, start[1] + way[1] * far, start[2] + way[2] * far];

/**
 * A point, a way or a colour between two others.
 *
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} share 0 is `from`, 1 is `to`.
 * @returns {number[]} `[x, y, z]`, or a colour's three parts.
 */
const mixed = (from, to, share) => [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share)];

/**
 * How far two points lie from each other.
 *
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {number} In their own unit, metres as a rule.
 */
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * {@link cross}, written into an array that is there already; it may be one of the two.
 *
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @param {number[]} out Takes the three numbers.
 * @returns {number[]} `out`.
 */
function crossInto(a, b, out) {
  const x = a[1] * b[2] - a[2] * b[1],
    y = a[2] * b[0] - a[0] * b[2],
    z = a[0] * b[1] - a[1] * b[0];
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

/**
 * {@link unit}, written over the way itself.
 *
 * @param {number[]} way Made 1 long; one without length stays all zeros.
 * @returns {number[]} `way`.
 */
function unitInPlace(way) {
  const length = Math.hypot(way[0], way[1], way[2]) || 1;
  way[0] /= length;
  way[1] /= length;
  way[2] /= length;
  return way;
}

/**
 * Turns a colour, or a point, a share of the way towards another.
 *
 * @param {number[]} color Its first three numbers are written over.
 * @param {ArrayLike<number>} to
 * @param {number} share 0 leaves it, 1 makes it `to`.
 */
const mixInto = (color, to, share) => {
  for (let i = 0; i < 3; i++) color[i] += (to[i] - color[i]) * share;
};
/**
 * One turn after another, each the three columns of its matrix.
 *
 * @param {number[][]} a The turn that comes last.
 * @param {number[][]} b The one before it.
 * @returns {number[][]}
 */
const joinedTurns = (a, b) => b.map(col => [0, 1, 2].map(k => a[0][k] * col[0] + a[1][k] * col[1] + a[2][k] * col[2]));

export { cross, crossInto, distance, dot, joinedTurns, minus, mixInto, mixed, moved, unit, unitInPlace };
