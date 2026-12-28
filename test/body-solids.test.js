import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodySolids } from '../motion/solids/body-solids.js';

test('a body stops a walker where it stands in the way, and is open between its legs', () => {
  // two legs three metres apart, a back over them and a tail that is stepped over
  const points = [];
  for (const side of [-1, 1]) for (let i = 0; i <= 8; i++) points.push(side * (1.5 + i * 0.1), 0.3 + i * 0.2, 0.4);
  for (let x = -2; x <= 2; x += 0.2) points.push(x, 3, 0.4);
  for (let z = 2; z < 5; z += 0.2) points.push(0, 0.1, z);
  const solids = bodySolids(points);
  assert.equal(solids.length, 2);
  for (const { x, z, hx, hz } of solids) {
    assert.ok(Math.abs(Math.abs(x) - 1.9) < 1e-9 && Math.abs(hx - 0.4) < 1e-9);
    assert.ok(Math.abs(z - 0.4) < 1e-9 && hz === 0.4);
  }
  assert.equal(bodySolids(points, { gap: 4 }).length, 1);
});
