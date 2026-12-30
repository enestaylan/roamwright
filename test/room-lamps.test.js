// The light of a room's own lamps: told by how bright its tables are, so that a small room, a long corridor and a high hall are alike.
import assert from 'node:assert/strict';
import test from 'node:test';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { lampPlaces } from '../geometry/premises/room-ceiling.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { bakeInteriorLightBuffers, lampsOnLevel } from '../math/light/interior-bake.js';

const TABLE = 0.8; // metres over the floor

function lampsOf({ wide, deep, height, lamps }) {
  const room = { name: 'room', doors: [{ at: [wide / 2, 0] }], ...(lamps && { lamps }) },
    outline = [[0, 0], [0, deep], [wide, deep], [wide, 0]], // prettier-ignore
    building = readBuilding({ name: 'one room', outline, storeys: [{ height, rooms: room }] });
  return { ...buildCell(building, building.cells[0]), wide, deep, floor: building.rooms[0].y };
}
function meanAtTables({ lamps, wide, deep, floor }) {
  const places = Array.from({ length: 400 }, (_, i) => [(((i % 20) + 0.5) / 20) * wide, ((Math.floor(i / 20) + 0.5) / 20) * deep]);
  return places.reduce((sum, [x, z]) => sum + lampsOnLevel(lamps, x, floor + TABLE, z), 0) / places.length;
}
const ROOMS = { office: { wide: 5, deep: 4, height: 3 }, corridor: { wide: 3, deep: 34, height: 3.2 }, foyer: { wide: 24, deep: 11, height: 4.4 }, hall: { wide: 20, deep: 18, height: 8.6 } }; // prettier-ignore

test('the lamps of a room light its tables alike, whatever its size and height', () => {
  for (const [name, size] of Object.entries(ROOMS)) {
    const mean = meanAtTables(lampsOf(size));
    assert.ok(mean > 0.75 && mean < 1.3, `${name}: ${mean}`);
  }
});

test('more lamps in a room share out the same light, and `power` says how much of it there is', () => {
  const few = meanAtTables(lampsOf({ ...ROOMS.foyer, lamps: { every: 5 } })),
    many = meanAtTables(lampsOf({ ...ROOMS.foyer, lamps: { every: 2.4 } })),
    dim = meanAtTables(lampsOf({ ...ROOMS.foyer, lamps: { every: 2.4, power: 0.5 } }));
  assert.ok(Math.abs(few / many - 1) < 0.2, `${few} and ${many}`);
  assert.ok(Math.abs(dim / many - 0.5) < 1e-6);
});

test('a lamp in a ceiling shines down: the ceiling beside it stays far darker than one that shines all round makes it', () => {
  const lamp = { x: 0, y: 2.7, z: 0, power: 2, range: 9 },
    lightAt = (more, position, normal) =>
      bakeInteriorLightBuffers({ position: Float32Array.from(position), normal: Float32Array.from(normal), windows: [], occluders: [], bounds: null, lamps: [{ ...lamp, ...more }] }).lamp[0]; // prettier-ignore
  const ceiling = more => lightAt(more, [0.8, 3, 0], [0, -1, 0]),
    floor = more => lightAt(more, [0.8, 0, 0], [0, 1, 0]);
  assert.ok(ceiling({ down: 0.85 }) < ceiling({}) * 0.35, `${ceiling({ down: 0.85 })} of ${ceiling({})}`);
  assert.ok(floor({ down: 0.85 }) > floor({}) * 0.8);
});

test('ceiling strips clear columns, neighbouring lights and the edges of a splayed ceiling', () => {
  const part = [
      [0, 0],
      [0, 6],
      [6, 6],
      [6, 3],
      [3, 0],
    ],
    room = { lamps: { every: 2, size: [1.8, 0.15] }, parts: [part], told: { columns: { at: [[1.95, 3]], round: true, wide: 0.4 } } },
    placed = lampPlaces(room, room.parts);
  assert.deepEqual(
    placed.map(({ x, z }) => [x, z]),
    [
      [1, 1],
      [1, 5],
      [3, 1],
      [3, 5],
      [5, 3],
      [5, 5],
    ],
  );
  assert.ok(placed.every(({ long, wide }) => long === 1.8 && wide === 0.15));
  const crosswise = lampPlaces({ lamps: { every: 2, size: [0.15, 3.4] } }, [
    [
      [0, 0],
      [0, 8],
      [4, 8],
      [4, 0],
    ],
  ]);
  assert.deepEqual(
    crosswise.map(({ x, z }) => [x, z]),
    [
      [1, 3],
      [3, 3],
    ],
  );
  assert.throws(() => lampPlaces({ lamps: { every: 2, size: [1, 0] } }, room.parts), RangeError);
  const small = lampsOf({ ...ROOMS.foyer, lamps: { size: 0.18 } });
  assert.ok(Math.abs(meanAtTables(small) - meanAtTables(lampsOf(ROOMS.foyer))) < 1e-6);
});
