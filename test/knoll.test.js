import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { KNOLL_PROFILE, KNOLL_TIERS, knollRings, layKnoll } from '../geometry/land/knoll.js';

// A plain at 2 m sloping gently east, and a smooth noise in 0..1.
const ground = (x, z) => 2 + x * 0.01 + z * 0;
const noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.7 + seed);
const radius = a => 20 + 3 * Math.sin(a * 3);
const knoll = () => knollRings({ x: 0, z: 0, radius, level: 9, ground, noise, segments: 48 });

test("a knoll's sand is sunk at its outer edge and banks up at its foot; its side rises from the sand to the top", () => {
  const { points, parts } = knoll();
  assert.equal(points.length, KNOLL_PROFILE.length);
  for (const ring of points) assert.equal(ring.length, 49);
  for (const p of points[0]) assert.ok(p[1] < ground(p[0], p[2]), 'the sand is sunk at its edge');
  const lastSand = parts.lastIndexOf('sand');
  for (const p of points[lastSand]) assert.ok(p[1] > ground(p[0], p[2]), 'the drift stands over the ground at the foot');
  const firstSide = parts.indexOf('side'),
    brow = parts.lastIndexOf('side');
  for (let s = 0; s < 49; s++) {
    assert.ok(points[firstSide][s][1] < points[brow][s][1], 'the side rises');
    assert.ok(Math.abs(points[brow][s][1] - 9) < 1e-9, 'its brow is at the top');
  }
});

test("a knoll's side is uneven round it, undercut and knobbed, and its top rougher at the rim than in its middle", () => {
  const { points, parts } = knoll();
  const firstSide = parts.indexOf('side'),
    reach = p => Math.hypot(p[0], p[2]),
    shares = points[firstSide + 1].map((p, s) => reach(p) / radius((s / 48) * Math.PI * 2));
  assert.ok(Math.max(...shares) - Math.min(...shares) > 0.03, 'the undercut differs round it');
  const top = parts.indexOf('top'),
    spread = ring => {
      const ys = points[ring].map(p => p[1]);
      return Math.max(...ys) - Math.min(...ys);
    };
  assert.ok(spread(top) > spread(points.length - 3) * 2, 'rougher at the rim');
  assert.ok(spread(top) > 1, 'a metre and more of relief at the rim');
});

test('a knoll is laid as triangles lit from outside and above, every corner coloured', () => {
  const builder = new GeometryBuilder(),
    k = knoll(),
    seen = new Set();
  const laid = layKnoll(builder, k, (x, y, z, part) => {
    seen.add(part);
    return [0.6, 0.55, 0.45];
  });
  assert.equal(laid, (k.points.length - 1) * 48 * 2);
  assert.deepEqual([...seen].sort(), ['sand', 'side', 'top']);
  const geometry = builder.build(),
    position = geometry.getAttribute('position'),
    normal = geometry.getAttribute('normal');
  assert.equal(position.count, laid * 3);
  // the middle of the top faces up
  let up = 0;
  for (let v = 0; v < position.count; v++) if (Math.hypot(position.getX(v), position.getZ(v)) < 1e-6) up = Math.max(up, normal.getY(v));
  assert.ok(up > 0.9, `the middle faces up (${up.toFixed(2)})`);
});

test('a lower tier lays a knoll with fewer points round and fewer rings, keeping its sand, its foot, its brow and its middle', () => {
  const high = knollRings({ x: 0, z: 0, radius, level: 9, ground, noise }),
    medium = knollRings({ x: 0, z: 0, radius, level: 9, ground, noise, tier: 'medium' }),
    low = knollRings({ x: 0, z: 0, radius, level: 9, ground, noise, tier: 'low' });
  assert.equal(high.points.length, KNOLL_PROFILE.length);
  assert.equal(high.points[0].length, KNOLL_TIERS.high.segments + 1);
  assert.equal(medium.points[0].length, KNOLL_TIERS.medium.segments + 1);
  assert.ok(medium.points.length < high.points.length && low.points.length < medium.points.length);
  for (const k of [medium, low]) {
    assert.equal(k.parts[0], 'sand');
    assert.ok(k.parts.includes('side') && k.parts.includes('top'));
    const brow = k.parts.lastIndexOf('side');
    assert.equal(k.heights[brow], 1, 'the brow is kept');
    assert.ok(
      k.points.at(-1).every(p => Math.hypot(p[0], p[2]) < 1e-9),
      'the middle is kept',
    );
  }
  // the outer sand ring is the same at every tier where their points meet
  assert.deepEqual(medium.points[0][0], high.points[0][0]);
});
