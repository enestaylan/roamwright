/**
 * Street fronts cut into bays: a plan says where each unbroken front begins and ends, and this shares it out among houses as near to a wished
 * breadth as fills it. What each bay is, a house, a store or a yard, is the plan's own.
 *
 * ```js
 * import { frontageBays } from 'roamwright/math/plane/frontage.js';
 *
 * frontageBays([-40, -15, -11, 9], 8.5); // three houses, a lane of four metres, two houses
 * ```
 *
 * @level matter
 * @need the houses of a street from where its fronts begin and end
 * @module
 */

/**
 * Cuts them.
 *
 * @param {number[]} ends Where each front begins and ends, in turn, metres along the street.
 * @param {number} about How wide a bay is to be, about.
 * @returns {{ at: number, wide: number, from: number, to: number, isFirst: boolean, isLast: boolean }[]} The bays: the middle and breadth of each,
 *   where its front begins and ends, and whether it is the first or the last of that.
 */
export function frontageBays(ends, about) {
  const bays = [];
  for (let i = 0; i + 1 < ends.length; i += 2) {
    const [from, to] = [ends[i], ends[i + 1]],
      count = Math.max(1, Math.round((to - from) / about)),
      wide = (to - from) / count;
    for (let j = 0; j < count; j++) bays.push({ at: from + wide * (j + 0.5), wide, from, to, isFirst: j === 0, isLast: j === count - 1 });
  }
  return bays;
}
