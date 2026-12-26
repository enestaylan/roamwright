/** A room furnished from rows of data. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { furnish, furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

test('rows set down what one call each would, at each of their places', () => {
  const [one, rows] = ['one', 'rows'].map(id => startRoom(id, { x: 40, z: -20 }));
  furnish(one, 'table', { x: 1, z: 0.5, wide: 1.6 });
  furnish(one, 'stool', { x: 0.2, z: 1.1 });
  furnish(one, 'stool', { x: 1.8, z: 1.1, yaw: Math.PI });
  furnish(one, 'jug', { x: 0.7, y: 0.76, z: 0.5, color: 0x8a5a3a });
  const made = furnishRows(rows, [
    { thing: 'table', x: 1, z: 0.5, wide: 1.6 },
    { thing: 'stool', places: [[0.2, 1.1], [1.8, 1.1, Math.PI]] }, // prettier-ignore
    { thing: 'jug', y: 0.76, places: [{ x: 0.7, z: 0.5, color: 0x8a5a3a }] },
  ]);
  assert.equal(made.length, 4);
  assert.deepEqual(rows.solid, one.solid);
  assert.deepEqual(rows.occluders, one.occluders);
  for (const surface of Object.keys(one.B)) assert.deepEqual(rows.B[surface].positions, one.B[surface].positions, surface);
});

test('another hand may set them down, and a yaw for all is each one’s own', () => {
  const put = [];
  furnishRows({}, [{ thing: 'lamp', y: 2, yaw: 1, places: [[1, 2], [3, 4, 5]] }], (_, name, told) => put.push([name, told])); // prettier-ignore
  assert.deepEqual(put, [
    ['lamp', { y: 2, yaw: 1, x: 1, z: 2 }],
    ['lamp', { y: 2, yaw: 5, x: 3, z: 4 }],
  ]);
});
