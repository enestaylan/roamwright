import assert from 'node:assert/strict';
import test from 'node:test';
import { shadeIndex } from '../geometry/meshes/shade-index.js';

// A sheet of so many squares a side, one unit in all, from a corner; its points are its own.
function sheet(squares, at, long) {
  const position = [],
    index = [];
  for (let j = 0; j <= squares; j++) for (let i = 0; i <= squares; i++) position.push(at + (i / squares) * long, (j / squares) * long, 0);
  for (let j = 0; j < squares; j++)
    for (let i = 0; i < squares; i++) {
      const a = j * (squares + 1) + i,
        b = a + squares + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  return { position, index };
}
const area = ({ position }, index) => {
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [position[index[i + k] * 3], position[index[i + k] * 3 + 1]]);
    sum += ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  return sum;
};

test('a shade mesh covers what the fine one does, wound as it was, with far fewer corners', () => {
  const fine = sheet(40, 0, 1),
    coarse = shadeIndex(fine, 0.2);
  assert.ok(coarse.length < fine.index.length / 4, `${coarse.length} corners of ${fine.index.length}`);
  assert.ok(Math.abs(area(fine, coarse) - 1) < 0.02, `${area(fine, coarse)} of its area`);
});

test('pieces smaller than three cubes cast no shade', () => {
  const [great, small] = [sheet(20, 0, 1), sheet(4, 3, 0.1)],
    points = great.position.length / 3,
    both = { position: [...great.position, ...small.position], index: [...great.index, ...small.index.map(i => i + points)] };
  assert.ok(shadeIndex(both, 0.1).every(i => i < points));
});
