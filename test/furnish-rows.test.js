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

test('a showcase is filled shelf by shelf, nothing through its glass, and another seed fills it otherwise', () => {
  const holds = ['globe', 'microscope', 'book', ['wonCup', { high: 0.24 }]],
    filled = told => {
      const room = startRoom('hall', { x: 0, z: 0 });
      furnish(room, 'showcase', { wide: 1.3, deep: 0.42, ...told });
      return Object.values(room.B).flatMap(({ positions, count }) =>
        Array.from({ length: count / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3)),
      );
    },
    [bare, one, other] = [{}, { holds, seed: 1 }, { holds, seed: 5 }].map(filled);
  assert(one.length > bare.length * 2, `${one.length} corners, ${bare.length} without`);
  assert.notDeepEqual(one, other);
  const reach = points => [0, 1, 2].map(axis => points.reduce((most, point) => Math.max(most, Math.abs(point[axis])), 0));
  for (const [axis, most] of reach(one).entries()) assert(most <= reach(bare)[axis] + 1e-3, `axis ${axis}: ${most}`);
});

test('one sits in the middle of a chair and a stool, as high as they are, and looks away from the back', () => {
  const room = startRoom('seats', { x: 0, z: 0 });
  furnish(room, 'chair', { x: 2, z: 1, yaw: 1 });
  furnish(room, 'stool', { x: 0, z: 1 });
  furnish(room, 'table', { x: 5, z: 1 });
  furnish(room, 'candleHoop', { x: 8, y: 3, z: 1 }); // whose candles stand in `seats`
  assert.deepEqual(room.seats.map(({ thing }) => thing), ['chair', 'stool']); // prettier-ignore
  const [{ x, z, y, yaw }] = room.seats;
  assert.ok(Math.hypot(x - 2, z - 1) < 0.05 && Math.abs(y - 0.46) < 0.03 && Math.abs(yaw - 1) < 1e-6);
});

test('a tree on a terrace bars the trunk and leaves the walk under its crown open', () => {
  const room = startRoom('terrace', { x: 0, z: 0 });
  furnish(room, 'leafTree', { x: 3, z: 5, y: -0.1, high: 5, thick: 0.2, flare: 0.4, lean: 0, bends: 0, clear: 0.6 });
  assert.equal(room.solid.length, 1);
  const { x, z, hx, hz, top } = room.solid[0];
  assert.equal(x, 3);
  assert.equal(z, 5);
  assert.ok(Math.abs(hx - 0.14) < 0.001 && hx === hz);
  assert.ok(Math.abs(top - 4.9) < 0.001);
  furnish(room, 'leafTree', { x: 10, lies: true, high: 4, thick: 0.45, lean: 0, bends: 0 });
  const log = room.solid[1];
  assert.ok(Math.abs(log.x - 12) < 0.001 && Math.abs(log.hx - 2) < 0.001 && log.top === 0.45);
});

test('a wall telephone backs onto the wall and its receiver can hang down from the cord', () => {
  const mounted = off => {
    const room = startRoom('phone', { x: 0, z: 0 });
    furnish(room, 'deskPhone', { wall: true, off, wide: 0.32, y: 1.3, yaw: -Math.PI / 2 });
    const vertices = Object.values(room.B).flatMap(({ positions, count }) =>
      Array.from({ length: count / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3)),
    );
    assert.ok(vertices.length > 0);
    for (const [x, y, z] of vertices) {
      assert.ok(x <= 1e-6 && x >= -0.27 && Math.abs(z) < 0.161 && y > 0.45 && y < 1.55, [x, y, z].join(', '));
    }
    assert.ok(vertices.some(([x]) => Math.abs(x) < 1e-6));
    assert.ok(vertices.some(([x]) => x < -0.24));
    assert.equal(room.solid.length, 0);
    return Math.min(...vertices.map(([, y]) => y));
  };
  const rest = mounted(false);
  assert.ok(rest > 0.82 && rest < 0.86);
  assert.ok(mounted(true) < rest - 0.25);
});
