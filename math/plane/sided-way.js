/**
 * A street's middle line with the ground's height along it, asked for any point beside it: a lane's, a gutter's, a landing place to its right.
 *
 * ```js
 * import { sidedWay } from 'roamwright/math/plane/sided-way.js';
 *
 * const street = sidedWay([[0, 0], [60, 0], [80, 30]], [2, 3.5, 3]);
 * street.at(20, 2.5); // [20, -2.5, 2.5]: 20 m along it, 2.5 m to its right, and the ground there
 * ```
 *
 * @level part
 * @need a point so far along a street and so far to its side, with the height of the ground there
 * @module
 */

/**
 * @param {number[][]} points `[u, v]`, metres, two or more.
 * @param {number[]} heights The ground's height at each.
 * @returns {{ at: (distance: number, side?: number) => number[] }} `[u, v, height]` so many metres along it and `side` metres to the right of its way, u to the
 *   right of v as x is of y; past either end it runs on as its last leg does, at that end's height.
 */
export function sidedWay(points, heights) {
  const legs = points.slice(1).map(([bu, bv], i) => {
    const [au, av] = points[i],
      long = Math.hypot(bu - au, bv - av);
    return { au, av, across: bu - au, up: bv - av, long, low: heights[i], rise: heights[i + 1] - heights[i] };
  });
  return {
    at(distance, side = 0) {
      let i = 0,
        left = distance;
      while (i < legs.length - 1 && left > legs[i].long) left -= legs[i++].long;
      const { au, av, across, up, long, low, rise } = legs[i],
        share = Math.min(1, Math.max(0, left / long));
      return [au + across * share + (up / long) * side, av + up * share - (across / long) * side, low + rise * share];
    },
  };
}
