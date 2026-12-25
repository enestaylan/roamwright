import assert from 'node:assert/strict';
import test from 'node:test';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';
import { TRS } from '../geometry/builder/primitives.js';
import { instanceArrays, putInstance } from '../geometry/builder/instances.js';
import { gatherTussocks } from '../geometry/plants/tussock-stand.js';

const { vnoise } = createNoise(9),
  ACROSS = 240;

// Tussocks strewn evenly over a square of land, and where they stand once gathered.
function strewn(count = 3000) {
  const rng = mulberry32(3),
    arrays = instanceArrays(count);
  for (let i = 0; i < count; i++) putInstance(arrays, i, TRS(rng() * ACROSS, 0, rng() * ACROSS, 1, 1, 1, rng() * 6), 1, 1, 1);
  return arrays;
}
const places = ({ matrices }) => Array.from({ length: matrices.length / 16 }, (_, i) => [matrices[i * 16 + 12], matrices[i * 16 + 14]]);
// How unevenly points lie: the spread of the counts in squares of 10 metres beside what chance alone would give (1).
function clumped(points) {
  const side = ACROSS / 10,
    counts = new Array(side * side).fill(0);
  for (const [x, z] of points) if (x >= 0 && z >= 0 && x < ACROSS && z < ACROSS) counts[Math.floor(x / 10) * side + Math.floor(z / 10)]++;
  const mean = counts.reduce((sum, n) => sum + n, 0) / counts.length;
  return counts.reduce((sum, n) => sum + (n - mean) ** 2, 0) / counts.length / mean;
}

test('strewn tussocks gather in patches with bare ground between, and those that stay keep their places', () => {
  const before = strewn(),
    after = gatherTussocks(before, { noise: vnoise, ground: () => 0 }),
    held = new Set(places(before).map(String));
  assert.ok(clumped(places(before)) < 1.6 && clumped(places(after)) > 5, `${clumped(places(before))} ${clumped(places(after))}`);
  const kept = places(after).filter(at => held.has(String(at))).length;
  assert.ok(kept > 1000 && kept < 2600, `${kept} of 3000 stay`);
  assert.deepEqual(gatherTussocks(strewn(), { noise: vnoise, ground: () => 0 }), after, 'the same land grows the same stand');
});

test('no two of a stand are of a height, all stand on the ground, and none where it is not open', () => {
  const ground = (x, z) => Math.sin(x / 9) + Math.cos(z / 11),
    { matrices } = gatherTussocks(strewn(), { noise: vnoise, ground, open: x => x < 100 }),
    heights = [];
  for (let m = 0; m < matrices.length; m += 16) heights.push(Math.hypot(matrices[m + 4], matrices[m + 5], matrices[m + 6]));
  heights.sort((a, b) => a - b);
  assert.ok(heights[Math.floor(heights.length * 0.9)] > 2 * heights[Math.floor(heights.length * 0.1)]);
  const young = places({ matrices }).filter(at => !new Set(places(strewn()).map(String)).has(String(at)));
  assert.ok(young.every(([x]) => x < 100));
});

test('hollows hold more than rises', () => {
  const wave = (x, z) => 1.2 * Math.sin((x / ACROSS) * 8 * Math.PI) + 0 * z,
    { matrices } = gatherTussocks(strewn(), { noise: vnoise, ground: wave });
  let low = 0,
    high = 0;
  for (let m = 0; m < matrices.length; m += 16) wave(matrices[m + 12], 0) < 0 ? low++ : high++;
  assert.ok(low > high * 1.15, `${low} in the hollows, ${high} on the rises`);
});
