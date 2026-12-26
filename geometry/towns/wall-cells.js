/**
 * Puts field walls into the world square by square, their stones near the eye and a plain ridge far off.
 *
 * ```js
 * const { cells, wall } = createWallCells({ ground: groundAt, random: mulberry32(5) });
 * wall([10, 10], [40, 10], 1.1); // from one place to another, a metre and a bit high
 * ```
 *
 * @level place
 * @need drystone walls laid over the fields, near and far
 * @module
 */

import { GB } from '../builder/builder.js';
import { drystoneFarShape, planDrystoneWall } from './drystone-wall.js';
import { TRS } from '../builder/primitives.js';

/**
 * Lengths of drystone wall gathered into square cells of the land, each cell holding the stones of its walls (a matrix and a
 * linear colour to a stone), the forms they are drawn as from afar (`drystoneFarShape`, lit as their stones are), and a second builder for anything flat laid with them (a
 * drain's strips): what `meshFarmCells` puts in the world. A farm's survey lays its boundaries through it
 * (`planFieldBoundaries`), and a land without one can lay its own walls the same way.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, metres.
 * @param {Function} options.random - A repeatable stream, drawn from by each wall in turn.
 * @param {number} [options.cell=140] - Metres to a cell's side.
 * @param {number[]} [options.palette] - The stones' colours, sRGB (`FIELD_STONE` when not given).
 * @param {Partial<typeof import('./drystone-wall.js').DRYSTONE_WALL>} [options.shape] - Changes to the wall's shape.
 * @param {(foot: { x: number, z: number, halfLength: number, halfDepth: number, yaw: number }) => void} [options.collide] - Told
 *   each wall's foot, for the caller's walker.
 * @returns {{ cells: Map<string, { stones: number[], tints: number[], far: GB, ditches: GB }>, batch: (x: number, z: number) => { stones: number[], tints: number[], far: GB, ditches: GB }, wall: (a: number[], b: number[], height: number) => object }}
 *   `cells` by key; `batch(x, z)` the cell a place lies in, made on first use; `wall(a, b, height)` lays a wall from `a` to `b`
 *   (`[x, z]`) into the cell its middle lies in and returns its foot.
 */
export function createWallCells({ ground, random, cell = 140, palette, shape, collide = () => {} }) {
  const cells = new Map();
  const batch = (x, z) => {
    const key = Math.floor(x / cell) + ':' + Math.floor(z / cell);
    if (!cells.has(key)) cells.set(key, { stones: [], tints: [], far: new GB(), ditches: new GB() });
    return cells.get(key);
  };
  const options = { ground, ...(palette ? { palette } : {}), ...(shape ? { shape } : {}) };
  function wall(a, b, height) {
    const planned = planDrystoneWall(a, b, height, random, options),
      far = planned.far,
      into = batch(far.x, far.z);
    into.far.add(drystoneFarShape(), far.colour, TRS(far.x, far.y, far.z, far.length, far.height, far.depth, far.yaw, 0, far.pitch));
    into.stones.push(...planned.stones);
    into.tints.push(...planned.tints);
    collide(planned.foot);
    return planned.foot;
  }
  return { cells, batch, wall };
}
