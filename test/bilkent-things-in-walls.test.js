// What the buildings of the campus (examples/bilkent/buildings) say stands in their rooms is built and is seen: none of it is wholly inside a wall; and what
// hangs has a wall behind it, or a beam or a screen that stands in the room, not a door, a window, glass or nothing at all.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { Box3 } from 'three';

import { GB } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { stretchesOf } from '../geometry/premises/inner-walls.js';
import { ceilingOf } from '../geometry/premises/plan-rooms.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { letterRow } from '../geometry/props/stroke-letters.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSight } from './seen-ground.js';

const FOLDER = new URL('../examples/bilkent/buildings/', import.meta.url),
  ALLOWED = { 'a-h-ma.js': 7, 'marmara.js': 2, 'sb.js': 1 }; // how many a file still has; may only fall
const HANGS = new Set([
    'extinguisher',
    'framedPicture',
    'hoseCabinet',
    'lightSwitch',
    'menuBoard',
    'noticeBoard',
    'roundSpeaker',
    'wallClock',
    'wallName',
    'wallScreen',
    'wallSocket',
  ]),
  OVER = 0.04, // metres it may reach over the edge of a door or a window
  BEFORE = 0.12, // metres from the wall that its back may be
  FILM = 0.03; // metres: letters no thicker than this are stuck on a pane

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

const spanOf = values => values.reduce(([low, high], value) => [Math.min(low, value), Math.max(high, value)], [Infinity, -Infinity]);

// Whether one of the room's walls stands right behind what is built, whole over all its breadth and height.
function isHeld(corners, stretches, onGlass) {
  const [low, high] = spanOf(corners.map(([, y]) => y));
  return stretches.some(({ frame, offset, u0, u1, holes, isSolid }) => {
    const [from, to] = spanOf(corners.map(([x, , z]) => (x - frame.x) * frame.ax + (z - frame.z) * frame.az)),
      outs = spanOf(corners.map(([x, , z]) => (x - frame.x) * frame.nx + (z - frame.z) * frame.nz - offset)),
      out = Math.min(...outs.map(Math.abs));
    if (!(isSolid || onGlass) || (out > BEFORE && outs[0] * outs[1] > 0) || to - from < outs[1] - outs[0] - 0.02) return false;
    if (from < u0 - OVER || to > u1 + OVER) return false;
    return !holes.some(hole => hole.u0 < to - OVER && hole.u1 > from + OVER && hole.v0 < high - OVER && hole.v1 > low + OVER);
  });
}

// The corners of each thing of a room that hangs on no wall.
const others = ({ told }, fitted, own) =>
  (told.things ?? [])
    .filter(({ thing }) => !HANGS.has(thing))
    .flatMap(({ places = [], ...thing }) => places.map(place => cornersOf({ fits: fitted([{ ...thing, places: [place] }]).slice(own) })))
    .filter(({ length }) => length);
// A thing's box as it hangs: along its breadth, up, and out from what it hangs on.
const boxAt = (corners, [, , yaw = 0]) => [
  spanOf(corners.map(([x, , z]) => x * Math.cos(yaw) - z * Math.sin(yaw))),
  spanOf(corners.map(([, y]) => y)),
  spanOf(corners.map(([x, , z]) => x * Math.sin(yaw) + z * Math.cos(yaw))),
];
// Whether something else that stands in the room is right behind it, whole over all its breadth and height: a screen, a beam under the ceiling.
const isBacked = (corners, others, place) => {
  const [wide, up, out] = boxAt(corners, place);
  return others.some(other => {
    const [ownWide, ownUp, ownOut] = boxAt(other, place);
    return (
      ownWide[0] < wide[0] + OVER && ownWide[1] > wide[1] - OVER && ownUp[0] < up[0] + OVER && ownUp[1] > up[1] - OVER &&
      ownOut[0] < out[0] && ownOut[1] > out[0] - BEFORE && ownOut[1] < out[1]
    ); // prettier-ignore
  });
};
const beamsOf = ({ y, ceiling, ...room }) =>
  (ceiling?.beams ?? []).flatMap(({ line, wide, deep, lattice }) =>
    lattice
      ? []
      : line.slice(1).map(([x1, z1], i) => {
          const [x0, z0] = line[i],
            long = Math.hypot(x1 - x0, z1 - z0),
            [nx, nz] = [(-(z1 - z0) / long) * (wide / 2), ((x1 - x0) / long) * (wide / 2)],
            top = y + ceilingOf({ ...room, ceiling });
          return [[x0, z0], [x1, z1]].flatMap(([x, z]) => [-1, 1].flatMap(side => [top - deep, top].map(high => [x + nx * side, high, z + nz * side]))); // prettier-ignore
        }),
  );

for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
  const { default: told } = await import(new URL(file, FOLDER));
  for (const plan of [told].flat().filter(({ storeys }) => storeys))
    test(`${plan.name} (${file}): nothing hangs inside a wall, nor where there is none`, () => {
      const building = readBuilding(plan),
        wrong = [],
        // what reaches out through a glass front hangs over the floor of the street
        storeyFloors = new Map();
      for (const cell of building.cells.filter(({ isSky }) => !isSky))
        for (const [id, parts] of buildCell(building, cell).floors) storeyFloors.set(building.rooms[id].y, [...(storeyFloors.get(building.rooms[id].y) ?? []), ...parts]); // prettier-ignore
      for (const cell of building.cells.filter(({ isSky }) => !isSky)) {
        const { floors } = buildCell(building, cell);
        for (const room of cell.rooms) {
          const stretches = stretchesOf(building, room),
            fitted = things =>
              fitRoom(building, { ...room, told: { style: room.told.style, dressing: null, things } }, floors.get(room.id), { detail: 2 })
                .fits, // by itself, without what every room is given
            own = fitted([]).length; // a moving walkway, the flights of a stair
          let standing = null;
          for (const { places = [], ...thing } of room.told.things ?? [])
            for (const place of places) {
              const fits = fitted([{ ...thing, places: [place] }]),
                built = { fits: fits.slice(own) };
              if (!isSeen(built, storeyFloors.get(room.y))) wrong.push(`${room.name}: ${thing.thing} at ${place} is inside a wall`);
              else if (
                HANGS.has(thing.thing) &&
                !isHeld(
                  cornersOf(built),
                  stretches,
                  file === MALL || (thing.thing === 'wallName' && (thing.letters?.out ?? thing.out) <= FILM),
                ) &&
                !isBacked(cornersOf(built), (standing ??= [...beamsOf(room), ...others(room, fitted, own)]), place)
              )
                wrong.push(`${room.name}: ${thing.thing} at ${place} has no wall behind it`);
            }
        }
      }
      assert.ok(wrong.length <= (ALLOWED[file] ?? 0), wrong.join('\n'));
    });
}

test('a name on the outside of a house of the campus ends before the wall it comes to', async () => {
  const STAND = 1.5; // metres before it
  let names = 0;
  for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
    const { default: plan, around } = await import(new URL(file, FOLDER));
    if (!plan?.outline) continue;
    const building = readBuilding(plan),
      { storeys, cells } = building,
      courts = cells.filter(({ isSky }) => isSky).flatMap(({ rooms }) => rooms.flatMap(({ parts }) => parts));
    let sight = null;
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
          names++;
          if (!insidePolygon(storey.outline, px, pz) || courts.some(court => insidePolygon(court, px, pz))) continue;
          // or it sits back in an opening, over a door, where whoever stands before it sees it
          if (!sight) {
            const { faces, painted } = buildOutside(building);
            sight = createSight();
            for (const part of [faces, painted]) sight.add(part.parts?.() ?? part, file);
          }
          const seen = sight.look(
            [px + STAND * Math.sin(yaw), y + row.high / 2, pz + STAND * Math.cos(yaw)],
            [-Math.sin(yaw), 0, -Math.cos(yaw)],
            STAND,
          );
          assert.ok(!seen, `${file}: "${row.text}" goes into the house at ${px.toFixed(2)}, ${pz.toFixed(2)}`);
        }
    }
  }
  assert.ok(names > 0);
});

test('the stage of a hall ends before the wall as it is built, or the wall would hide the boards that hang over it', async () => {
  const buried = [];
  for (const file of readdirSync(FOLDER)) {
    const { default: told } = await import(new URL(file, FOLDER));
    for (const plan of [told].flat().filter(({ storeys }) => storeys)) {
      const building = readBuilding({ ...plan, at: [0, 0], turn: 0, y: 0 }),
        halls = building.rooms.filter(room => room.told?.hall?.foot && !room.over),
        field = halls.length && createPrismField(buildingSolids(building));
      for (const { name, y, told: words } of halls) {
        const { foot, yaw = 0, stage } = words.hall,
          back = (stage?.deep ?? 2.6) / 2;
        if (!field.clear(foot[0] + back * Math.sin(yaw), foot[1] + back * Math.cos(yaw), y, 0)) buried.push(`${file} ${name}`);
      }
    }
  }
  assert.deepEqual(buried, []);
});
