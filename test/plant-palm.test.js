import assert from 'node:assert/strict';
import test from 'node:test';
import { DATE_PALM, mulberry32, palmParts } from '../index.js';

// The parts' extent: [min, max] of each axis.
function extent(parts) {
  const p = parts.position,
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[i + k]);
      hi[k] = Math.max(hi[k], p[i + k]);
    }
  return [lo, hi];
}
const triangles = parts => parts.index.length / 3;

test('a date palm stands on its foot with its crown at its height, its fronds hanging round it', () => {
  const parts = palmParts(mulberry32(5)),
    [lo, hi] = extent(parts);
  assert.ok(Math.abs(lo[1]) < 0.05, `its foot is at the ground (${lo[1]})`);
  assert.ok(hi[1] > DATE_PALM.height && hi[1] < DATE_PALM.height + 4, `its standing fronds rise over the crown (${hi[1]})`);
  assert.ok(hi[0] - lo[0] > 5 && hi[2] - lo[2] > 5, 'its head of fronds spreads several metres');
  assert.equal(triangles(parts), 544);
  const pinnate = palmParts(mulberry32(5), { pinnate: true });
  assert.equal(triangles(pinnate), triangles(parts));
  assert.notDeepEqual(pinnate.position, parts.position);
  assert.ok(parts.color instanceof Uint8Array, 'compact: its colours as bytes');
  assert.equal(parts.position.length, parts.normal.length);
});

test('far off it keeps its outline with fewer, wider fronds, and in floats its colours are numbers', () => {
  const near = palmParts(mulberry32(5)),
    far = palmParts(mulberry32(5), { far: true }),
    [nearLow, nearHigh] = extent(near),
    [farLow, farHigh] = extent(far);
  assert.equal(triangles(far), 120);
  assert.ok(Math.abs(farHigh[1] - nearHigh[1]) < 1 && Math.abs(farLow[1] - nearLow[1]) < 0.05, 'as tall, on the same foot');
  const spread = (low, high) => Math.max(high[0] - low[0], high[2] - low[2]);
  assert.ok(Math.abs(spread(farLow, farHigh) - spread(nearLow, nearHigh)) < 2.5, 'a crown as wide, within a frond');
  const floats = palmParts(mulberry32(5), { compact: false });
  assert.ok(floats.color instanceof Float32Array);
  assert.deepEqual(extent(floats), extent(near), 'the same palm');
  assert.equal(triangles(floats), triangles(near));
});

test('the same stream grows the same palm, another another, and a form gives its own', () => {
  assert.deepEqual(Array.from(palmParts(mulberry32(9)).position), Array.from(palmParts(mulberry32(9)).position));
  assert.notDeepEqual(Array.from(palmParts(mulberry32(9)).position), Array.from(palmParts(mulberry32(10)).position));
  const short = palmParts(mulberry32(9), { form: { ...DATE_PALM, height: 4, fronds: 9 } }),
    [, hi] = extent(short);
  assert.ok(hi[1] < 8, 'a shorter palm');
  assert.ok(triangles(short) < 544, 'fewer fronds');
});
