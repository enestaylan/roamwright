import assert from 'node:assert/strict';
import test from 'node:test';
import { roofOnOutline } from '../math/plane/roof-on-outline.js';
import { polygonArea } from '../math/plane/polygon.js';

const L = [[0, 0], [0, 20], [8, 20], [8, 8], [20, 8], [20, 0]], // prettier-ignore
  CROSS = [[6, 0], [6, 6], [0, 6], [0, 14], [6, 14], [6, 20], [14, 20], [14, 14], [20, 14], [20, 6], [14, 6], [14, 0]], // prettier-ignore
  C = [[0, 0], [0, 40], [30, 40], [30, 30], [10, 30], [10, 11], [30, 11], [30, 0]], // prettier-ignore
  STEPPED = [[0, 0], [0, 12], [9, 12], [9, 13.2], [20, 13.2], [20, 10], [33, 10], [33, 0], [21, 0], [21, -1.5], [12, -1.5], [12, 0]]; // prettier-ignore
const areaOf = points => Math.abs(polygonArea(points));

for (const [name, outline] of Object.entries({ L, CROSS, C, STEPPED }))
  test(`a roof covers ${name} once, without a step between its slopes`, () => {
    const { slopes, flat, ridges } = roofOnOutline(outline),
      laid = slopes.reduce((sum, { points }) => sum + areaOf(points), 0);
    assert.ok(Math.abs(laid - areaOf(outline)) < 0.1, `${laid} m2 of ${areaOf(outline)}`);
    assert.equal(flat.length, 0);
    assert.equal(new Set(slopes.map(({ side }) => side)).size, outline.length, 'every side has its slope');
    const heights = new Map();
    for (const { points } of slopes)
      for (const [x, z, deep] of points) {
        const key = x.toFixed(2) + ',' + z.toFixed(2);
        assert.ok(Math.abs((heights.get(key) ?? deep) - deep) < 0.02, `a step at ${key}`);
        heights.set(key, deep);
      }
    assert.ok(ridges.length > 2);
  });

test('a roof ends flat where it is told to, and runs on to a gable', () => {
  const capped = roofOnOutline(CROSS, { deepest: 2 }),
    all = [...capped.slopes.map(({ points }) => points), ...capped.flat].reduce((sum, points) => sum + areaOf(points), 0);
  assert.ok(Math.abs(all - areaOf(CROSS)) < 0.1);
  assert.ok(capped.slopes.every(({ points }) => points.every(([, , deep]) => deep < 2.001)));
  assert.ok(capped.flat.length > 0);
  const gabled = roofOnOutline([[0, 0], [0, 10], [30, 10], [30, 0]], { open: [false, true, false, true] }); // prettier-ignore
  assert.deepEqual([...new Set(gabled.slopes.map(({ side }) => side))], [1, 3]);
  assert.equal(gabled.ridges.length, 1);
});
