// A shrub beside a bench is cut back from whoever sits there; the others keep their size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutBySeats, plantsOfBed } from '../geometry/plants/bed-rows.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';

const bed = { names: ['thicket'], rows: Float32Array.of(1.5, 0, 0, 1.6, 0.5, 1, 1, 1, 9, 0, 2, 1.6, 0, 1, 1, 1) };

test('a shrub that reached into a seat ends before it, and one farther off stays as it grew', () => {
  const [near, far] = plantsOfBed(cutBySeats(bed, [{ x: 0, z: 0 }])),
    [wide, , deep] = SHRUBS.thicket.crown;
  assert.ok(((wide + deep) / 2) * 1.6 > 0.61, 'as it grew it reached into the seat');
  assert.ok(Math.abs(((wide + deep) / 2) * near.size - 0.6) < 0.01);
  assert.ok(Math.abs(far.size - 1.6) < 1e-6);
  assert.ok(Math.abs(bed.rows[3] - 1.6) < 1e-6, 'the bed one gave is as it was');
});

test('a bed of herbs is given back as it is', () => {
  const herbs = { names: ['yarrow of another world'], rows: Float32Array.of(0.2, 0, 0, 1, 0, 1, 1, 1) };
  assert.equal(cutBySeats(herbs, [{ x: 0, z: 0 }]).rows, herbs.rows);
});
