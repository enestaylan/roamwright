/**
 * Values read between marks: a height along a road, a width along a hull, anything that is known at a few places on a line and wanted at every place
 * between them. For a whole grid of them there is `geometry/land/grid-sample.js`.
 *
 * ```js
 * import { betweenMarks } from 'roamwright/math/numbers/between.js';
 *
 * const road = betweenMarks([[0, 0], [40, 2.5], [90, 2.5], [120, 9]]); // metres along it, and the height there
 * road(65); // 2.5
 * road(200); // 9, as at the last mark
 * ```
 *
 * @level matter
 * @need a height, a width or a colour that is set at a few places and read at any between
 * @module
 */
import { clamp, lerp } from './scalar.js';

/**
 * Makes the reader of a list of marks. Before the first mark and after the last the value stays what it is there.
 *
 * @param {number[][]} marks `[where, value]` each, or `[where, value, value...]` for several at once, in the order of `where`, rising or falling.
 * @param {object} [options]
 * @param {boolean} [options.eases=false] The value leaves a mark and comes to the next one gently, in place of a straight line between them.
 * @returns {(where: number) => number | number[]} The value there; a list where the marks have several.
 */
export function betweenMarks(marks, { eases = false } = {}) {
  const falls = marks.length > 1 && marks.at(-1)[0] < marks[0][0],
    single = marks[0].length === 2;
  return where => {
    const next = marks.findIndex(([at]) => (falls ? at <= where : at >= where)),
      last = clamp(next < 0 ? marks.length - 1 : next, Math.min(1, marks.length - 1), marks.length - 1),
      [from, to] = [marks[Math.max(0, last - 1)], marks[last]],
      part = to[0] === from[0] ? 0 : clamp((where - from[0]) / (to[0] - from[0]), 0, 1),
      share = eases ? part * part * (3 - 2 * part) : part;
    return single ? lerp(from[1], to[1], share) : from.slice(1).map((value, i) => lerp(value, to[i + 1], share));
  };
}
