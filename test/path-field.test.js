import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestPathPoint, pathBox, pathSections } from '../geometry/ground/path-field.js';

test('a long line gives the same nearest point whatever was asked of it before', () => {
  const line = Array.from({ length: 900 }, (_, i) => [i * 4, 140 * Math.sin(i / 40) + 30 * Math.sin(i / 7)]),
    asked = { line, box: pathBox(line), sections: pathSections(line) },
    near = {},
    fresh = {};
  for (let k = 0; k < 4000; k++) {
    // beside the last place, and now and then far from it
    const x = k % 97 ? (k * 3.1) % 3700 : (k * 911) % 3700,
      z = 260 * Math.sin(k / 31),
      reach = k % 3 ? 300 : 40,
      hit = nearestPathPoint({ line, box: asked.box }, x, z, reach, fresh);
    assert.equal(nearestPathPoint(asked, x, z, reach, near), hit);
    if (hit) assert.deepEqual(near, fresh);
  }
});
