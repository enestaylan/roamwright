/**
 * Where there is still room between a town's streets and houses, for whatever is planned round them: a skyline, trees, stalls. Worker-safe.
 *
 * ```js
 * import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
 *
 * const isFree = clearGround({
 *   roads: [{ width: 20, line: [[-50, 0], [50, 0]] }],
 *   houses: [{ footprint: [[0, 40], [20, 40], [20, 20], [0, 20]] }],
 * });
 * isFree(0, 8); // false: on the road
 * isFree(-2, 30, 1); // a narrow object needs only a metre beside the house
 * isFree(-40, 60); // true
 * ```
 *
 * @level part
 * @need to know whether a place is clear of streets and houses
 * @module
 */
import { cellKey } from '../../math/plane/cell-key.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const FILED = 50; // metres, the side of a square

// Metres from a place to the stretch between two others.
function awayFrom(x, z, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az],
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
}

/**
 * @param {object} o
 * @param {{ width: number, line: number[][] }[]} [o.roads=[]] The streets: how broad, and the points of their middle line, `[x, z]` metres.
 * @param {{ footprint: number[][] }[]} [o.houses=[]] The houses by their outlines.
 * @param {number} [o.verge=4] How far from a roadway's edge the ground is clear again: its pavement.
 * @param {number} [o.apart=6] How far from a house's wall.
 * @returns {(x: number, z: number, clearance?:number) => boolean} Whether a place is clear. Pass a smaller house clearance for a narrow object, up to the indexed distance apart.
 */
export function clearGround({ roads = [], houses = [], verge = 4, apart = 6 }) {
  // both are filed by squares of the land, so that a place asks only what lies about its own, however large the town
  const squares = new Map(),
    none = { stretches: [], outlines: [] };
  function file(list, points, wide, item) {
    const [i0, i1, j0, j1] = [0, 1].flatMap(axis => {
      const at = points.map(point => point[axis]);
      return [Math.floor((Math.min(...at) - wide) / FILED), Math.floor((Math.max(...at) + wide) / FILED)];
    });
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const key = cellKey(i, j);
        if (!squares.has(key)) squares.set(key, { stretches: [], outlines: [] });
        squares.get(key)[list].push(item);
      }
  }
  for (const { width, line } of roads)
    line.slice(1).forEach((to, i) => file('stretches', [line[i], to], width / 2 + verge, { from: line[i], to, wide: width / 2 + verge }));
  for (const { footprint } of houses) file('outlines', footprint, apart, footprint);
  return (x, z, clearance = apart) => {
    if (clearance > apart) throw new RangeError('Clearance exceeds the indexed distance');
    const { stretches, outlines } = squares.get(cellKey(Math.floor(x / FILED), Math.floor(z / FILED))) ?? none;
    return (
      !stretches.some(({ from, to, wide }) => awayFrom(x, z, from, to) < wide) &&
      !outlines.some(
        footprint =>
          insidePolygon(footprint, x, z) ||
          footprint.some((from, i) => awayFrom(x, z, from, footprint[(i + 1) % footprint.length]) < clearance),
      )
    );
  };
}
