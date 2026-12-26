/**
 * The plan of a maze: the walls left standing between the cells of a grid, every cell reached by one way and as many blind ends as the carving
 * leaves; or of its ruin, where time has breached some of them. What the walls are, hedges, courses of stone or ditches, is for whoever builds it.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { mazeWalls } from 'roamwright/math/plane/maze.js';
 *
 * const hedges = mazeWalls({ cols: 14, rows: 9, cell: 3, random: mulberry32(8) }); // [[x0, z0, x1, z1], ...]
 * const ruin = mazeWalls({ x0: -20, z0: 5, cols: 12, rows: 6, cell: 5, breach: 0.15, mouth: 0.3, random: mulberry32(8) });
 * ```
 *
 * @level matter
 * @need the plan of a maze, whole or in ruins, for hedges or walls
 * @module
 */
import { pickR } from '../numbers/random.js';

const betweenCells = (a, b) => `${Math.min(a, b)}:${Math.max(a, b)}`;

// Which neighbours are open to each other: a walk that goes on from the last cell with one beside it that nobody has been to.
function carve(cols, rows, inside, random) {
  const joined = new Set(),
    seen = new Set(),
    key = (i, j) => j * cols + i;
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!inside(col, row) || seen.has(key(col, row))) continue;
      const way = [[col, row]];
      seen.add(key(col, row));
      while (way.length) {
        const [i, j] = way.at(-1),
          next = [
            [i + 1, j],
            [i - 1, j],
            [i, j + 1],
            [i, j - 1],
          ].filter(([a, b]) => inside(a, b) && !seen.has(key(a, b)));
        if (!next.length) {
          way.pop();
          continue;
        }
        const [a, b] = pickR(random, next);
        joined.add(betweenCells(key(i, j), key(a, b)));
        seen.add(key(a, b));
        way.push([a, b]);
      }
    }
  return (i, j, a, b) => joined.has(betweenCells(key(i, j), key(a, b)));
}

/**
 * Plans the walls of a maze.
 *
 * @param {object} plan
 * @param {number} plan.cols How many cells it has along x, and `rows` along z.
 * @param {number} plan.rows
 * @param {number} [plan.cell=3] From one wall to the next, metres.
 * @param {number} [plan.x0=0] Its corner with the least x and z, metres; `z0` likewise.
 * @param {number} [plan.z0=0]
 * @param {(x: number, z: number) => boolean} [plan.keeps] Whether the cell whose middle is there belongs to it: a house or a court at its heart does
 *   not, and has a wall all round. All of them, if not said.
 * @param {number} [plan.breach=0] The share of its walls that are gone.
 * @param {number} [plan.mouth=0] The share of the cells along its first and its last row that open outward.
 * @param {() => number} plan.random Its numbers, from 0 to 1.
 * @returns {[number, number, number, number][]} Each wall that stands, one cell long: `[x0, z0, x1, z1]`.
 */
export function mazeWalls({ cols, rows, cell = 3, x0 = 0, z0 = 0, keeps = () => true, breach = 0, mouth = 0, random }) {
  const inside = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && keeps(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell),
    open = carve(cols, rows, inside, random),
    walls = [],
    stand = (...wall) => {
      if (random() >= breach) walls.push(wall);
    },
    outside = j => j < 0 || j >= rows;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!inside(i, j)) continue;
      const x = x0 + i * cell,
        z = z0 + j * cell;
      // to the east and the south of each cell; to the west and the north only where no other cell lies there
      if (!inside(i + 1, j) || !open(i, j, i + 1, j)) stand(x + cell, z, x + cell, z + cell);
      if (inside(i, j + 1) ? !open(i, j, i, j + 1) : !outside(j + 1) || random() >= mouth) stand(x, z + cell, x + cell, z + cell);
      if (!inside(i - 1, j)) stand(x, z, x, z + cell);
      if (!inside(i, j - 1) && (!outside(j - 1) || random() >= mouth)) stand(x, z, x + cell, z);
    }
  return walls;
}
