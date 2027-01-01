// The floor of rising rows goes on to the walls of whatever room they stand in: beside their ends, bent or straight, and behind the last. Where a door lies there the way from it
// stays down, and a rail runs along what looks down on it.
import assert from 'node:assert/strict';
import test from 'node:test';

import { GB } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { DRESSINGS, dressRoom } from '../geometry/premises/room-dressing.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { floorOfHall } from '../geometry/premises/hall-in-room.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { rowCuts, rowsPlan } from '../geometry/props/raised-rows.js';
import { rowsToWalls, wallFloor, waysRound } from '../geometry/props/rows-to-walls.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { tieredHall } from '../geometry/rooms/tiered-hall.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { fallsIn } from './falls-in.js';

const STRAIGHT = { wide: 10, rows: 8, deep: 0.95, rise: 0.3, aisles: [[-1, 2.2], [1, 2.2]] }, // prettier-ignore
  BENT = { wide: 8, rows: 6, deep: 0.96, rise: 0.15, radius: 14, aisles: [[0, 1.2]] },
  // a room whose back corners are cut, as two convex pieces
  ROOM = [
    [[-6.4, 3], [6.4, 3], [6.4, -6], [-6.4, -6]],
    [[-6.4, -6], [6.4, -6], [4.6, -9], [-4.6, -9]],
  ], // prettier-ignore
  inRoom = (x, z) => ROOM.some(part => insidePolygon(part, x, z)),
  near = (a, b, off = 1e-6) => Math.abs(a - b) < off;

function* places() {
  for (let x = -6.35; x < 6.4; x += 0.171) for (let z = -8.95; z < 3; z += 0.137) if (inRoom(x, z)) yield [x, z];
}

for (const [name, rows] of Object.entries({ straight: STRAIGHT, bent: BENT })) {
  test(`${name} rows: one piece of floor lies at each place beside and behind them, at the height one walks there`, () => {
    const { terraces, edges, heightAt } = rowsToWalls(rows, { walls: ROOM }),
      own = rowsPlan(rows),
      top = (rows.rows - 1) * rows.rise;
    assert.deepEqual(edges, [], 'no drop is left');
    let beside = 0;
    for (const [x, z] of places()) {
      const here = terraces.filter(({ points }) => insidePolygon(points, x, z)),
        high = heightAt(x, z),
        onRows = own.heightAt(x, z);
      assert.ok(here.length < 2, `two pieces at ${x}, ${z}`);
      if (here.length) {
        assert.ok(near(here[0].high, high), `${x}, ${z}: drawn ${here[0].high}, walked ${high}`);
        // (a bent row is drawn as flat pieces, a hair within its round)
        if (onRows) assert.ok(near(onRows, high, rows.rise + 1e-6) && rows.radius);
        else beside++;
      } else assert.ok(near(high, onRows, rows.radius ? rows.rise + 1e-6 : 1e-6), `a hole at ${x}, ${z}`);
      assert.ok(high <= top + 1e-9);
    }
    assert.ok(beside > 300);
    for (const { points } of terraces) {
      assert.ok(polygonArea(points) > 0);
      for (const [x, z] of points) assert.ok(Math.abs(x) < 6.4001 && z > -9.0001, 'within the walls');
    }
  });

  test(`${name} rows: the way from a door stays down, and all that looks down on it more than 0.4 m has a rail`, () => {
    for (const ways of [{ open: [3, 0] }, { open: [0, Infinity] }, { open: [99, 2] }, { behind: false }]) {
      const { edges, heightAt } = rowsToWalls(rows, { walls: ROOM, ...ways }),
        railed = (x, z) =>
          edges.some(line =>
            line.slice(1).some(([bx, , bz], i) => {
              const [ax, , az] = line[i],
                long = Math.hypot(bx - ax, bz - az) || 1,
                along = Math.max(0, Math.min(long, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
              return Math.hypot(x - ax - ((bx - ax) / long) * along, z - az - ((bz - az) / long) * along) < 0.12;
            }),
          );
      let drops = 0;
      for (const [x, z] of places())
        for (const [dx, dz] of [
          [0.1, 0],
          [0, 0.1],
        ]) {
          if (!inRoom(x + dx, z + dz) || Math.abs(heightAt(x, z) - heightAt(x + dx, z + dz)) <= 0.45) continue;
          drops++;
          assert.ok(railed(x + dx / 2, z + dz / 2), `${JSON.stringify(ways)}: no rail at ${x}, ${z}`);
        }
      assert.ok(drops > 5, 'there is something to fall from');
    }
  });
}

test('which ways stay down is read from the doors', () => {
  const at = door => waysRound(STRAIGHT, [{ wide: 1, across: false, ...door }]);
  assert.deepEqual(at({ x: 6, z: 1.5 }), { open: [0, 0], behind: true }, 'one before the first row bars nothing');
  assert.deepEqual(at({ x: -3, z: 3, across: true }), { open: [0, 0], behind: true }, 'nor does one in the wall before them');
  const { open, behind } = at({ x: -6.4, z: -3 });
  assert.ok(behind && open[1] === 0 && open[0] > 3.5 && open[0] < 4.2);
  assert.equal(at({ x: 0, z: -9, across: true }).behind, false, 'one behind them needs a way round');
  assert.deepEqual(at({ x: 6, z: -9, across: true }), { open: [0, Infinity], behind: true }, 'one behind an end only that past it');
});

test('its faces are drawn: tops that look up, fronts that look to the stage, rails only at a drop', () => {
  const area = o => {
    const into = { stone: new GB(), trim: new GB() },
      { bars } = wallFloor(into, { ...STRAIGHT, walls: ROOM, ...o }),
      { pos, nor, idx } = arraysOf(into.stone);
    let flat = 0;
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(axis => pos[idx[i + k] * 3 + axis])),
        up = ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2,
        ny = nor[idx[i] * 3 + 1];
      if (Math.abs(ny) > 0.9) {
        assert.ok(up > -1e-9, 'a top is seen from above');
        flat += up;
      } else assert.ok(nor[idx[i] * 3 + 2] > 0.6, 'a front looks to the stage');
    }
    return { flat, bars: bars.length, iron: into.trim.count };
  };
  const whole = area({}),
    whereRows = 10 * 7.6,
    // the room behind the first row's front, without the rows, whose first lies on the floor itself
    room = 12.8 * 6 + ((12.8 + 9.2) / 2) * 3 - whereRows - 2 * 1.4 * 0.475;
  assert.ok(Math.abs(whole.flat - room) < 0.02, `${whole.flat} of ${room} square metres`);
  assert.equal(whole.bars + whole.iron, 0);
  assert.ok(area({ open: [3, 0] }).bars > 1);
});

// The corners and triangles of a builder, however it keeps them.
function arraysOf(builder) {
  const geometry = builder.build(),
    pos = geometry.attributes.position.array,
    nor = geometry.attributes.normal.array;
  return { pos, nor, idx: geometry.index ? geometry.index.array : Array.from({ length: pos.length / 3 }, (_, i) => i) };
}

test('a strip runs along each edge, and the rest is the floor', () => {
  const into = { stone: new GB(), trim: new GB() };
  wallFloor(into, { ...STRAIGHT, walls: ROOM, floor: 0xff0000, riser: 0xff0000, edge: 0x0000ff });
  const { position, color } = into.stone.parts(false),
    blue = [];
  color.forEach((value, i) => i % 3 === 2 && value > 0.5 && blue.push(position[i]));
  assert.ok(blue.length > 20, 'there are strips');
  for (const z of blue)
    assert.ok(
      near(Math.min(...Array.from({ length: 17 }, (_, i) => Math.abs(-z - i * 0.475)).concat(Math.abs(-z - i04(z)))), 0, 1e-4),
      `a strip at ${z}`,
    );
});

// Where the strip that a place lies on ends, as far behind the front.
const i04 = z => Math.floor((-z + 1e-6) / 0.475) * 0.475 + 0.04;

test('the back of a bent row is met where it is drawn', () => {
  const cuts = rowCuts(BENT, 5);
  assert.equal(cuts[0], -1);
  assert.ok(near(cuts.at(-1), 1) && cuts.length > 10);
  assert.ok(cuts.every((cut, i) => !i || cut > cuts[i - 1]));
  assert.deepEqual(rowCuts({ ...STRAIGHT, aisles: [] }, 2), [-1, 1]);
});

const house = (hall, door, window) => ({
  name: 'The school',
  outline: [[0, 0], [0, 15], [18, 15], [18, 0]], // prettier-ignore
  front: { windows: window ? { width: 1.6, sill: 0.9, head: 2.6, every: 3 } : { width: 0 } },
  storeys: [
    {
      height: 6,
      rooms: {
        cut: 'x',
        at: [12.6],
        parts: [
          {
            name: 'hall',
            serves: 'lectureRoom',
            hall: { yaw: Math.PI, foot: [6.3, 1.6], rows: 9, ...hall },
            doors: [{ to: 'way', at: [12.6, door] }],
          },
          { name: 'way', doors: [{ at: [15, 15], wide: 1.6 }] },
        ],
      },
    },
  ],
});

test('in a house nobody falls beside the rows, wherever the door lies; left free, they would', () => {
  for (const kind of ['lectureRows', 'auditorium'])
    for (const door of [2, 7.5, 13.5]) {
      const hall = { kind, wide: 8, radius: kind === 'auditorium' ? 12 : 0 };
      assert.deepEqual(fallsIn(readBuilding(house(hall, door))).falls, [], `${kind}, door at ${door}`);
    }
  assert.ok(fallsIn(readBuilding(house({ wide: 8, toWalls: false }, 2))).falls.length > 5);
});

test('a radiator hangs over the floor that has risen before its window, or is left out', () => {
  const building = readBuilding(house({ wide: 8, rise: 0.12 }, 2, true)),
    room = building.rooms.find(({ name }) => name === 'hall'),
    within = buildCell(building, building.cells[0]).floors.get(room.id),
    floors = fitRoom(building, room, within).solids.filter(({ floor }) => floor),
    floorAt = (x, z) => Math.max(0, ...floors.filter(({ points }) => insidePolygon(points, x, z)).map(({ y1 }) => y1)),
    hung = high => dressRoom(building, room, within, { rules: DRESSINGS.today.filter(({ thing }) => thing === 'radiator'), floorAt: high }),
    [level, risen] = [hung(), hung(floorAt)];
  assert.ok(floorAt(0.6, 12) > 0.5);
  assert.ok(level.length > 2 && level.every(({ y }) => y === 0));
  assert.ok(
    risen.length > 1 && risen.length < level.length,
    `${risen.length} of ${level.length}: where the floor is near the sill there is none`,
  );
  for (const { x, y, z, yaw } of risen)
    assert.ok(y >= floorAt(x + Math.sin(yaw) * 0.4, z + Math.cos(yaw) * 0.4) - 1e-9, `at ${x}, ${z} it hangs ${y}`);
  assert.ok(risen.some(({ y }) => y > 0.1));
});

test('a hall without a room round it, or with rows open underneath, is laid as before', () => {
  for (const o of [{}, { kind: 'openStand', round: { walls: ROOM } }, { kind: 'grandstand', round: { walls: ROOM } }]) {
    const hall = tieredHall(startRoom('hall', { x: 0, z: 0 }), { rows: 5, wide: 8, boards: null, ...o });
    assert.deepEqual(hall.terraces, []);
    assert.equal(hall.heightAt(5.5, -3), 0);
  }
  const { heightAt, rowsAt, terraces } = tieredHall(startRoom('hall', { x: 0, z: 0 }), {
    rows: 5,
    wide: 8,
    boards: null,
    round: { walls: ROOM },
  });
  assert.ok(terraces.length > 5 && heightAt(5.5, -3) > 0.5 && rowsAt(5.5, -3) === 0);
  const room = startRoom('hall', { x: 0, z: 0 });
  tieredHall(room, { rows: 5, wide: 8, boards: null, round: { walls: ROOM } });
  assert.equal(room.occluders.length, 0, 'the rows shade the floor beside them as if they stood on it');
});

test('a stage meets its landing exactly, even off centre in a turned hall', () => {
  const hall = tieredHall(startRoom('hall', { x: 0, z: 0 }), {
      x: 1,
      rows: 3,
      wide: 8,
      gap: 2,
      stage: { wide: 4.4, deep: 2.64, high: 0.5 },
      boards: null,
    }),
    floors = floorOfHall(hall, [-6, 6, -4, 5], { x: 9, y: 2, z: 8, yaw: Math.PI / 2 }),
    onStage = (x, z) => floors.some(part => part.y1 === 2.5 && insidePolygon(part.points, 9 + z, 8 - x));
  for (const x of [-1.19, 1, 3.19]) {
    assert.ok(onStage(x, 2.01) && onStage(x, 4.63));
    assert.ok(!onStage(x, 1.99) && !onStage(x, 4.65));
  }
  assert.ok(!onStage(-1.21, 3) && !onStage(3.21, 3));
  assert.equal(hall.heightAt(1, 3), 0.5);
  assert.equal(hall.rowsAt(1, 3), 0);
});
