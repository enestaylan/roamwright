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
 * isFree(-40, 60); // true
 * ```
 *
 * @level part
 * @need to know whether a place is clear of streets and houses
 * @module
 */
import { cellKey } from '../../math/plane/cell-key.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const SQUARE = 24; // metres a side of the squares streets and houses are looked up by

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
 * @returns {(x: number, z: number) => boolean} Whether a place is clear.
 */
export function clearGround({ roads = [], houses = [], verge = 4, apart = 6 }) {
  const boxOf = (points, out) => {
      const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
      return [Math.min(...xs) - out, Math.max(...xs) + out, Math.min(...zs) - out, Math.max(...zs) + out];
    },
    stretches = roads.flatMap(({ width, line }) =>
      line.slice(1).map((to, i) => ({ from: line[i], to, wide: width / 2 + verge, box: boxOf([line[i], to], width / 2 + verge) })),
    ),
    outlines = houses.map(({ footprint }) => ({ footprint, box: boxOf(footprint, apart) })),
    squares = new Map(), // what reaches into each, found as it is first asked for
    reaching = (rows, x, z) => rows.filter(({ box: [x0, x1, z0, z1] }) => x1 >= x && x0 <= x + SQUARE && z1 >= z && z0 <= z + SQUARE);
  function near(x, z) {
    const [column, row] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)],
      key = cellKey(column, row);
    let square = squares.get(key);
    if (!square) {
      square = [stretches, outlines].map(rows => reaching(rows, column * SQUARE, row * SQUARE));
      squares.set(key, square);
    }
    return square;
  }
  return (x, z) => {
    const [ways, walls] = near(x, z);
    return (
      !ways.some(({ from, to, wide }) => awayFrom(x, z, from, to) < wide) &&
      !walls.some(
        ({ footprint, box: [x0, x1, z0, z1] }) =>
          x > x0 &&
          x < x1 &&
          z > z0 &&
          z < z1 &&
          (insidePolygon(footprint, x, z) ||
            footprint.some((from, i) => awayFrom(x, z, from, footprint[(i + 1) % footprint.length]) < apart)),
      )
    );
  };
}
