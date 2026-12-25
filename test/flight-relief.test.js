import assert from 'node:assert/strict';
import test from 'node:test';
import { createReliefField } from 'roamwright/motion/solids/flight-relief.js';
import { resolveFlightCeiling } from 'roamwright/motion/solids/spaces.js';

// A 1 km square grid, 10 m apart, flat at 100 m with one 40 m-wide wall of 900 m running north-south at x = 600.
function gorge() {
  const stride = 101,
    heights = new Float32Array(stride * stride);
  for (let j = 0; j < stride; j++) for (let i = 0; i < stride; i++) heights[j * stride + i] = Math.abs(i * 10 - 600) <= 20 ? 900 : 100;
  return { heights, stride, x0: -500, z0: -500, spacing: 10 };
}

test('the relief field finds the highest ground within its reach and nothing beyond it', () => {
  const relief = createReliefField({ ...gorge(), reach: 200, cell: 50 });
  assert.equal(relief(100, 0), 900, 'beside the wall (x = 100 is the wall itself)');
  assert.equal(relief(-20, 0), 900, '120 m from the wall');
  assert.equal(relief(-400, 0), 100, '500 m from the wall');
  assert.equal(relief(5000, 5000), relief(500, 500), 'past the grid it reads the nearest edge cells');
  for (let x = -480; x < 480; x += 7) {
    const h = relief(x, 13);
    assert.ok(h >= 100 && h <= 900, `stays between the lowest and highest ground at ${x}`);
  }
});

test('the relief field falls smoothly with distance from high ground', () => {
  const relief = createReliefField({ ...gorge(), reach: 100, cell: 50 });
  let last = relief(100, 0);
  for (let x = 100; x >= -480; x -= 5) {
    const h = relief(x, 0);
    assert.ok(h <= last + 1e-3, `never rises walking away from the wall (${x})`);
    assert.ok(last - h <= 800 * (5 / 50) + 1e-3, `changes by no more than a cell's share a step (${x})`);
    last = h;
  }
});

test('a flyable space with relief lets the flyer clear the walls near it, and only near it', () => {
  const relief = createReliefField({ ...gorge(), reach: 200, cell: 50 }),
    space = { flyable: true, flight: { relief } },
    plain = { flyable: true },
    lid = { flyable: true, flight: { relief, ceiling: 300 } },
    defaults = { flightCeiling: 620, flightHeadroom: 160 };
  assert.equal(resolveFlightCeiling(plain, 101.7, 1.7, -20, 0, defaults), 620);
  assert.equal(resolveFlightCeiling(space, 101.7, 1.7, -20, 0, defaults), 900 + 1.7 + 160);
  assert.equal(resolveFlightCeiling(space, 101.7, 1.7, -400, 0, defaults), 620);
  assert.equal(resolveFlightCeiling(lid, 101.7, 1.7, -20, 0, defaults), 300, 'an explicit lid still caps it');
});
