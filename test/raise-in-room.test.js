/** A kind of house raised in a room stands where its row says, in the room's own surfaces, bars the way, shades the light, and leaves the builders be. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { raiseInRoom } from '../geometry/towns/room-houses.js';
import { put, startRoom } from '../geometry/rooms/room-frame.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { wallMass } from '../geometry/towns/stonework-parts.js';
import { defineKind } from '../runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  boundsOf = builder => {
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < builder.count; i++) {
      low[i % 3] = Math.min(low[i % 3], builder.positions[i]);
      high[i % 3] = Math.max(high[i % 3], builder.positions[i]);
    }
    return [...low, ...high].map(value => +value.toFixed(3));
  };
defineKind('house', 'testScreen', {
  title: 'Screen',
  recipe: { wall: { part: wallMass, wide: 3, deep: 0.2, high: 2.4, sunk: 0, stuff: 'wood' } },
});

test('it stands in the room, turned, and a walker and the light are kept off', () => {
  const room = startRoom('cell', { x: 500, z: -20 });
  raiseInRoom(
    room,
    [{ kind: 'testScreen', x: 1, z: -2, y: 0.5, turn: Math.PI / 2, shades: [[0, 0, 0, 3, 2.4, 0.2]], stops: [[0, 1, 0.5, 0.1]] }],
    houses,
  );
  assert.deepEqual(boundsOf(room.B.wood), [500.9, 0.5, -23.5, 501.1, 2.9, -20.5]);
  assert.equal(room.B.stone.count, 0);
  const [solid] = room.solid;
  assert.deepEqual([solid.x, solid.z].map(Math.round), [501, -22]);
  const [, stop] = room.solid; // a metre before it, which is +x as it is turned
  assert.deepEqual(
    [stop.x, stop.z, stop.hx].map(value => +value.toFixed(3)),
    [502, -22, 0.5],
  );
  const [shade] = room.occluders;
  assert.deepEqual(
    [shade.x, shade.z, shade.y].map(value => +value.toFixed(3)),
    [501, -22, 1.7],
  );
});

test('what is laid out after it stands where it would have stood', () => {
  const room = startRoom('cell', { x: 500, z: 0 });
  raiseInRoom(room, [{ kind: 'testScreen', x: 9 }], houses);
  const before = room.B.wood.count;
  put(room.B.wood, room, 0, 0, 0, 1, 1, 1, [1, 1, 1]);
  const last = room.B.wood.positions[before];
  assert.ok(Math.abs(last - 500) <= 0.51, `${last}`);
});
