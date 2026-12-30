/**
 * How a body that rests still goes a little to and fro: never the way a pendulum does. A stander's sway has no beat of its own
 * (its slow drifts are the largest and it never comes round again), so a sine, which the eye learns in two turns, is wrong for
 * it. This is worked out from the clock and the person alone: nothing is kept between frames, and the same person does the same
 * at every visit.
 *
 * ```js
 * const lean = 0.02 * wander(seconds, 41, 3); // turns about every three seconds
 * ```
 *
 * @level matter
 * @need somebody who stands at rest and yet is never quite still
 * @module
 */

import { sineHash } from '../../math/numbers/random.js';

/**
 * A number in [0, 1) for the n-th of something a person does, the same each time it is asked.
 * @param {number} n - Which one: a whole number.
 * @param {number} seed - The person's own number, and what is drawn.
 * @returns {number}
 */
export function drawOf(n, seed) {
  return sineHash(n, seed);
}

// One smooth curve through a draw for every whole u: a cubic B-spline, which neither stops nor turns sharply at any of them.
function curve(u, seed) {
  const n = Math.floor(u),
    f = u - n,
    g = 1 - f,
    f2 = f * f,
    f3 = f2 * f;
  return (
    (g * g * g * drawOf(n - 1, seed) +
      (3 * f3 - 6 * f2 + 4) * drawOf(n, seed) +
      (-3 * f3 + 3 * f2 + 3 * f + 1) * drawOf(n + 1, seed) +
      f3 * drawOf(n + 2, seed)) /
      3 -
    1
  );
}

const QUICKER = 2.7, // a smaller, quicker wander rides on the slow one
  SMALLER = 0.3;

/**
 * A slow wander between -1 and 1, seldom near either, and 0 taken over long.
 * @param {number} t - Clock seconds.
 * @param {number} seed - The person's own number, and another for each thing of theirs that wanders.
 * @param {number} every - Seconds from one turn to the next, roughly.
 * @returns {number}
 */
export function wander(t, seed, every) {
  const u = t / every + seed * 31.7;
  return (curve(u, seed) + SMALLER * curve(u * QUICKER, seed + 0.41)) / (1 + SMALLER);
}
