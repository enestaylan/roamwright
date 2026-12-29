// What the buildings of the campus (examples/bilkent/buildings) say stands in their rooms is built and is seen: none of it is wholly inside a wall.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';

const FOLDER = new URL('../examples/bilkent/buildings/', import.meta.url),
  ALLOWED = { 'eb.js': 1 }; // a board in its entrance, till the file's own lane moves it

// Whether a corner of what is built lies in one of the floors.
function isSeen({ fits }, floors) {
  return fits.some(({ builders, matrix }) =>
    Object.values(builders)
      .filter(({ count }) => count)
      .some(builder => {
        const { array } = builder.build().applyMatrix4(matrix).attributes.position;
        for (let i = 0; i < array.length; i += 3) if (floors.some(part => insidePolygon(part, array[i], array[i + 2]))) return true;
        return false;
      }),
  );
}

for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
  const { default: told } = await import(new URL(file, FOLDER));
  for (const plan of [told].flat().filter(({ storeys }) => storeys))
    test(`${plan.name} (${file}): nothing hangs inside a wall`, () => {
      const building = readBuilding(plan),
        hidden = [];
      for (const cell of building.cells.filter(({ isSky }) => !isSky)) {
        const { floors } = buildCell(building, cell),
          all = [...floors.values()].flat();
        for (const room of cell.rooms)
          for (const { places = [], ...thing } of room.told.things ?? [])
            for (const place of places) {
              const told = { style: room.told.style, things: [{ ...thing, places: [place] }] };
              if (!isSeen(fitRoom(building, { ...room, told }, floors.get(room.id), { detail: 2 }), all))
                hidden.push(`${room.name}: ${thing.thing} at ${place}`);
            }
      }
      assert.ok(hidden.length <= (ALLOWED[file] ?? 0), hidden.join('\n'));
    });
}
