/** What people leave in a house and wear of it: things on its seats, coats, umbrellas, worn ways, and what keeps clear of its windows. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { offWalls } from '../geometry/premises/off-walls.js';
import { leftAtSeats } from '../geometry/premises/room-dressing.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { walkedLines } from '../geometry/premises/walked-lines.js';
import { LEFT } from '../geometry/props/left-kinds.js';
import { SHEET_SHOWS } from '../geometry/props/drawn-sheet.js';
import { shellSeat } from '../geometry/props/tube-parts.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { wornWays } from '../rendering/shadows/foot-shades.js';

const bare = () => startRoom('room', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS }),
  hall = more =>
    readBuilding({
      ...{ name: 'hall', outline: [[0, 0], [0, 8], [12, 8], [12, 0]] }, // prettier-ignore
      storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }, { at: [0, 3] }, { at: [12, 5] }], ...more } }], // prettier-ignore
    }),
  floorOf = building => buildCell(building, building.cells[0]).floors.get(building.rooms[0].id);

test('the corners of a moulded shell are round: its top edge is short, and its middle the highest', () => {
  const { B } = bare();
  shellSeat(B, { wide: 0.5, deep: 0.46, tall: 0.42 });
  const { positions, count } = B.polished,
    points = Array.from({ length: count / 3 }, (_, i) => [...positions.slice(i * 3, i * 3 + 3)]),
    top = Math.max(...points.map(([, y]) => y)),
    broadAt = y => Math.max(...points.filter(point => Math.abs(point[1] - y) < 0.03).map(([x]) => Math.abs(x)));
  assert.ok(broadAt(top) < 0.23, `${broadAt(top)} m to the side at its top`);
  assert.ok(broadAt(top - 0.15) > 0.23);
  // no horns: its corners lie well under the middle of its top edge
  const corners = points.filter(([x, y]) => Math.abs(x) > 0.225 && y > top - 0.2);
  assert.ok(corners.length && Math.max(...corners.map(([, y]) => y)) < top - 0.02);
});

test('nothing higher than a sill is set before a window by the use of a room', () => {
  const low = [{ x: 0, z: -2.3, hx: 3, hz: 0.5, under: 1 }],
    use = [
      { thing: 'bookcase', against: 'back', along: 0.5 },
      { thing: 'tubeTable', against: 'back', along: 0.5 },
    ],
    stood = more => furnishRoom(bare(), use, { wide: 6, deep: 5, ...more }).placed,
    behind = placed => placed.filter(({ z }) => z < -1.8).map(({ thing }) => thing);
  assert.ok(behind(stood({})).includes('bookcase'));
  assert.deepEqual(behind(stood({ low })), ['tubeTable']);
  assert.ok(
    stood({ low }).some(({ thing }) => thing === 'bookcase'),
    'what a room is for goes to another wall',
  );
});

test('what is too tall for a window goes to the next wall of its list, and is told as tall as it is built', () => {
  const low = [{ x: 0, z: -2.3, hx: 3, hz: 0.6, under: 1.1 }],
    [{ thing, x, yaw }] = furnishRoom(bare(), [{ thing: 'fumeCupboard', against: ['back', 'right'], along: 0.5 }], { wide: 6, deep: 5, low }).placed; // prettier-ignore
  assert.equal(thing, 'fumeCupboard');
  assert.ok(x > 2 && Math.abs(yaw + Math.PI / 2) < 0.01, 'its back is at the right wall');
  const after = furnishRoom(bare(), [{ thing: 'tubeTable' }, { thing: 'fumeCupboard', against: 'back' }], { wide: 6, deep: 5, low }).placed;
  assert.ok(!after.some(row => row.thing === 'fumeCupboard'), 'what comes after the first is left out');
});

test('a washroom has its closets at a wall without windows, and a use says what it needs and has no place for', () => {
  const low = [{ x: 0, z: -2.3, hx: 3, hz: 0.6, under: 1.1 }],
    washroom = furnishRoom(bare(), 'washroom', { wide: 6, deep: 5, low });
  assert.ok(washroom.placed.some(({ thing }) => thing === 'cubicles'));
  assert.deepEqual(washroom.missing, []);
  for (const { thing, joints } of washroom.placed.filter(({ thing }) => ['handDryer', 'towelBox'].includes(thing))) {
    const y = joints.box.mouth.at.elements[13];
    assert.ok(y > 1 && y < 1.2, `${thing} gives at ${y} m`);
  }
  const allRound = [
    ...low,
    { ...low[0], z: 2.3 },
    { x: -2.8, z: 0, hx: 0.6, hz: 2.5, under: 1.1 },
    { x: 2.8, z: 0, hx: 0.6, hz: 2.5, under: 1.1 },
  ];
  assert.deepEqual(
    furnishRoom(bare(), [{ thing: 'cubicles', against: 'back', needed: true }], { wide: 6, deep: 5, low: allRound }).missing,
    ['cubicles'],
  );
});

test('a bench a plan has put into a wall stands before it', () => {
  const seatAt = z => {
    const building = hall({ things: [{ thing: 'beamSeats', places: [[3, z, 0]] }] }); // its back to the wall along z = 0
    return fitRoom(building, building.rooms[0], floorOf(building)).seats[0].z;
  };
  assert.ok(seatAt(0.3) > 0.5, `${seatAt(0.3)} m from the outside of the wall`);
  assert.ok(Math.abs(seatAt(0.3) - seatAt(0.4)) < 0.001);
  assert.ok(Math.abs(seatAt(2) - 2) < 0.02);
});

test('one sits on a stool as on a chair: at the height of its top, and once', () => {
  for (const [thing, high] of [
    ['highStool', 0.68],
    ['shellChair', 0.44],
  ]) {
    // prettier-ignore
    const room = { ...bare(), seats: [] };
    furnish(room, thing, { x: 1, z: 2 });
    assert.equal(room.seats.length, 1, thing);
    assert.ok(Math.abs(room.seats[0].y - high) < 0.06, `${thing}: ${room.seats[0].y}`);
  }
});

test('what stands out of doors, and what is built into a wall, stays where it is told', () => {
  const building = hall(),
    row = { thing: 'beamSeats', places: [[3, -4, 0]] };
  assert.equal(offWalls(building, { id: null, told: {} }, row), row);
  const built = { thing: 'piercedWall', bars: false, thick: 0.3, places: [[3, 0.3, 0]] }; // part of the house itself
  assert.equal(offWalls(building, building.rooms[0], built), built);
});

test('a blind throws no shade on the wall it hangs before, a cupboard does', () => {
  const shaded = thing => {
    const room = bare();
    furnish(room, thing, { y: thing === 'windowBlind' ? 2 : 0 });
    return room.occluders.length;
  };
  assert.equal(shaded('windowBlind'), 0);
  assert.ok(shaded('bookcase') > 0);
});

test('a bag on a seat takes it, a jacket over its back does not, and the same seed leaves the same things', () => {
  const [room] = hall().rooms,
    seats = Array.from({ length: 40 }, (_, i) => ({ thing: i % 2 ? 'beamSeats' : 'shellChair', x: i, y: 0.44, z: 0, yaw: 0 })),
    rules = [
      { thing: 'dayPack', at: 'seat', of: ['beamSeats'], chance: 0.5, oneOf: { color: [1, 2] } },
      { thing: 'coatOver', at: 'seat', of: ['shellChair'], over: true, chance: 0.5 },
      { thing: 'extinguisher', at: 'wall' },
    ],
    left = leftAtSeats(room, seats, { rules, seed: 4 });
  assert.ok(left.length > 10 && left.length < 30);
  for (const { thing, seat, takes, told } of left) {
    assert.equal(thing, seat % 2 ? 'dayPack' : 'coatOver');
    assert.equal(takes, thing === 'dayPack');
    if (takes) assert.ok([1, 2].includes(told.color));
  }
  assert.deepEqual(leftAtSeats(room, seats, { rules, seed: 4 }), left);
});

test('who comes to a room finds no seat where a bag lies', () => {
  const seatsWith = chance => {
    const building = hall({
      dressing: [{ thing: 'dayPack', at: 'seat', chance }],
      things: [{ thing: 'beamSeats', count: 4, places: [[6, 1, 0]] }],
    });
    return fitRoom(building, building.rooms[0], floorOf(building)).seats.length;
  };
  assert.equal(seatsWith(0), 4);
  assert.equal(seatsWith(1), 0);
});

test('worn ways lead from door to door, lie on the floor and look up', () => {
  const building = hall(),
    within = floorOf(building),
    lines = walkedLines(building, building.rooms[0], within);
  assert.equal(lines.length, 3);
  for (const { points } of lines) for (const point of points) assert.ok(within.some(part => insidePolygon(part, ...point)));
  const { attributes, index } = wornWays(lines, { floor: 0, dark: 0.2 }),
    at = i => [0, 2].map(axis => attributes.position.array[index.array[i] * 3 + axis]);
  for (let i = 0; i < index.count; i += 3) {
    const [[ax, az], [bx, bz], [cx, cz]] = [at(i), at(i + 1), at(i + 2)];
    assert.ok((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0, 'a face looks down');
  }
  assert.ok(Math.max(...attributes.color.array) <= 0.2);
  assert.equal(wornWays([]), null);
});

test('every thing people leave can be built at every distance, and a sheet can show who teaches when', () => {
  for (const thing of Object.keys(LEFT))
    for (const detail of [0, 1, 2]) {
      const room = startRoom('room', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS, detail });
      furnish(room, thing, { seed: 3 });
      assert.ok(
        Object.values(room.B).some(({ count }) => count > 0),
        `${thing} at ${detail}`,
      );
    }
  assert.ok(SHEET_SHOWS.includes('timetable'));
});
test('a carrying grip goes through the chair back at every distance with a solid rim above it', () => {
  const colours = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const hues = new Set();
    for (const detail of [0, 1, 2]) {
      const { B } = bare();
      shellSeat(B, { seed, detail, grip: true, shell: [0x292933, 0xe6e7db] });
      const { positions, colours: paint, indexed } = B.polished,
        back = [];
      hues.add(paint[0]);
      for (const { corners } of indexed)
        for (let i = 0; i < corners.length; i += 3) {
          const points = [0, 1, 2].map(k => corners[i + k] * 3);
          if (!points.some(k => positions[k] < 0) || !points.some(k => positions[k] >= 0)) continue;
          back.push(points.map(k => positions[k + 1]));
        }
      const across = y => back.some(row => Math.min(...row) < y && y < Math.max(...row));
      assert.ok(!across(0.28) && across(0.2) && across(0.35));
    }
    assert.equal(hues.size, 1);
    colours.add(...hues);
  }
  assert.equal(colours.size, 2);
});
