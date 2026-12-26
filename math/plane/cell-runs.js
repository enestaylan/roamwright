/**
 * The ground between two outlines of one place, as rows of unit cells: what a town gained when its wall was moved, a field a river took. Each run is a
 * strip one cell deep, so that a plan laid on a grid can keep those cells for something, or free of it.
 *
 * ```js
 * import { cellRuns } from 'roamwright/math/plane/cell-runs.js';
 *
 * const now = [[0, 0], [12, 0], [12, 8], [0, 8]];
 * const before = [[0, 0], [9, 0], [9, 8], [0, 8]];
 * const gained = cellRuns({ within: now, without: before, area: [0, 0, 12, 8] });
 * // [{ x: 10.5, y: 0.5, wide: 3 }, ...], eight of them
 * ```
 *
 * @level part
 * @need the strips of a grid that lie in one outline and not in another
 * @module
 */

import { insidePolygon } from './polygon.js';

/**
 * The cells of one outline that are not in the other, in runs along the rows.
 *
 * @param {object} told
 * @param {number[][]} told.within The outline whose cells are told, by their middles.
 * @param {number[][]} [told.without] Those that lie in this one too are left out.
 * @param {number[]} told.area `[x0, y0, x1, y1]`: only cells in this rectangle are looked at.
 * @returns {{ x: number, y: number, wide: number }[]} The runs, row by row: a run's middle and how many cells it is wide.
 */
export function cellRuns({ within, without = [], area: [x0, y0, x1, y1] }) {
  const runs = [];
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    let start = null;
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const isTaken = x < Math.ceil(x1) && insidePolygon(within, x + 0.5, y + 0.5) && !insidePolygon(without, x + 0.5, y + 0.5);
      if (isTaken) start ??= x;
      else if (start !== null) {
        runs.push({ x: (start + x) / 2, y: y + 0.5, wide: x - start });
        start = null;
      }
    }
  }
  return runs;
}
