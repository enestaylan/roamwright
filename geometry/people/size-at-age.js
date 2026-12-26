/**
 * How large a part of a body is at an age beside a grown one's, from a few ages and what it measures at each.
 *
 * @level matter
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/**
 * Reads a size between the ages that are told.
 *
 * @param {number[][]} grows `[age, size]`, years and times a grown one's size, from birth on.
 * @param {number} years How old.
 * @returns {number} Times a grown one's size: 1 past the last age.
 */
export function sizeAtAge(grows, years) {
  const next = grows.findIndex(([age]) => age > years);
  if (next < 0) return 1;
  const [[from, small], [to, large]] = [grows[next - 1], grows[next]];
  return lerp(small, large, (years - from) / (to - from));
}
