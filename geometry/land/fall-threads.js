/**
 * The threads of falling water, moved apart so that they part and join and never cross.
 *
 * @level matter
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * Rough rock leaves threads that run side by side at heights far apart, and the sheet between them would stand out as splinters:
 * it is drawn even across, no lower than half its thickness over the rock, and where it still bends hard the water is torn there.
 * Nor does it lie on a bank that rises beside it, or on rock that stands out from a wall. Both are measured square to the water,
 * since down a cliff a metre of height is next to nothing; and past where it ends there is none, or splinters of it would hang by
 * themselves.
 *
 * @param {Float32Array} position The corners' places, which are changed.
 * @param {Float32Array} fall How the water of each corner falls, where it is torn or gone.
 * @param {number} first The corner the sheet begins at.
 * @param {object} sheet
 * @param {number} sheet.rowCount Rows down the fall. @param {number} sheet.across Corners to a row.
 * @param {(x: number, z: number) => number} sheet.ground Height of the ground, metres.
 * @param {typeof import('./waterfall.js').WATERFALL_SHAPE} sheet.form The shape of the fall.
 * @param {ArrayLike<number>} sheet.rises How far the rock stands over the middle of its bed at each corner, metres.
 * @param {ArrayLike<number>} sheet.steep How far each row is on a wall, 0 to 1.
 */
export function settleThreads(position, fall, first, { rowCount, across, ground, form, rises, steep }) {
  const corner = (i, j) => (first + clamp(i, 0, rowCount - 1) * across + clamp(j, 0, across - 1)) * 3,
    height = (i, j) => position[corner(i, j) + 1],
    apart = (a, b) => Math.hypot(position[a] - position[b], position[a + 2] - position[b + 2]),
    level = new Float64Array(across);
  for (let i = 0; i < rowCount; i++) {
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < across; j++) level[j] = (height(i, j - 1) + 2 * height(i, j) + height(i, j + 1)) / 4;
      for (let j = 1; j < across - 1; j++) position[corner(i, j) + 1] = level[j];
    }
    for (let j = 1; j < across - 1; j++) {
      const at = corner(i, j);
      position[at + 1] = Math.max(position[at + 1], ground(position[at], position[at + 2]) + 0.5 * form.lift);
    }
  }
  // metres the rock stands over the sheet half way in to the last column: water beyond it would hang by itself
  const buried = (i, j, step) => {
    if (j === middle) return 0;
    const here = corner(i, j),
      inner = corner(i, j - step);
    return (
      ground((position[here] + position[inner]) / 2, (position[here + 2] + position[inner + 2]) / 2) -
      (position[here + 1] + position[inner + 1]) / 2
    );
  };
  const middle = across >> 1,
    ends = new Float32Array(rowCount * across).fill(1); // how much of the sheet is left at each, of what lay there
  for (let i = 0; i < rowCount; i++) {
    const above = corner(i - 1, middle),
      below = corner(i + 1, middle),
      slant = Math.hypot(1, Math.abs(position[above + 1] - position[below + 1]) / Math.max(0.05, apart(above, below))),
      column = apart(corner(i, 0), corner(i, across - 1)) / (across - 1);
    for (const step of [-1, 1])
      for (let j = middle, left = 1; j >= 0 && j < across; j += step) {
        const bends = Math.abs(height(i, j - 1) - 2 * height(i, j) + height(i, j + 1)) / slant,
          rise = rises[i * across + j],
          lies = lerp(
            1 - sstep(form.climbs[0], form.climbs[1], rise),
            1 - sstep(form.standsOut[0], form.standsOut[1], rise / slant),
            steep[i],
          );
        left = Math.min(
          left,
          lies * (1 - sstep(form.tears[0], form.tears[1], bends / column)) * (1 - sstep(0.05, 0.6, buried(i, j, step) / slant)),
        );
        ends[i * across + j] = left;
      }
  }
  // its ends come and go over a few rows, not from one to the next
  for (let i = 0; i < rowCount; i++)
    for (let j = 0; j < across; j++) {
      const at = k => ends[clamp(i + k, 0, rowCount - 1) * across + j];
      fall[(corner(i, j) / 3) * 4 + 3] *= Math.min(at(0), (at(-2) + at(-1) + at(0) + at(1) + at(2)) / 5);
    }
}
