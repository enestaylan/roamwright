// The light of a room's own lamps: told by how bright its tables are, so that a small room, a long corridor and a high hall are alike.
import assert from 'node:assert/strict';
import test from 'node:test';

import { SURFACE } from '../geometry/builder/city-surface.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { lampPlaces } from '../geometry/premises/room-ceiling.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { bakeInteriorLightBuffers, lampsOnLevel } from '../math/light/interior-bake.js';
import { drawCell } from '../rendering/premises/drawn-cell.js';

const TABLE = 0.8; // metres over the floor

function lampsOf({ wide, deep, height, lamps, ceiling }) {
  const room = { name: 'room', doors: [{ at: [wide / 2, 0] }], ...(ceiling && { ceiling }), ...(lamps && { lamps }) },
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

test('a lamp told as round is a disc in a ring of metal, and gives the same light as a flat one', () => {
  const build = lamps => {
      const room = { name: 'room', doors: [{ at: [6, 0] }], lamps },
        building = readBuilding({ name: 'one room', outline: [[0, 0], [0, 9], [12, 9], [12, 0]], storeys: [{ height: 4, rooms: room }] }); // prettier-ignore
      return buildCell(building, building.cells[0]);
    },
    flat = build({ every: 3 }),
    round = build({ every: 3, size: 0.4, rim: { out: 0.035, deep: 0.03, colour: 0x4a4642 } });
  assert.throws(() => build({ every: 3, size: 0.2, rim: { out: 0.1, deep: 0.03, colour: 0x4a4642 } }), RangeError);
  assert.equal(round.lamps.length, flat.lamps.length);
  round.lamps.forEach((lamp, i) => assert.ok(Math.abs(lamp.power - flat.lamps[i].power) < 1e-6));
  assert.ok(round.faces.faces > flat.faces.faces, 'a disc and its ring have more sides than a box');
});

test('each lamp has glass at its own plan position below the suspended boards', () => {
  const ceiling = { high: 3.2, boards: { drop: 0.09 } };
  for (const fitting of [{ size: 0.22, rim: { out: 0.035, deep: 0.03, colour: 0x4a4642 } }, { size: 0.16 }, { size: [0.8, 0.2] }]) {
    const { faces, lamps, floor } = lampsOf({ wide: 9, deep: 6, height: 4, ceiling, lamps: { every: 3, ...fitting } });
    const seen = new Set();
    for (let i = 0; i < faces.faces * 4; i++) {
      if (faces.kind[i * 4] !== SURFACE.signal) continue;
      const [x, y, z] = faces.position.subarray(i * 3, i * 3 + 3);
      assert.ok(y < floor + ceiling.high - ceiling.boards.drop);
      const lamp = lamps.find(light => Math.hypot(light.x - x, light.z - z) < 0.5);
      assert.ok(lamp);
      seen.add(lamp);
    }
    assert.equal(lamps.length, 6);
    assert.equal(seen.size, lamps.length);
  }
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

test('a ceiling over rising rows lights the high desks without dimming the stage or the same room with a level floor', async () => {
  const outline = [
      [0, 0],
      [0, 18],
      [9, 18],
      [9, 0],
    ],
    building = readBuilding({
      name: 'Lecture theatre',
      outline,
      storeys: [
        { height: 3.4, rooms: { name: 'rows', hall: { rows: 11, rise: 0.34 }, doors: [{ at: [4, 0] }] } },
        { height: 3.4, rooms: { name: 'upper', over: 'rows' } },
      ],
    }),
    cell = building.cells[0],
    shell = buildCell(building, cell),
    original = structuredClone(shell.lamps),
    desk = { x: 4, y: 2, z: 13, power: 0.25, range: 2 },
    draw = async rise => {
      const solids = Array.from({ length: 11 }, (_, i) => {
          const z = 4 + i;
          return {
            points: [
              [0, z],
              [9, z],
              [9, z + 1],
              [0, z + 1],
            ],
            floor: true,
            y1: i * rise,
          };
        }),
        { light, ready, dispose } = drawCell({
          building,
          cell,
          shell: { ...shell, worn: [] },
          materials: {},
          furnisher: async () => ({ solids, lamps: [desk], meshes: [], goods: [], occluders: [] }),
          yieldFrame: async () => {},
        });
      await ready;
      dispose();
      assert.deepEqual(light.lamps.pop(), desk);
      return light.lamps;
    },
    mean = (lamps, z, y) => Array.from({ length: 7 }, (_, i) => lampsOnLevel(lamps, 1.5 + i, TABLE + y, z)).reduce((a, b) => a + b) / 7,
    raised = await draw(0.34),
    rear = mean(raised, 14.5, 3.4),
    front = mean(raised, 3, 0);
  assert.ok(rear > 0.65 && rear < 1.45, 'light at the back ' + rear);
  assert.ok(front > 0.85 * mean(original, 3, 0), 'light at the stage ' + front);
  assert.deepEqual(shell.lamps, original);
  assert.deepEqual(await draw(0), original);
  assert.deepEqual(await draw(0.08), original);
});
