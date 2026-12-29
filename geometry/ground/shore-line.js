/**
 * The line that runs beside a shore, so many metres in from the water's edge or out on it: a harbour's wall, the outline of the quarter
 * behind it, boats beside one another with their bows to the land. It asks only how far a point is from the water, so the shore may come
 * from a map, an outline (`outlineDistance`) or a rule. Worker-safe.
 *
 * ```js
 * import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';
 *
 * const shoreAt = (x, z) => z - 40 * Math.sin(x / 200); // land to the south
 * const wall = shoreLine({ shoreAt, span: [-300, 300], away: 20, out: () => -200 });
 * ```
 *
 * @level matter
 * @need a wall, a road or a row of boats that follows a shore
 * @module
 */

/**
 * Looks for the shore from out on the water, once at every so many metres to the east.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.shoreAt Metres from the water's edge, less than 0 out on it.
 * @param {[number, number]} options.span From where to where it runs, metres to the east.
 * @param {number} [options.away=0] Metres it keeps from the edge, less than 0 out on the water.
 * @param {(x: number) => number} options.out Where the search begins at an `x`, metres to the south: a place on the water, farther out than the line.
 * @param {boolean} [options.isNorth=false] The land lies to the north of the water, not to the south.
 * @param {number} [options.every=40] Metres to the east from one point to the next.
 * @param {number} [options.step=3] How finely it looks, metres.
 * @param {number} [options.most=1200] How far it looks before it gives up and stays where it is, metres.
 * @returns {number[][]} `[x, z]`, from the west to the east.
 */
export function shoreLine({ shoreAt, span: [west, east], away = 0, out, isNorth = false, every = 40, step = 3, most = 1200 }) {
  const line = [],
    way = isNorth ? -step : step;
  for (let x = west; x <= east; x += every) {
    let z = out(x);
    for (let gone = 0; gone < most && shoreAt(x, z) < away; gone += step) z += way;
    line.push([x, z]);
  }
  return line;
}
