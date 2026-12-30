import assert from 'node:assert/strict';
import test from 'node:test';
import { eyeCourses, eyeOutline, ringBands } from '../geometry/ground/ringed-paving.js';
import { polygonArea, insidePolygon } from '../math/plane/polygon.js';

const eye = { from: [-18, 0], to: [18, 0], left: 8, right: 9 };

test('an eye swells to both sides as far as it is told', () => {
  const outline = eyeOutline(eye),
    zs = outline.map(([, z]) => z);
  assert.ok(Math.abs(Math.min(...zs) + 8) < 0.02 && Math.abs(Math.max(...zs) - 9) < 0.02);
  assert.ok(Math.abs(polygonArea(outline)) > 36 * 17 * 0.6);
  for (const { line } of eyeCourses(eye, { shares: [0.5] }))
    for (const [x, z] of line.slice(1, -1)) assert.ok(insidePolygon(outline, x, z));
  assert.equal(eyeCourses(eye, { shares: [0.3, 0.6] }).length, 4);
  assert.equal(eyeCourses(eye, { shares: [-0.3, 0.6], both: false }).length, 2);
});

test('bands ring out from it at even distances and end where they are told to', () => {
  const within = [[-10, 10], [10, 10], [10, 40], [-10, 40]], // prettier-ignore
    rows = ringBands({ round: eye, every: 4, count: 3, within, colour: 0xffffff }),
    at = [0, 9 - (36 * 36) / 8 / 9 - 4.5];
  assert.equal(rows.length, 3);
  rows.forEach(({ line, colour }, k) => {
    assert.equal(colour, 0xffffff);
    for (const [x, z] of line) {
      assert.ok(Math.abs(Math.hypot(x - at[0], z - at[1]) - ((36 * 36) / 72 + 4.5 + 4 * (k + 1))) < 1e-9);
      assert.ok(insidePolygon(within, x, z));
    }
  });
  const whole = ringBands({ at: [0, 25], first: 1, every: 2, count: 1, within });
  assert.deepEqual(whole[0].line[0], whole[0].line.at(-1));
});
