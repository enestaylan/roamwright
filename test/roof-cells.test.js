import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoofCells } from '../geometry/towns/roof-cells.js';

const WHITE = [1, 1, 1],
  BROWN = [0.3, 0.2, 0.1];
const town = () => createRoofCells({ origin: { x: 100, z: 200 }, colours: [WHITE, BROWN], base: 8, cell: 10 });

test('the tallest thing in a square stands for it, in the nearest colour', () => {
  const { sample, roofs } = town();
  sample(103, 204, 14, ...WHITE);
  sample(106, 201, 20.4, 0.35, 0.2, 0.2);
  sample(101, 209, 17, ...WHITE); // lower than what stands there
  sample(95, 204, 9, ...WHITE); // too low to be seen from afar
  sample(92, 188, 11, ...WHITE);
  assert.deepEqual(roofs(), [
    [0, 0, 12, 1],
    [-1, -2, 3, 0],
  ]);
});

test('a window is moved out onto a face no neighbour covers, and lost where all are covered', () => {
  const { sample, windowOut } = town();
  sample(105, 205, 20, ...WHITE);
  sample(115, 205, 30, ...WHITE); // a taller neighbour toward +x
  assert.deepEqual(
    windowOut(103, 204, 9, () => 0),
    [3, 10.5, 9],
    'the face toward +x is covered: the next one is tried',
  );
  assert.deepEqual(
    windowOut(103, 204, 9, () => 0.5),
    [-0.5, 4, 9],
  );
  for (const [x, z] of [
    [105, 215],
    [95, 205],
    [105, 195],
  ])
    sample(x, z, 30, ...WHITE);
  assert.equal(
    windowOut(103, 204, 9, () => 0),
    null,
  );
});
