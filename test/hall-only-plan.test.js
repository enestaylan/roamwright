/** A house of which only the hall is walked into, the places before doors, and furniture set down in groups. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { doorsOut, leadsOn, placeBefore } from '../geometry/premises/doors-out.js';
import { hallOnlyPlan } from '../geometry/premises/hall-only-plan.js';
import { coffeeHouse, facingSeats, lounge, placesOnArc, porterDesk, seatedRound, studyTables } from '../geometry/rooms/furniture-groups.js';
import { THINGS } from '../geometry/props/thing-kinds.js';

const OUTLINE = [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
  house = more =>
    hallOnlyPlan({
      ...{ name: 'laboratory', at: [30, -12], y: 2, outline: OUTLINE, storeys: [4.2, { height: 3.6 }] },
      ...{ hall: [6, null, 12, 5], door: { at: [9, 0], wide: 1.8, leaves: 2 } },
      ...more,
    });

test('one comes into the hall and no further, and every other room is there', () => {
  const { rooms, doors } = readBuilding(house());
  assert.deepEqual(rooms.map(({ name }) => name).sort(), ['east', 'hall', 'rooms', 'south', 'west']);
  const outer = doors.filter(({ isOuter }) => isOuter);
  assert.equal(outer.length, 1);
  assert.ok(!outer[0].barred);
  assert.ok(doors.filter(({ isOuter }) => !isOuter).every(({ barred }) => barred));
});

test('the land comes level to the open door of a house, wherever the house is turned', () => {
  const [{ points, y }, ...others] = doorsOut(house({ turn: Math.PI / 2 })).map(door => placeBefore(door));
  assert.equal(others.length, 0);
  assert.equal(y, 2);
  // the door [9, 0] of a house at [30, -12] turned a quarter: before it lies the west
  const middle = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
  assert.ok(Math.hypot(middle[0] - 28.7, middle[1] + 21) < 0.3, `${middle}`);
});

test('no place is made where a door leads on to a bridge, a deck or the house beside', () => {
  const alone = house(),
    before = [9, -1],
    over = { from: [9, 0], to: [9, -20], wide: 2 },
    neighbour = { ...house(), at: [30, -24.1] };
  assert.equal(leadsOn(alone, before, [alone]), false);
  assert.equal(leadsOn({ ...alone, around: { bridges: [over] } }, before, [{ ...alone, around: { bridges: [over] } }]), true);
  assert.equal(leadsOn({ ...alone, around: { decks: [{ outline: [[6, 0], [12, 0], [12, -4], [6, -4]] }] } }, before, []), true); // prettier-ignore
  assert.equal(leadsOn(alone, before, [alone, neighbour]), true);
  assert.equal(doorsOut(alone, { houses: [alone, neighbour] }).length, 0);
});

test('every chair round a table faces it', () => {
  const { places } = seatedRound('shellChair', [3, 5], 4, 1);
  for (const [x, z, yaw] of places) assert.ok(Math.hypot(x + Math.sin(yaw) - 3, z + Math.cos(yaw) - 5) < 1e-9);
});

test('facing seats pair up at each station of each table', () => {
  const desks = [
    [3, 5],
    [7, 9],
  ];
  const places = facingSeats(desks, [-0.5, 0, 0.5], 1);
  assert.equal(places.length, 12);
  for (const [i, [x, z]] of desks.entries()) {
    for (const [j, dx] of [-0.5, 0, 0.5].entries()) {
      const first = 6 * i + 2 * j;
      assert.deepEqual(places.slice(first, first + 2), [
        [x + dx, z - 1, 0],
        [x + dx, z + 1, Math.PI],
      ]);
    }
  }
});

test('chairs turn with their table, and places on an arc keep to it', () => {
  const [first, second] = facingSeats([[2, 3, Math.PI / 2]], [0.5], 1);
  // the long edge now runs along z, so the chairs stand to either side of it along x
  for (const [seat, x] of [
    [first, 1],
    [second, 3],
  ]) {
    assert.ok(Math.abs(seat[0] - x) < 1e-9 && Math.abs(seat[1] - 2.5) < 1e-9);
    assert.ok(Math.abs(seat[0] + Math.sin(seat[2]) - 2) < 1e-9, 'it looks at the table');
  }
  const arc = { at: [1, 2], radius: 5, from: 0, to: Math.PI, many: 4 };
  for (const [x, z, yaw] of placesOnArc(arc)) {
    assert.ok(Math.abs(Math.hypot(x - 1, z - 2) - 5) < 1e-9);
    assert.ok(Math.abs(Math.sin(yaw) * 5 - (x - 1)) < 1e-9 && Math.abs(Math.cos(yaw) * 5 - (z - 2)) < 1e-9, 'it looks outwards');
  }
  assert.ok(Math.abs(placesOnArc({ ...arc, many: 1 })[0][0] - 1) < 1e-9, 'one place stands in the middle of the arc');
});

test('a porter’s desk turns with all that is on it, and each group is made of known things', () => {
  const [plain, turned] = [porterDesk([0, 0, 0]), porterDesk([0, 0, Math.PI / 2])];
  plain.forEach(({ places: [[x, z]] }, i) => {
    const [u, v] = turned[i].places[0];
    assert.ok(Math.hypot(u - z, v + x) < 1e-9, plain[i].thing);
  });

  for (const { thing } of [...plain, ...studyTables(1, [0, 0]), ...lounge(1, [0, 0]), ...coffeeHouse({ chairs: [1] })])
    assert.ok(THINGS[thing], thing);
});
