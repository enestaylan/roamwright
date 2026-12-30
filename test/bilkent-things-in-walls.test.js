// What the buildings of the campus (examples/bilkent/buildings) say stands in their rooms is built and is seen: none of it is wholly inside a wall; and what
// hangs has a wall behind it, not a door, a window, glass or nothing at all.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { Box3 } from 'three';

import { GB } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { stretchesOf } from '../geometry/premises/inner-walls.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { letterRow } from '../geometry/props/stroke-letters.js';
import { insidePolygon } from '../math/plane/polygon.js';

const FOLDER = new URL('../examples/bilkent/buildings/', import.meta.url),
  ALLOWED = { 'a-h-ma.js': 7, 'marmara.js': 2, 'sb.js': 1 }; // how many a file still has; may only fall
const HANGS = new Set([
    'extinguisher',
    'framedPicture',
    'hoseCabinet',
    'lightSwitch',
    'menuBoard',
    'noticeBoard',
    'wallClock',
    'wallName',
    'wallScreen',
    'wallSocket',
  ]),
  OVER = 0.04, // metres it may reach over the edge of a door or a window
  BEFORE = 0.12; // metres from the wall that its back may be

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

// Every corner of what is built.
const cornersOf = ({ fits }) =>
  fits.flatMap(({ builders, matrix }) =>
    Object.values(builders)
      .filter(({ count }) => count)
      .flatMap(builder => {
        const { array } = builder.build().applyMatrix4(matrix).attributes.position;
        return Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]]);
      }),
  );

// (in a mall the shops' names and the posters are on the panes)
const MALL = 'center.js';

// Whether one of the room's walls stands right behind what is built, whole over all its breadth and height.
function isHeld(corners, stretches, onGlass) {
  const spanOf = values => values.reduce(([low, high], value) => [Math.min(low, value), Math.max(high, value)], [Infinity, -Infinity]),
    [low, high] = spanOf(corners.map(([, y]) => y));
  return stretches.some(({ frame, offset, u0, u1, holes, isSolid }) => {
    const [from, to] = spanOf(corners.map(([x, , z]) => (x - frame.x) * frame.ax + (z - frame.z) * frame.az)),
      outs = spanOf(corners.map(([x, , z]) => (x - frame.x) * frame.nx + (z - frame.z) * frame.nz - offset)),
      out = Math.min(...outs.map(Math.abs));
    if (!(isSolid || onGlass) || (out > BEFORE && outs[0] * outs[1] > 0) || to - from < outs[1] - outs[0] - 0.02) return false;
    if (from < u0 - OVER || to > u1 + OVER) return false;
    return !holes.some(hole => hole.u0 < to - OVER && hole.u1 > from + OVER && hole.v0 < high - OVER && hole.v1 > low + OVER);
  });
}

for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
  const { default: told } = await import(new URL(file, FOLDER));
  for (const plan of [told].flat().filter(({ storeys }) => storeys))
    test(`${plan.name} (${file}): nothing hangs inside a wall, nor where there is none`, () => {
      const building = readBuilding(plan),
        wrong = [];
      for (const cell of building.cells.filter(({ isSky }) => !isSky)) {
        const { floors } = buildCell(building, cell),
          all = [...floors.values()].flat();
        for (const room of cell.rooms) {
          const stretches = stretchesOf(building, room),
            fitted = things =>
              fitRoom(building, { ...room, told: { style: room.told.style, dressing: null, things } }, floors.get(room.id), { detail: 2 })
                .fits, // by itself, without what every room is given
            own = fitted([]).length; // a moving walkway, the flights of a stair
          for (const { places = [], ...thing } of room.told.things ?? [])
            for (const place of places) {
              const fits = fitted([{ ...thing, places: [place] }]),
                built = { fits: fits.slice(own) };
              if (!isSeen(built, all)) wrong.push(`${room.name}: ${thing.thing} at ${place} is inside a wall`);
              else if (HANGS.has(thing.thing) && !isHeld(cornersOf(built), stretches, file === MALL))
                wrong.push(`${room.name}: ${thing.thing} at ${place} has no wall behind it`);
            }
        }
      }
      assert.ok(wrong.length <= (ALLOWED[file] ?? 0), wrong.join('\n'));
    });
}

test('a name on the outside of a house of the campus ends before the wall it comes to', async () => {
  let names = 0;
  for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
    const { default: plan, around } = await import(new URL(file, FOLDER));
    if (!plan?.outline) continue;
    const { storeys, cells } = readBuilding(plan),
      courts = cells.filter(({ isSky }) => isSky).flatMap(({ rooms }) => rooms.flatMap(({ parts }) => parts));
    for (const { thing, places = [], letters, y, ...told } of around?.things ?? []) {
      if (thing !== 'wallName') continue;
      const row = { high: 0.3, ...told, ...letters },
        builder = new GB();
      letterRow(builder, row);
      // an upper storey may stand back from the ground's outline, or have a porch cut into it
      const storey = storeys.findLast(floor => floor.y <= (y ?? 0)) ?? storeys[0];
      const { min, max } = new Box3().setFromBufferAttribute(builder.build().attributes.position);
      for (const [x, z, yaw = 0] of places)
        for (const along of [min.x, max.x]) {
          const [px, pz] = [x + along * Math.cos(yaw) + 0.05 * Math.sin(yaw), z - along * Math.sin(yaw) + 0.05 * Math.cos(yaw)];
          assert.ok(
            !insidePolygon(storey.outline, px, pz) || courts.some(court => insidePolygon(court, px, pz)),
            `${file}: "${row.text}" goes into the house at ${px.toFixed(2)}, ${pz.toFixed(2)}`,
          );
          names++;
        }
    }
  }
  assert.ok(names > 0);
});
