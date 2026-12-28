/**
 * The drystone walls of a country's fields and yards, laid length by length over its ground: near the eye stone by stone, from afar a plain ridge, in
 * square cells that are each drawn as one. What `createWallCells` (geometry/towns/wall-cells.js) gathers and `meshFarmCells` (farm-cells.js) draws, for
 * a world that lays its own walls.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { createFieldWalls } from 'roamwright/rendering/towns/field-walls.js';
 *
 * const { wall, finish } = createFieldWalls({ parent: scene, ground: () => 0, random: mulberry32(4), stone: material, far: material, drain: material });
 * wall([0, 0], [4.5, 0], 1.1); // from place to place, 1.1 m high
 * for (const { group, far, range } of finish()) console.log(group.count, far, range); // for the world's level of detail
 * ```
 *
 * @level place
 * @need walls of loose stone round fields, paddocks and farmyards
 * @module
 */
import { drystoneStone } from '../../geometry/towns/drystone-wall.js';
import { createWallCells } from '../../geometry/towns/wall-cells.js';
import { meshFarmCells } from './farm-cells.js';

/**
 * Begins them.
 *
 * @param {object} options
 * @param {import('three').Object3D} options.parent What they are added to.
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {() => number} options.random Repeatable numbers for the stones.
 * @param {import('three').Material} options.stone Draws the stones, each with a colour of its own.
 * @param {import('three').Material} options.far Draws a cell's walls from afar.
 * @param {import('three').Material} options.drain Draws what lies flat beside them.
 * @param {(foot: { x: number, z: number, halfLength: number, halfDepth: number, yaw: number }) => void} [options.collide] Told each length's foot.
 * @param {number} [options.near=84] Metres within which a cell is drawn stone by stone.
 * @returns {{ wall: (a: number[], b: number[], height: number) => object, finish: () => object[] }} `wall` lays one length from place to place;
 *   `finish` draws them all and gives back their cells for the world's level of detail: `{ group, far, x, y, z, range, box }`, the stones, the ridge
 *   that stands for them beyond `range` metres of the cell's middle, and the `box` they lie in.
 */
export function createFieldWalls({ parent, ground, random, stone, far, drain, collide, near = 84 }) {
  const { cells, wall } = createWallCells({ ground, random, collide });
  function finish() {
    const cover = [];
    meshFarmCells({
      ...{ cells, parent, cover, near, stone: drystoneStone() },
      ...{ stoneMaterial: stone, farMaterial: far, ditchMaterial: drain },
    });
    return cover.map(({ mesh, lo, cx, cy, cz, r, near: within, box }) => ({
      group: mesh,
      far: lo,
      x: cx,
      y: cy,
      z: cz,
      range: within + r,
      box,
    }));
  }
  return { wall, finish };
}
