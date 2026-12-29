// Tables and chairs on a pavement, in three forms by their parameters, and where one sits at them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildTableSet, tableSeats } from '../geometry/towns/pavement-tables.js';

const built = set => {
  const faces = new CityFaces();
  buildTableSet(faces, { x: 10, y: 2, z: -4, ...set });
  return faces.parts();
};
const highest = ({ position }) => position.reduce((most, y, i) => (i % 3 === 1 ? Math.max(most, y) : most), -Infinity);

test('a set has its chairs round it and stands on its foot, in each of its forms', () => {
  for (const set of [
    {},
    { form: 'square', size: 0.9, seats: 4, chair: 'slats' },
    { size: 0.55, height: 0.46, seats: 3, chair: 'stool', laid: 1 },
  ]) {
    const parts = built(set);
    assert.ok(parts.faces > 60 && parts.position.every(Number.isFinite));
    assert.ok(highest(parts) < 3 && highest(parts) > 2.4);
    assert.ok(built({ ...set, isPlain: true }).faces < parts.faces);
  }
});

test('one sits at a table and faces it', () => {
  const seats = tableSeats({ x: 10, y: 2, z: -4, seats: 4, pick: 0.3 });
  assert.equal(seats.length, 4);
  for (const { x, z, yaw } of seats) {
    const off = Math.hypot(x - 10, z + 4);
    assert.ok(off > 0.4 && off < 1.1);
    assert.ok((Math.sin(yaw) * (10 - x) + Math.cos(yaw) * (-4 - z)) / off > 0.9, 'their back is to it');
  }
  const [low] = tableSeats({ x: 0, y: 2, z: 0, chair: 'stool' });
  assert.ok(Math.hypot(low.x, low.z) > 0.75, 'the hips come forward over the stool as one leans to the table');
  assert.ok(low.role === 'ground' && Math.abs(low.y - low.perch - 2) < 1e-9, 'on a stool one sits low, the feet on the ground');
});
