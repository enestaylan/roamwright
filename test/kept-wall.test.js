import assert from 'node:assert/strict';
import test from 'node:test';
import { faceAt } from '../geometry/land/face-opening.js';
import { rolledWall } from '../geometry/land/kept-wall.js';

// A wall 30 m high that faces x, its face in teeth 4 m deep and 8 m apart.
const tooth = z => 2 * Math.abs(((((z / 4) % 2) + 2) % 2) - 1) * 2,
  land = (x, z) => 30 * Math.min(1, Math.max(0, (tooth(z) - x) / 2 + 0.5));

test('a kept wall is rolled smooth before the foremost of its teeth', () => {
  const rolled = rolledWall(land, 1, 0),
    outs = [],
    raw = [];
  for (let z = -40; z <= 40; z += 1) {
    const [x] = faceAt(rolled, 0, z, 15, { nx: 1, nz: 0 }),
      [own] = faceAt(land, 0, z, 15, { nx: 1, nz: 0 });
    assert.ok(x > own + 0.3, 'before the rock');
    outs.push(x);
    raw.push(own);
  }
  const range = list => Math.max(...list) - Math.min(...list);
  assert.ok(range(raw) > 3.9);
  assert.ok(range(outs) < 0.8, String(range(outs)));
  assert.ok(Math.max(...outs) < Math.max(...raw) + 1, 'and close before it');
});

test('level ground stays level', () => {
  const rolled = rolledWall(() => 7, 0, 1);
  assert.equal(rolled(3, 5), 7);
});
