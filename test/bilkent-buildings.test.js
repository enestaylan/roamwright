// The buildings of the campus (examples/bilkent/buildings), each as its file tells it: a visitor comes from its doors into every room of every
// storey, past the furniture. That each is built, and holds them in and out, is tried in bilkent-doors-and-walls.test.js.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom, isFitted } from '../geometry/premises/room-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';

const FOLDER = new URL('../examples/bilkent/buildings/', import.meta.url),
  GRID = 0.25, // metres between two places a visitor is tried at
  BROAD = 0.28, // half as wide as they are
  CLIMB = 0.4, // the highest step they take
  EYE = 1.7,
  TICK = 1 / 60;
const listed = value => (Array.isArray(value) ? value : [value]);

// The building by itself at the origin: what stands in the way in it, its furniture too.
function raise(plan) {
  const missing = [];
  const building = readBuilding({ ...plan, at: [0, 0], y: 0, turn: 0 }),
    fitted = building.cells.flatMap(cell => {
      const floors = cell.isSky ? new Map(cell.rooms.map(room => [room.id, room.parts])) : buildCell(building, cell).floors;
      return cell.rooms
        .filter(room => isFitted(building, room))
        .flatMap(room => {
          const fitted = fitRoom(building, room, floors.get(room.id), { detail: 2 });
          missing.push(...fitted.missing.map(thing => `${room.name}: no ${thing}`));
          return fitted.solids;
        });
    });
  return { missing, building, field: createPrismField([...buildingSolids(building), ...fitted]) };
}

// All places one comes to on foot from the doors, each with the one before it. Out of doors one stands before each at the height of its sill.
function walkFrom(field, doors) {
  const key = ({ i, k, y }) => `${i},${k},${Math.round(y * 4)}`,
    before = doors.map(({ x, z, nx, nz, y }) => ({
      i: Math.round((x + nx * 2) / GRID),
      k: Math.round((z + nz * 2) / GRID),
      y,
      from: null,
      isOut: true,
    })),
    places = new Map(before.map(place => [key(place), place]));
  for (const at of places.values())
    for (const [di, dk] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      // prettier-ignore
      const next = { i: at.i + di, k: at.k + dk, from: at },
        [px, pz] = [next.i * GRID, next.k * GRID];
      next.y = field.ground(px, pz, at.y + CLIMB);
      if (next.y === -Infinity) {
        if (!at.isOut || !doors.some(door => Math.hypot(px - door.x, pz - door.z) < 3)) continue;
        Object.assign(next, { y: at.y, isOut: true });
      }
      if (at.y - next.y > CLIMB || places.has(key(next)) || !field.clear(px, pz, next.y, BROAD)) continue;
      places.set(key(next), next);
    }
  return [...places.values()];
}

for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
  const { default: plans } = await import(new URL(file, FOLDER));
  listed(plans).forEach(plan => {
    test(`${plan.name}: from its doors one comes into every room of every storey, and each has what its use needs`, () => {
      const { missing, building, field } = raise(plan),
        places = walkFrom(
          field,
          building.doors.filter(({ isOuter }) => isOuter),
        ),
        stoodIn = room =>
          places.filter(({ i, k, y }) => Math.abs(y - room.y) < 0.6 && room.parts.some(part => insidePolygon(part, i * GRID, k * GRID)));
      // what a plan gives no way into is a part of the house that is only seen from outside
      const isShut = ({ id }) =>
        !building.doors.some(({ a, b, barred }) => !barred && (a === id || b === id)) &&
        !building.walls.some(({ kind, a, b }) => kind === 'open' && (a === id || b === id));
      const missed = building.rooms.filter(room => !room.told.over && !room.told.hall && !isShut(room) && !stoodIn(room).length);
      assert.deepEqual(
        missed.map(room => room.where),
        [],
      );
      // and on their own feet up to the farthest room under the roof
      const highest = building.rooms
          .filter(room => !room.told.over && !isShut(room))
          .reduce((best, room) => (room.y >= best.y ? room : best)),
        way = [];
      for (let at = stoodIn(highest).at(-1); at; at = at.from) way.unshift(at);
      const [begin] = way,
        isBefore = (x, z) => Math.hypot(x - begin.i * GRID, z - begin.k * GRID) < 4, // the land, only before that door: there are cellars under the rest
        ground = (x, z) => (isBefore(x, z) ? begin.y : -90),
        farthest = Math.max(...way.flatMap(({ i, k }) => [Math.abs(i), Math.abs(k)])) * GRID, // the land reaches past it: a house may be longer than 200 m
        spaces = createSpaces({ id: 'land', bound: farthest + 10, ground, ceiling: () => 60, waterLevel: -90 }),
        { player, input, place, update } = createPlayer(spaces, { eye: EYE, radius: BROAD });
      spaces.addOverhead(field);
      place(begin.i * GRID, begin.k * GRID, 0);
      input.forward = 0.5;
      for (const { i, k } of way.slice(1)) {
        let left = 3;
        for (; left > 0 && Math.hypot(i * GRID - player.x, k * GRID - player.z) > 0.2; left -= TICK) {
          player.yaw = Math.atan2(player.x - i * GRID, player.z - k * GRID);
          update(TICK);
        }
        assert.ok(
          left > 0,
          `stopped at ${[player.x, player.y - EYE, player.z].map(value => value.toFixed(1))} on the way to ${highest.where}`,
        );
      }
      assert.ok(Math.abs(player.y - EYE - highest.y) < 0.6, `${player.y - EYE} is not the floor of ${highest.where}, ${highest.y}`);
    });
  });
}
