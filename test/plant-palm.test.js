import assert from 'node:assert/strict';
import test from 'node:test';
import { DATE_PALM, growPalm } from '../index.js';

// The parts' extent: [min, max] of each axis.
function extent(parts) {
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  parts.p.forEach((v, i) => {
    lo[i % 3] = Math.min(lo[i % 3], v);
    hi[i % 3] = Math.max(hi[i % 3], v);
  });
  return [lo, hi];
}
const triangles = parts => parts.l.length / 3;

test('a date palm stands in the ground with its crown at its height, its fronds hanging round it', () => {
  const { near } = growPalm(5),
    [lo, hi] = extent(near);
  assert.ok(lo[1] < -0.2 && lo[1] > -1, `its foot is in the ground (${lo[1]})`);
  assert.ok(hi[1] > DATE_PALM.height + 1 && hi[1] < DATE_PALM.height + 5, `its standing fronds rise over the crown (${hi[1]})`);
  assert.ok(hi[0] - lo[0] > 6 && hi[2] - lo[2] > 6, 'its head of fronds spreads several metres');
  assert.ok(triangles(near) < 9000, `${triangles(near)} triangles`);
  assert.equal(near.p.length, near.n.length);
  assert.ok(near.p.every(Number.isFinite) && near.n.every(Number.isFinite));
});

test('far off it keeps its outline with a third of the triangles', () => {
  const { near, far } = growPalm(5),
    [nearLow, nearHigh] = extent(near),
    [farLow, farHigh] = extent(far);
  assert.ok(triangles(far) < triangles(near) / 3);
  for (let a = 0; a < 3; a++) {
    assert.ok(Math.abs(farHigh[a] - nearHigh[a]) < 0.9, `as far out (${a})`);
    assert.ok(Math.abs(farLow[a] - nearLow[a]) < 0.9, `on both sides (${a})`);
  }
});

test('the same seed grows the same palm, another another, and a form gives its own', () => {
  assert.deepEqual(growPalm(9).near.p, growPalm(9).near.p);
  assert.notDeepEqual(growPalm(9).near.p, growPalm(10).near.p);
  const short = growPalm(9, { ...DATE_PALM, height: 4, fronds: 20 }).near;
  assert.ok(extent(short)[1][1] < 8.5, 'a shorter palm');
  assert.ok(triangles(short) < triangles(growPalm(9).near), 'fewer fronds');
});
