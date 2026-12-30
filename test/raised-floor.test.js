// A part of a room that lies some steps higher: its top, its steps, what runs along its edge, and the room's furniture on it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { raisedFloor, readRaised } from '../geometry/premises/raised-floor.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const ROOM = [[[0, 0], [0, 8], [10, 8], [10, 0]]], // prettier-ignore
  raise = told => raisedFloor(startRoom('cafe', { x: 0, z: 0 }, { surfaces: ['wood', 'polished'] }), readRaised(told), ROOM);
const heightAt = (floors, x, z) =>
  floors.reduce((most, { x0, z0, x1, z1, high }) => (x > x0 && x < x1 && z > z0 && z < z1 ? Math.max(most, high) : most), 0);

test('its top lies as high as told and one goes up to it by its steps', () => {
  const { floors, walls } = raise({ area: [4, 0, 10, 8], high: 0.6, steps: [{ at: [4, 4], wide: 2 }] });
  assert.ok(Math.abs(heightAt(floors, 7, 4) - 0.6) < 1e-6);
  assert.equal(heightAt(floors, 1, 4), 0);
  let last = 0;
  for (let x = 2.4; x < 4.5; x += 0.05) {
    const high = heightAt(floors, x, 4);
    assert.ok(high >= last - 1e-6 && high - last < 0.25, `a step of ${(high - last).toFixed(2)} at ${x.toFixed(2)}`);
    last = high;
  }
  assert.ok(walls.length >= 2, 'a low wall on both sides of the steps');
  assert.ok(!walls.some(({ x0, z0, x1, z1 }) => x0 < 4 && x1 > 4 && z0 < 4 && z1 > 4), 'and none across them');
  assert.equal(raise({ area: [4, 0, 10, 8], wall: null }).walls.length, 0);
});

test('steps that lie on no edge of it are told of', () => {
  assert.throws(() => readRaised({ area: [4, 0, 10, 8], steps: [{ at: [7, 4] }] }), /lie on no edge/);
});

test('the use of its room is set on it', () => {
  const rooms = { name: 'cafe', use: 'cafe', doors: [{ at: [0, 4] }], raised: { area: [4, 0, 10, 8], steps: [{ at: [4, 4] }] } },
    building = readBuilding({ name: 'Cafe', outline: ROOM[0], storeys: [{ height: 3.4, rooms }] }),
    [room] = building.rooms,
    { seats } = fitRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id), { detail: 2 });
  assert.ok(seats.length > 5, `${seats.length} seats`);
  for (const { x, y } of seats) assert.ok(x > 4 && y > 0.8, `a seat at ${x.toFixed(1)}, ${y.toFixed(2)} m high`);
});

test('a wide platform carries boards in either direction with a flush riser for a shallow step', () => {
  const area = [1, 1, 47, 6],
    within = [
      [
        [0, 0],
        [0, 7],
        [48, 7],
        [48, 0],
      ],
    ];
  for (const [along, high] of [
    ['x', 0.105],
    ['z', 0.105],
    ['x', 0.5],
  ]) {
    const room = startRoom('deck', { x: 0, z: 0 }, { surfaces: ['wood'] }),
      { floors, walls } = raisedFloor(room, readRaised({ area, high, along, wall: null }), within);
    assert.deepEqual(floors, [{ x0: 1, z0: 1, x1: 47, z1: 6, high }]);
    assert.equal(walls.length, 0);
    const mesh = room.B.wood.build();
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox;
    assert.ok(Math.abs(min.y) < 1e-5 && Math.abs(max.y - high) < 1e-5);
    if (high < 0.2) assert.deepEqual([min.x, min.z, max.x, max.z], area);
  }
});
