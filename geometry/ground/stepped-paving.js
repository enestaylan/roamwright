/**
 * The height of a broad paving with steps in it: it meets what lies round it, both ends of every flight and the sill of every door, and runs smoothly from one to the
 * other, without the bumps of the land under it. Worker-safe.
 *
 * ```js
 * import { steppedPaving } from 'roamwright/geometry/ground/stepped-paving.js';
 *
 * // a yard that falls by one flight; `grade` goes among the `grades` of `layGround`, before the landings of its steps
 * const grade = steppedPaving({
 *   points: [[0, 0], [0, 30], [20, 30], [20, 0]],
 *   heightAt: (x, z) => z * -0.05,
 *   flights: [{ from: [10, 14], to: [10, 16], width: 6, y0: -0.4, y1: -1.2 }],
 * });
 * ```
 *
 * @level part
 * @need a square, a court or a walk on a slope, paved from steps to steps in level terraces
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { groundThrough } from './fitted-ways.js';

const ACROSS = [-0.4, 0, 0.4]; // where over its breadth the end of a flight is met

/**
 * @param {object} o
 * @param {number[][]} o.points The outline of the paving, `[x, z]` metres.
 * @param {(x: number, z: number) => number} o.heightAt The land round it, its roads and levels worked in (`workedHeights`).
 * @param {{ from: number[], to: number[], width: number, y0: number, y1: number }[]} [o.flights=[]] All there are; those with an end in the paving are met.
 * @param {{ x: number, z: number, y: number }[]} [o.doors=[]] All there are; those in the paving are met.
 * @param {number[][]} [o.edges=[]] Points `[x, z, y]` at its rim, or in it, whose height is known better than the land's: the brink of a court dug down beside it, a wall's top. The land is not asked
 *   within `every` metres of one.
 * @param {number} [o.every=5] Metres from one place to the next at which its rim is met.
 * @param {number} [o.sparse=18] Metres between the places within it where it keeps the land's own height; none lies nearer to a flight than that.
 * @param {number[]} [o.first] `[x, z]`, the corner their rows begin at; half a step within the outline if not said.
 * @param {number} [o.soft=3] As `groundThrough` takes it. @param {number} [o.blend=3] Metres over which it passes into the land outside.
 * @remarks Where a court has a known level from wall to stair, include its outline as a separate grade with
 *   `firm: true`, extending to the next grid point under the steps. Otherwise the higher landings also pull on the court.
 * @returns {{ points: number[][], y: (x: number, z: number) => number, blend: number }} A grade for `layGround` and `workedHeights`.
 */
export function steppedPaving({
  points,
  heightAt,
  flights = [],
  doors = [],
  edges = [],
  every = 5,
  sparse = 18,
  first,
  soft = 3,
  blend = 3,
}) {
  const isIn = ([x, z]) => insidePolygon(points, x, z),
    steps = flights.filter(({ from, to }) => isIn(from) || isIn(to)),
    rim = points.flatMap(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length],
        parts = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));
      return Array.from({ length: parts }, (_, k) => [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]);
    }),
    [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
    [x0, z0] = first ?? [Math.min(...xs) + sparse / 2, Math.min(...zs) + sparse / 2],
    open = [];
  for (let x = x0; x < Math.max(...xs); x += sparse)
    for (let z = z0; z < Math.max(...zs); z += sparse)
      if (isIn([x, z]) && steps.every(({ from }) => Math.hypot(from[0] - x, from[1] - z) > sparse)) open.push([x, z]);
  const known = [
    ...[...rim, ...open]
      .filter(([x, z]) => edges.every(([ex, ez]) => Math.hypot(ex - x, ez - z) > every))
      .map(([x, z]) => [x, z, heightAt(x, z)]),
    ...edges,
    ...steps.flatMap(({ from, to, width, y0, y1 }) => {
      const run = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        across = [(-(to[1] - from[1]) / run) * width, ((to[0] - from[0]) / run) * width];
      return ACROSS.flatMap(side => [
        [from[0] + across[0] * side, from[1] + across[1] * side, y0],
        [to[0] + across[0] * side, to[1] + across[1] * side, y1],
      ]);
    }),
    ...doors.filter(({ x, z }) => isIn([x, z])).map(({ x, z, y }) => [x, z, y]),
  ];
  return { points, y: groundThrough(known, { soft }), blend };
}
