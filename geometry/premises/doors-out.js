/**
 * The doors of a building that lead out onto the land, where they stand in the world, and the ground before them. Worker-safe.
 *
 * ```js
 * import { doorsOut, placeBefore } from 'roamwright/geometry/premises/doors-out.js';
 *
 * // a level place before each door of a plan, among the `grades` of `layGround`
 * const plan = {
 *   ...{ name: 'store', at: [40, 10], y: 2, outline: [[0, 0], [0, 8], [12, 8], [12, 0]] },
 *   storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const grades = doorsOut(plan).map(door => placeBefore(door));
 * ```
 *
 * @level part
 * @need the land made to come up to every door of a house, and paths that begin at its steps
 * @module
 */
import { wayGround } from '../../math/plane/polygon-cut.js';
import { readBuilding } from './building-plan.js';

/**
 * @param {object} plan As `readBuilding` takes it.
 * @param {{ least?: number, spare?: number }} [o] How broad the way to a door is: `least` 2.4 m, and `spare` 0.8 m more than the door.
 * @returns {{ x: number, z: number, y: number, nx: number, nz: number, width: number }[]} Those that open: their middles, halfway through the wall, and sills in the world, the way out of them, and how broad a way to them is.
 */
export function doorsOut(plan, { least = 2.4, spare = 0.8 } = {}) {
  const { doors, at, y, turn } = readBuilding(plan),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return doors
    .filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)
    .map(({ x, z, nx, nz, y: over, wide = 1.8 }) => ({
      ...{ x: at[0] + x * cos + z * sin, z: at[1] - x * sin + z * cos, nx: nx * cos + nz * sin, nz: nz * cos - nx * sin },
      ...{ y: y + over, width: Math.max(least, wide + spare) },
    }));
}

/**
 * A level place before a door, for the land to come up to it.
 *
 * @param {{ x: number, z: number, y: number, nx: number, nz: number }} door One of `doorsOut`.
 * @param {{ half?: number, deep?: number, blend?: number }} [o] Metres to each side of its middle (1.8), out from the wall (2.6), and over which it passes into the land (5).
 * @returns {{ points: number[][], y: number, blend: number }} A grade for `layGround`.
 */
export const placeBefore = ({ x, z, nx, nz, y }, { half = 1.8, deep = 2.6, blend = 5 } = {}) => ({
  points: [[-half, 0], [half, 0], [half, deep], [-half, deep]].map(([along, out]) => [x + nx * out - nz * along, z + nz * out + nx * along]), // prettier-ignore
  ...{ y, blend },
});

/**
 * What a house lays round itself, as `footOfDoor` takes it for one door: a flight is left at the end that is away from the door.
 *
 * @param {{ areas: object[], flights: object[] }} round What `groundAround` gives.
 * @param {{ x: number, z: number }} door
 * @returns {{ points: number[][], y?: number, width?: number }[]}
 */
export const laidBefore = ({ areas, flights }, { x, z }) => [
  ...areas.map(({ points, y }) => ({ points, y })),
  ...flights.map(({ from, to, y0, y1, width }) => ({
    ...{ points: wayGround([from, to], width).sides.flat(), width },
    y: Math.hypot(from[0] - x, from[1] - z) > Math.hypot(to[0] - x, to[1] - z) ? y0 : y1,
  })),
];
