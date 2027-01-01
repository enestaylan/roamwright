// A shrub beside a bench is cut back from whoever sits there; the others keep their size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plantsOfBed, trimBeds } from '../geometry/plants/bed-rows.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';

const bed = { names: ['thicket'], rows: Float32Array.of(1.5, 0, 0, 1.6, 0.5, 1, 1, 1, 9, 0, 2, 1.6, 0, 1, 1, 1) };

test('a shrub that reached into a seat ends before it, and one farther off stays as it grew', () => {
  const [near, far] = plantsOfBed(trimBeds([bed], [{ x: 0, z: 0, r: 0.9 }])[0]),
    [wide, , deep] = SHRUBS.thicket.crown;
  assert.ok(((wide + deep) / 2) * 1.6 > 0.61, 'as it grew it reached into the seat');
  assert.ok(Math.abs(((wide + deep) / 2) * near.size - 0.6) < 0.01);
  assert.ok(Math.abs(far.size - 1.6) < 1e-6);
  assert.ok(Math.abs(bed.rows[3] - 1.6) < 1e-6, 'the bed one gave is as it was');
});

test('a bed of herbs is given back as it is', () => {
  const herbs = { names: ['yarrow of another world'], rows: Float32Array.of(0.2, 0, 0, 1, 0, 1, 1, 1) };
  assert.equal(trimBeds([herbs], [{ x: 0, z: 0, r: 0.9 }])[0].rows, herbs.rows);
});

test('the end, side and corner of a hedge clear each post in its own direction', () => {
  const hedge = { names: ['clipped'], rows: Float32Array.of(0, 0, 0, 1, 0, 1, 1, 1) };
  const trim = (x, z, turn = 0) => {
    const original = { ...hedge, rows: hedge.rows.with(4, turn) };
    return trimBeds([original], [{ x, z, r: 0.25 }])[0].rows[3];
  };
  assert.equal(trim(0, 1), 1);
  assert.ok(Math.abs(trim(1, 0) * 1.15 - 0.75) < 0.001);
  assert.ok(Math.abs(trim(0, 1, Math.PI / 2) * 1.15 - 0.75) < 0.001);
  const corner = trim(1.25, 0.65);
  assert.ok(Math.abs(Math.hypot(1.25 - 1.15 * corner, 0.65 - 0.5 * corner) - 0.25) < 0.001);
});

test('a root inside a fitting comes out without changing another plant or leaving spare rows', () => {
  const [cut] = trimBeds([bed], [{ x: 1.5, z: 0, r: 0.3 }]);
  assert.deepEqual(cut.rows, bed.rows.slice(8));
  assert.equal(cut.rows.buffer.byteLength, cut.rows.byteLength);
  assert.equal(bed.rows.length, 16);
  assert.equal(trimBeds([bed], [{ x: -15, z: 0, r: 0.2 }])[0], bed);
});

test('a large clearing in another grid square reaches the crown of a kind the world supplies', () => {
  const kinds = { vine: { crown: [1, 1, 1] } };
  const [cut] = trimBeds([{ ...bed, names: ['vine'] }], [{ x: -6.5, z: 0, r: 7.5 }], { kinds });
  assert.equal(cut.rows[3], 0.5);
  assert.deepEqual(cut.rows.slice(8), bed.rows.slice(8));
});
