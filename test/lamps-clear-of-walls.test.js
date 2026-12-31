// A flat lamp of no told size hangs whole under its ceiling: its casing goes into no slanting wall and no column, and no room stays dark for it.
import assert from 'node:assert/strict';
import test from 'node:test';

import { insidePolygon } from '../math/plane/polygon.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { ceilingParts, lampPlaces } from '../geometry/premises/room-ceiling.js';

const cornersOf = ({ x, z, long, wide }) => [-1, 1].flatMap(u => [-1, 1].map(w => [x + (u * long) / 2, z + (w * wide) / 2]));
const lampsOf = (outline, told = {}) => {
  const building = readBuilding({
      name: 'Bent house',
      outline,
      storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { every: 3.2 }, doors: [{ at: [2, 0], wide: 1 }], ...told } }],
    }),
    [room] = building.rooms,
    ceiling = ceilingParts(building, room);
  return { ceiling, lamps: lampPlaces(room, ceiling) };
};

test('the casing of a flat lamp goes into no wall, however the walls slant', () => {
  for (const outline of [
    [
      [0, 0],
      [3, 8],
      [7, 8],
      [4, 0],
    ],
    [
      [0, 0],
      [0, 9],
      [12, 3],
      [12, 0],
    ],
    [
      [0, 0],
      [2, 6],
      [3.4, 6],
      [1.4, 0],
    ],
  ]) {
    // prettier-ignore
    const { ceiling, lamps } = lampsOf(outline);
    assert.ok(lamps.length, 'a room without a lamp');
    for (const lamp of lamps)
      for (const [x, z] of cornersOf(lamp)) assert.ok(ceiling.some(part => insidePolygon(part, x, z)), `a lamp in the wall at ${x.toFixed(2)}, ${z.toFixed(2)}`); // prettier-ignore
  }
});

test('and in no column', () => {
  const at = [[1.6, 1.6], [4.8, 4.8]], // prettier-ignore
    { lamps } = lampsOf([[0, 0], [0, 9.6], [9.6, 9.6], [9.6, 0]], { columns: { at, wide: 0.5 } }); // prettier-ignore
  assert.ok(lamps.length >= 7);
  for (const lamp of lamps)
    for (const [x, z] of at) assert.ok(Math.abs(lamp.x - x) * 2 >= lamp.long + 0.5 || Math.abs(lamp.z - z) * 2 >= lamp.wide + 0.5);
});
