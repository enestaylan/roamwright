import assert from 'node:assert/strict';
import test from 'node:test';
import { clothUnder } from '../geometry/people/cloth-under.js';

// A square of cloth over the shoulders, two triangles, that rises toward x from a height of 1.4 to 1.41.
const at = [-0.05, 1.4, -0.05, 0.05, 1.41, -0.05, 0.05, 1.41, 0.05, -0.05, 1.4, 0.05],
  made = { at, base: at, index: [0, 1, 2, 0, 2, 3] },
  up = [0, 1, 0];

test('it is told how far out the cloth is along a line, from under it and from over it', () => {
  const under = clothUnder(made, 0);
  assert.ok(Math.abs(under([0, 1.4, 0], up) - 0.005) < 1e-9);
  assert.ok(Math.abs(under([0.02, 1.415, 0.01], up) + 0.008) < 1e-9);
});

test('beside the cloth and further than 3 cm from it there is none, nor under the height it is looked at from', () => {
  const under = clothUnder(made, 0);
  assert.equal(under([0.2, 1.4, 0], up), -Infinity);
  assert.equal(under([0, 1.3, 0], up), -Infinity);
  assert.equal(clothUnder(made, 0, 1.45)([0, 1.4, 0], up), -Infinity);
});
