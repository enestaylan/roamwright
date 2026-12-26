import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { mazeWalls } from '../math/plane/maze.js';

const SIZE = { cols: 9, rows: 7, cell: 2, x0: -9, z0: 4 };

// How many cells a walker reaches from the first, stepping where no wall stands between two.
function reached(walls, { cols, rows, cell, x0, z0 }, keeps = () => true) {
  const stands = new Set(walls.map(wall => wall.join())),
    middle = (i, j) => [x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell],
    seen = new Set(['0,0']),
    queue = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.pop(),
      x = x0 + i * cell,
      z = z0 + j * cell;
    for (const [a, b, wall] of [
      [i + 1, j, [x + cell, z, x + cell, z + cell]],
      [i - 1, j, [x, z, x, z + cell]],
      [i, j + 1, [x, z + cell, x + cell, z + cell]],
      [i, j - 1, [x, z, x + cell, z]],
    ]) {
      if (a < 0 || b < 0 || a >= cols || b >= rows || !keeps(...middle(a, b)) || seen.has(`${a},${b}`) || stands.has(wall.join())) continue;
      seen.add(`${a},${b}`);
      queue.push([a, b]);
    }
  }
  return seen.size;
}

test('every cell of a maze is reached, and by one way alone', () => {
  const walls = mazeWalls({ ...SIZE, random: mulberry32(3) }),
    { cols, rows } = SIZE;
  assert.equal(reached(walls, SIZE), cols * rows);
  // a grid's inner walls less one for each cell joined to the next, and its rim
  const inner = (cols - 1) * rows + cols * (rows - 1) - (cols * rows - 1);
  assert.equal(walls.length, inner + 2 * (cols + rows));
});

test('a court at its heart is walled round, and no cell opens on it', () => {
  const keeps = (x, z) => Math.abs(x) > 3 || Math.abs(z - 11) > 3,
    walls = mazeWalls({ ...SIZE, keeps, random: mulberry32(5) });
  let cells = 0;
  for (let j = 0; j < SIZE.rows; j++) for (let i = 0; i < SIZE.cols; i++) cells += keeps(-9 + (i + 0.5) * 2, 4 + (j + 0.5) * 2);
  assert.ok(cells < SIZE.cols * SIZE.rows);
  assert.equal(reached(walls, SIZE, keeps), cells);
});

test('time breaches it and opens its mouths', () => {
  const whole = mazeWalls({ ...SIZE, random: mulberry32(3) }).length,
    ruin = mazeWalls({ ...SIZE, breach: 0.3, mouth: 1, random: mulberry32(3) }),
    rim = ruin.filter(([, za, , zb]) => za === zb && (za === 4 || za === 18));
  assert.ok(ruin.length < whole * 0.85);
  assert.equal(rim.length, 0);
});
