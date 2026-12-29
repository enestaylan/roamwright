import assert from 'node:assert/strict';
import test from 'node:test';
import { offBrink } from '../geometry/ground/off-brink.js';
import { insidePolygon } from '../math/plane/polygon.js';

const terrace = [[0, 0], [10, 0], [10, 6], [0, 6]], // prettier-ignore
  room = { before: 1.1, half: 0.9 };

test('what stands at the brink of a terrace goes back until the feet before it have ground', () => {
  const { x, z } = offBrink(terrace, { x: 5, z: 5.5, yaw: 0 }, room);
  assert.equal(x, 5);
  assert.ok(z < 4.91 && z > 4.6);
  for (const aside of [-0.9, 0.9]) assert.ok(insidePolygon(terrace, x + aside, z + 1.1));
  assert.deepEqual(offBrink(terrace, { x: 5, z: 3, yaw: 0 }, room), { x: 5, z: 3 }); // it has room
  assert.deepEqual(offBrink(terrace, { x: 5, z: 7, yaw: 0 }, room), { x: 5, z: 7 }); // it stands elsewhere
});
