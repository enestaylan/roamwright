/**
 * The line of a flat arch: a piece of a circle through both springings and the crown. What spans it (its stones), stands over it (the wall) and
 * closes it (its leaves) all read the one line. Worker-safe.
 *
 * ```js
 * import { archLine } from 'roamwright/geometry/towns/arch-line.js';
 *
 * const { over } = archLine(12, 2); // a way 12 m wide whose crown is 2 m over its springings
 * console.log(over(0), over(6)); // 2, 0
 * ```
 *
 * @level matter
 * @module
 */

/**
 * @param {number} wide Clear between its springings, metres.
 * @param {number} rise How high its crown is over them, metres, half its breadth at most.
 * @returns {{ round: number, half: number, over: (aside: number, out?: number) => number }} The circle's radius, half the angle the arch takes of
 *   it, and how high the arch is over its springings `aside` from its middle; `out`, of the back of stones so thick.
 */
export function archLine(wide, rise) {
  const round = (wide * wide) / 4 / (2 * rise) + rise / 2,
    middle = rise - round;
  return {
    round,
    half: Math.asin(Math.min(1, wide / 2 / round)),
    over: (aside, out = 0) => middle + Math.sqrt(Math.max(0, (round + out) ** 2 - aside * aside)),
  };
}
