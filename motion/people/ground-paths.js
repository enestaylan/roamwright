/**
 * The way a point of the body takes from the ground to its feet: a smooth line through places at given moments.
 *
 * ```js
 * const height = follow({ at: new Float64Array([0, 0.4, 1]), of: new Float64Array([0.1, 0.3, 0.9]) }, 0.5, 0.1, 0.9);
 * ```
 *
 * @level matter
 * @need a smooth way through places at given moments, that never overshoots
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { HIGH, LOW } from './ground-ways.js';

const slopeAt = (before, after, hBefore, hAfter) => {
  if (before * after <= 0) return 0;
  const a = 2 * hAfter + hBefore,
    b = hAfter + 2 * hBefore;
  return (a + b) / (a / before + b / after);
};
/**
 * The value of a part of a way: smooth through its keys and never past them, so that what holds still between two of them does.
 * @param {{ at: Float64Array, of: Float64Array }} part - Of `GROUND_WAYS`' `parts`.
 * @param {number} u - The share of the way up, 0 to 1.
 * @param {number} low - Its value lying.
 * @param {number} high - Its value off the ground.
 * @returns {number}
 */
export function follow({ at, of }, u, low, high) {
  const last = at.length - 1;
  let i = 0;
  while (i < last - 1 && u >= at[i + 1]) i++;
  const value = k => (of[k] === LOW ? low : of[k] === HIGH ? high : of[k]),
    from = value(i),
    to = value(i + 1),
    h = at[i + 1] - at[i],
    s = clamp((u - at[i]) / h, 0, 1),
    slope = (to - from) / h,
    m0 = i > 0 ? slopeAt((from - value(i - 1)) / (at[i] - at[i - 1]), slope, at[i] - at[i - 1], h) : 0,
    m1 = i + 1 < last ? slopeAt(slope, (value(i + 2) - to) / (at[i + 2] - at[i + 1]), h, at[i + 2] - at[i + 1]) : 0,
    r = 1 - s;
  return from * r * r * (1 + 2 * s) + to * s * s * (3 - 2 * s) + h * s * r * (m0 * r - m1 * s);
}
