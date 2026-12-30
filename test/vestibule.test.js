/** A passage stays clear under its roof, with the glass and the leaves solid on either side. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { vestibuleSides } from '../geometry/props/vestibule-sides.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

test('the returns take a pair of doors, a single door or an open passage', () => {
  for (const [options, count, lights] of [
    [{}, 2, 2],
    [{ wide: 2, way: 1, leaves: 1, deep: 1.6 }, 1, 2],
    [{ wide: 5, deep: 6, leaves: 0, skirting: 0 }, 0, 0],
  ]) {
    const { walls, leaves, lights: fixed, way } = vestibuleSides(new GB(), options);
    assert.equal(walls.length, 2);
    assert.equal(leaves.length, count);
    assert.equal(fixed.length, lights);
    assert.equal(way.wide, options.way ?? (count ? 1.9 : 5 - 0.42));
  }
  assert.throws(() => vestibuleSides(new GB(), { wide: 2, way: 2 }), RangeError);
});

test('the canopy stops a flyer above the passage, the turned doors and fixed lights bar the sides', () => {
  const building = readBuilding({
    name: 'Hall',
    at: [0, 0],
    y: 0,
    outline: [
      [0, 0],
      [0, 10],
      [10, 10],
      [10, 0],
    ],
    storeys: [
      {
        height: 5,
        rooms: {
          name: 'hall',
          doors: [{ at: [0, 5], wide: 1.8, leaves: 2 }],
          things: [{ thing: 'windLobby', deep: 3, y: 0.1, way: 2, places: [[0.6, 5, Math.PI / 2]] }],
        },
      },
    ],
  });
  const cell = building.cells[0],
    { floors } = buildCell(building, cell),
    room = cell.rooms[0];
  for (const detail of [0, 1, 2]) {
    const { solids } = fitRoom(building, room, floors.get(room.id), { detail });
    const hit = (x, y, z) =>
      solids.some(
        ({ points, y0, y1 }) =>
          y >= y0 && y <= y1 && [x, z].every((v, i) => v >= Math.min(...points.map(p => p[i])) && v <= Math.max(...points.map(p => p[i]))),
      );
    for (let x = 0.2; x < 3.8; x += 0.1) for (const z of [4.1, 5, 5.9]) assert(!hit(x, 1.6, z));
    assert(!hit(1, 2.55, 5));
    assert(hit(1, 2.7, 5));
    assert(!hit(1, 2.85, 5));
    for (const sign of [-1, 1]) {
      assert(hit(1, 1, 5 + sign * 1.9), 'wall');
      assert(hit(3.5, 1, 5 + sign * 1.4), 'fixed light');
      assert(hit(3, 1, 5 + sign * 1), 'open leaf');
    }
  }
});

test('the fig grows from the soil and bars only the pot and trunk', () => {
  for (const detail of [0, 1, 2]) {
    const room = startRoom('hall', { x: 0, z: 0 }, { detail });
    const { saucer, pot, trunk, limbs, leaves } = furnish(room, 'weepingFig', { x: 2, z: 1, boughs: 12 });
    assert.equal(pot.wall.at.elements[13], saucer.inside.at.elements[13]);
    assert.equal(trunk.foot.at.elements[13], pot.surface.at.elements[13]);
    assert.equal(limbs.length, 12);
    assert.equal(leaves.length, 36);
    assert.equal(room.solid.length, 2);
    assert(room.solid.every(({ hx, hz }) => hx < 0.3 && hz < 0.3));
  }
});
