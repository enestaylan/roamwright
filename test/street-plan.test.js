import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insetPolygon, insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { drawQuarterLines } from '../geometry/towns/city-quarter.js';
import { layCrossroads, layStreet, streetHeights } from '../geometry/towns/street-build.js';
import { planStreets } from '../geometry/towns/street-plan.js';

const SQUARE = [
  [0, 0],
  [10, 0],
  [10, -10],
  [0, -10],
];

test('an outline is measured, entered and drawn in, and one drawn in too far is gone', () => {
  assert.equal(polygonArea(SQUARE), 100);
  assert.ok(insidePolygon(SQUARE, 5, -5) && !insidePolygon(SQUARE, 5, 5));
  assert.ok(Math.abs(polygonArea(insetPolygon(SQUARE, 2)) - 36) < 1e-9);
  assert.equal(insetPolygon(SQUARE, 5.1), null);
});

test('streets that cross make junctions and enclose blocks', () => {
  const across = z => ({
      kind: 'street',
      points: [
        [-90, z],
        [90, z],
      ],
    }),
    back = x => ({
      kind: 'street',
      points: [
        [x, 0],
        [x, -80],
      ],
    }),
    plan = planStreets({ lines: [across(0), across(-80), back(-90), back(0), back(90)] }),
    inner = plan.blocks.filter(block => !block.outer);
  assert.equal(plan.nodes.length, 6);
  assert.equal(plan.legs.length, 7);
  assert.equal(inner.length, 2);
  for (const { outline } of inner) assert.ok(polygonArea(outline) > 2000 && polygonArea(outline) < 90 * 80);
});

// The level ground a set of faces covers at a point, seen from above: how many of them lie there.
function layersAt({ position }, x, z) {
  let found = 0;
  const side = (ax, az, bx, bz) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  for (let i = 0; i < position.length; i += 12) {
    const [a, b, c, d] = [0, 3, 6, 9].map(k => [position[i + k], position[i + k + 2]]);
    for (const [p, q, r] of [
      [a, b, c],
      [b, d, c],
    ]) {
      const sides = [side(...p, ...q), side(...q, ...r), side(...r, ...p)];
      if (sides.every(n => n > 1e-7) || sides.every(n => n < -1e-7)) found++;
    }
  }
  return found;
}

test('carriageways, kerbs and junctions join with no gap between them', () => {
  const plan = planStreets({ lines: drawQuarterLines({ seed: 3, across: 2, deep: 2 }) }),
    bases = streetHeights(plan, () => 0),
    faces = new CityFaces();
  plan.legs.forEach((leg, i) => layStreet(faces, leg, bases[i]));
  plan.nodes.forEach((_, i) => layCrossroads(faces, plan, i, bases));
  const parts = faces.parts();
  for (const leg of plan.legs) {
    const { pts } = leg.way;
    for (let i = 1; i < 40; i++) {
      const share = i / 40,
        x = pts[0][0] + (pts.at(-1)[0] - pts[0][0]) * share + 0.013,
        z = pts[0][1] + (pts.at(-1)[1] - pts[0][1]) * share + 0.017;
      assert.ok(layersAt(parts, x, z) > 0, `a hole in the road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
