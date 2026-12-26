/**
 * How far any place is from a closed outline on the ground (a city's wall, a lake's shore), worked out once on a grid and then read.
 *
 * ```js
 * const wall = [
 *     [-200, -150],
 *     [220, -160],
 *     [240, 170],
 *     [-190, 180],
 *   ],
 *   fromWall = polyField(wall, 10, 60); // read sixty metres round it and more
 * fromWall(0, 0); // metres, less than nought inside
 * ```
 *
 * @level place
 * @need how far any place lies from a town's wall or a lake's shore
 * @module
 */

import { outlineDistance, outlineEdges } from './shore-grid.js';

/**
 * A closed outline's signed distance (metres, negative inside) baked on a grid over its box, `pad` metres wider than the outline:
 * plain numbers and an array, which can be handed to a worker of the pool.
 *
 * @param {number[][]} poly The outline's corners, [x, z] each, metres.
 * @param {number} cell The grid's step, metres.
 * @returns {object} The grid.
 */
function polyGrid(poly, cell, pad) {
  if (!poly.length || !Number.isFinite(cell) || cell <= 0 || !Number.isFinite(pad) || pad < 0)
    throw new RangeError('Provide an outline, positive cell size and nonnegative padding');
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const [x, z] of poly) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  x0 -= pad;
  z0 -= pad;
  x1 += pad;
  z1 += pad;
  const nx = Math.max(2, Math.ceil((x1 - x0) / cell) + 1),
    nz = Math.max(2, Math.ceil((z1 - z0) / cell) + 1),
    g = new Float32Array(nx * nz),
    edges = outlineEdges(poly);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = -outlineDistance(edges, x0 + i * cell, z0 + j * cell);
  return { x0, z0, x1, z1, nx, nz, cell, pad, g };
}
/**
 * The signed distance to an outline anywhere, read from a grid of {@link polyGrid}; beyond the grid's box, the distance to the box. Of
 * the grid it reads the box (`x0`, `z0`, `x1`, `z1`, metres), its columns and rows (`nx`, `nz`), its step (`cell`), how far it reaches
 * past the outline (`pad`) and the distances (`g`).
 *
 * @param {object} grid What {@link polyGrid} gave.
 * @returns {(x: number, z: number) => number} The distance, metres, less than 0 inside.
 */
function gridField({ x0, z0, x1, z1, nx, nz, cell, pad, g: values }) {
  return (x, z) => {
    const gridX = (x - x0) / cell,
      gridZ = (z - z0) / cell;
    if (gridX < 0 || gridZ < 0 || gridX > nx - 1 || gridZ > nz - 1)
      return pad + Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    const i = Math.min(nx - 2, gridX | 0),
      j = Math.min(nz - 2, gridZ | 0),
      u = gridX - i,
      v = gridZ - j,
      k = j * nx + i;
    return (values[k] * (1 - u) + values[k + 1] * u) * (1 - v) + (values[k + nx] * (1 - u) + values[k + nx + 1] * u) * v;
  };
}
/**
 * A closed outline as a signed distance, baked once on a grid over its box (polyGrid).
 *
 * @param {number[][]} poly The outline's corners, [x, z] each, metres.
 * @param {number} cell The grid's step, metres.
 * @param {number} pad How far beyond the outline the grid reaches, metres.
 */
const polyField = (poly, cell, pad) => gridField(polyGrid(poly, cell, pad));

export { gridField, polyField, polyGrid };
