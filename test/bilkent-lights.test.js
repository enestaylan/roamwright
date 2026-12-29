// The light in the buildings of the campus: a lit room is seen through its glass from the street, so nothing in it may be so bright that it burns out to white
// and floods the picture round it.
import assert from 'node:assert/strict';
import test from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom, isFitted } from '../geometry/premises/room-fittings.js';
import { bakeInteriorLightBuffers } from '../math/light/interior-bake.js';

const BRIGHTEST = 5, // the light of its lamps on a wall right beside one, where 1 is a lit table; a room shows a third of it by day
  EVERY = 9; // of the corners of the walls, so many apart are tried

test('the brightest wall of a hall, with every lamp in it lit, does not burn out to white', () => {
  for (const plan of plans) {
    const building = readBuilding(plan),
      halls = building.cells.filter(cell => !cell.isSky && cell.rooms.some(({ told }) => !told.use && !told.serves && !told.hall));
    for (const cell of halls) {
      const { faces, floors, windows, lamps, occluders, bounds } = buildCell(building, cell),
        fitted = cell.rooms.filter(room => isFitted(building, room)).flatMap(room => fitRoom(building, room, floors.get(room.id)).lamps),
        corners = Array.from({ length: Math.floor((faces.faces * 4) / EVERY) }, (_, i) => i * EVERY),
        take = (list, wide, scale) => Float32Array.from(corners.flatMap(i => [0, 1, 2].map(k => list[i * wide + k] / scale))),
        { lamp } = bakeInteriorLightBuffers({ position: take(faces.position, 3, 1), normal: take(faces.normal, 4, 127), windows, lamps: [...lamps, ...fitted], occluders, bounds }); // prettier-ignore
      let most = 0;
      for (const value of lamp) most = Math.max(most, value);
      assert.ok(most <= BRIGHTEST, `${plan.name}, ${cell.rooms[0].name}: ${most}`);
    }
  }
});
