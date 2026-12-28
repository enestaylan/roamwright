/**
 * Which of many outlines a place lies in: the houses of a town, the blocks and squares of a map. Asked of each outline in turn, a town of two hundred
 * houses takes a crowd's planning most of a second; here only those near by are asked.
 *
 * ```js
 * const over = createOutlineField([[[0, 0], [10, 0], [10, 10], [0, 10]]]);
 * over(5, 5); // 0: the first of them
 * over(20, 5); // -1: none
 * ```
 *
 * @level matter
 * @need whether a place lies in any of a town's houses, blocks or squares, asked thousands of times
 * @module
 */
import { insidePolygon } from './polygon.js';

/**
 * @param {ReadonlyArray<ReadonlyArray<ArrayLike<number>>>} outlines Each a row of corners `[x, z]`, metres, whichever way round.
 * @param {object} [options]
 * @param {number} [options.cell=16] Metres a side of the squares by which they are found: about the size of the usual outline.
 * @returns {(x: number, z: number) => number} The number of the first outline that the place lies in, -1 for none.
 */
export function createOutlineField(outlines, { cell = 16 } = {}) {
  const squares = new Map(),
    nameOf = (i, j) => i * 65536 + j;
  outlines.forEach((outline, number) => {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of outline) [x0, x1, z0, z1] = [Math.min(x0, x), Math.max(x1, x), Math.min(z0, z), Math.max(z1, z)];
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++)
      for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
        const name = nameOf(i, j);
        if (squares.has(name)) squares.get(name).push(number);
        else squares.set(name, [number]);
      }
  });
  return (x, z) => {
    const near = squares.get(nameOf(Math.floor(x / cell), Math.floor(z / cell)));
    if (near) for (const number of near) if (insidePolygon(outlines[number], x, z)) return number;
    return -1;
  };
}
