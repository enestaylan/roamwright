import assert from 'node:assert/strict';
import test from 'node:test';
import { cutByWater, waterCut } from 'roamwright/math/land/water-cut.js';

// the mean change of the cut over a metre along a way, on a slope that falls toward `down`
function change(down, way) {
  let sum = 0;
  for (let i = 0; i < 2000; i++) {
    const x = (i * 7.31) % 900,
      z = (i * 13.7) % 1100;
    sum += Math.abs(waterCut(x + way[0], z + way[1], down, { apart: 60, seed: 3 }) - waterCut(x, z, down, { apart: 60, seed: 3 }));
  }
  return sum / 2000;
}

test('gullies run down the slope, whichever way it falls', () => {
  for (const angle of [0, 0.7, 2.1]) {
    const down = [Math.cos(angle), Math.sin(angle)],
      across = [-down[1], down[0]];
    assert.ok(change(down, across) > 2 * change(down, down), `at ${angle}`);
  }
});

test('the cut stays within its depth, reaches it, and has no step', () => {
  let low = 1,
    high = -1,
    before = null;
  for (let x = 0; x < 3000; x += 0.5) {
    const cut = waterCut(x, 41, [0.3, 1], { apart: 60, seed: 5 });
    low = Math.min(low, cut);
    high = Math.max(high, cut);
    if (before !== null) assert.ok(Math.abs(cut - before) < 0.3, `at ${x}`);
    before = cut;
  }
  assert.ok(low < -0.8 && low >= -1 && high > 0.8 && high <= 1);
});

test('how steeply the slope falls changes nothing, only which way', () => {
  assert.ok(Math.abs(waterCut(12, 34, [0.1, 0.2], { apart: 60 }) - waterCut(12, 34, [1, 2], { apart: 60 })) < 1e-9);
});

test('a cut ground keeps its flats and what is kept, and is deepest where it is steep', () => {
  const hill = x => (x < 0 ? 0 : 0.5 * x),
    cut = cutByWater(hill, { apart: 40, seed: 2, keep: (x, z) => (z > 200 ? 0 : 1) });
  let most = 0;
  for (let i = 0; i < 600; i++) {
    const z = (i * 3.7) % 190;
    assert.equal(cut(-50 - i, z), 0, 'the flat');
    assert.equal(cut(i, 201 + z), hill(i), 'the kept ground');
    most = Math.max(most, Math.abs(cut(60 + i, z) - hill(60 + i)));
  }
  assert.ok(most > 1.5 && most < 40 * 0.06 * 1.4, `cut by ${most.toFixed(2)} m`);
});
