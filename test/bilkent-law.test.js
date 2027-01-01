import assert from 'node:assert/strict';
import test from 'node:test';
import plan, { around } from '../examples/bilkent/buildings/b.js';
import { ceilingOf } from '../geometry/premises/plan-rooms.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { EYE, goTo, visit } from './visit-building.js';

const { actor, building, field } = visit(plan, around);

// Follow the aisles from the corridor on foot, then turn and retrace the same route.
function thereAndBack(actor, route) {
  const { player } = actor,
    [[startX, startZ, floor]] = route;
  actor.place(startX, startZ, 0);
  player.y = EYE + floor;
  for (const [x, z, y] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    assert.ok(goTo(actor, [x, z], { seconds: 10 }), `heading to ${x}, ${z} stopped at ${player.x}, ${player.y - EYE}, ${player.z}`);
    if (y !== undefined) assert.ok(Math.abs(player.y - EYE - y) < 0.06, `at ${x}, ${z} expected floor ${y}, reached ${player.y - EYE}`);
  }
}

test('Law’s steep hall joins both corridors by the stage and the central aisle', () => {
  thereAndBack(actor, [
    [-32.25, -23.9, -3.4],
    [-32.25, -26],
    [-32.25, -30.16],
    [-30.85, -30.16, -3.25],
    [-44.7, -30.16, 0],
    [-44.7, -26.05],
    [-47.3, -26.05],
    [-47.3, -23.9, 0],
  ]);
});

test('Z03 has a level way to the boards and a side aisle to the last desk', () => {
  thereAndBack(actor, [
    [-21.7, -23.9, 0],
    [-21.7, -26, 0],
    [-21.7, -29.35, 0],
    [-21.7, -25.9],
    [-28.15, -25.9, 0.75],
  ]);
});

test('the short desk rows and the chairs at the windows face the board and stand on each of the six levels', () => {
  const room = building.rooms.find(each => each.name === 'Z03'),
    cell = building.cells.find(each => each.rooms.includes(room)),
    within = buildCell(building, cell).floors.get(room.id),
    { seats, fits } = fitRoom(building, room, within, { detail: 2, isMarked: true }),
    marks = fits.flatMap(({ marks }) => marks.map(({ name }) => name)),
    levels = new Set();
  for (const thing of ['curtain', 'pegRail', 'slidingBoards', 'hungProjector']) assert.ok(marks.includes(thing), thing);
  assert.equal(seats.filter(({ thing }) => thing === 'tabletChair').length, 6);
  for (const { x, y, z, yaw, thing } of seats) {
    const floor = field.ground(x, z, y);
    assert.ok(Math.abs(y - floor - 0.44) < 0.015, `${thing} at ${x}, ${z} sits at ${y} over ${floor}`);
    assert.ok(Math.sin(yaw) > 0.99);
    assert.ok(ceilingOf(room) - floor > 2.5);
    levels.add(Math.round(floor * 100));
  }
  assert.deepEqual(
    [...levels].sort((a, b) => a - b),
    [0, 15, 30, 45, 60, 75],
  );
});

test('the gallery door leads between the café tables, under the arch to the counter and down the stair to the pastry hall', () => {
  thereAndBack(actor, [
    [-2.85, -20.625, 0],
    [1.25, -20.625, 0],
    [1.25, -15.08, 0],
    [1.25, -16.28],
    [5, -16.28, 0],
    [5, -23.9, -3.4],
    [3, -23.98, -3.4],
    [2.32, -25.95, -3.4],
  ]);
});
