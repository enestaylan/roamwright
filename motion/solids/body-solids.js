/**
 * What of a great shape stops a walker: a dragon asleep, a fallen tree, a wreck. It is read from the shape's own corners, a row of boxes
 * at a time, so that one can walk between a leg and a wing and under a raised neck.
 *
 * ```js
 * import { BoxGeometry } from 'three';
 * import { bodySolids } from 'roamwright/motion/solids/body-solids.js';
 *
 * const log = new BoxGeometry(1.2, 1, 9, 2, 2, 18).translate(3, 0.5, 0);
 * for (const { x, z, hx, hz } of bodySolids(log.attributes.position.array)) console.log(x, z, hx, hz);
 * ```
 *
 * @level part
 * @need a lying dragon, a wreck or a fallen tree that nobody walks through
 * @module
 */

/**
 * The boxes a body fills between a walker's ankles and head.
 *
 * @param {ArrayLike<number>} points Its corners, `x, y, z` after one another, metres; the ground is at 0 and the body lies along z.
 * @param {object} [options]
 * @param {number} [options.row=0.8] How long each box is, along z.
 * @param {number} [options.gap=1.2] An opening as wide as this between two parts of a row is walked through.
 * @param {number} [options.low=0.2] What lies lower is stepped over.
 * @param {number} [options.high=2.1] And what is higher is walked under.
 * @returns {{ x: number, z: number, hx: number, hz: number }[]} The middle of each, and half its breadth and depth.
 */
export function bodySolids(points, { row = 0.8, gap = 1.2, low = 0.2, high = 2.1 } = {}) {
  const rows = new Map(),
    solids = [];
  for (let i = 0; i < points.length; i += 3) {
    if (points[i + 1] < low || points[i + 1] > high) continue;
    const at = Math.floor(points[i + 2] / row);
    if (!rows.has(at)) rows.set(at, []);
    rows.get(at).push(points[i]);
  }
  for (const [at, across] of rows) {
    across.sort((one, other) => one - other);
    let from = across[0];
    for (let i = 1; i <= across.length; i++) {
      if (i < across.length && across[i] - across[i - 1] < gap) continue;
      solids.push({ x: (from + across[i - 1]) / 2, z: (at + 0.5) * row, hx: (across[i - 1] - from) / 2, hz: row / 2 });
      from = across[i];
    }
  }
  return solids;
}
