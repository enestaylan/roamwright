// Where somebody who walks through a building could fall: every place they come to on foot from its doors, on every storey, and beside it a floor that lies much lower with
// neither a wall nor a rail between.
import { insidePolygon } from '../math/plane/polygon.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { facesRound, wallFrom } from '../geometry/premises/stair-well.js';
import { createPrismField } from '../motion/solids/prism-field.js';

const GRID = 0.2, // metres between two places that are tried
  BROAD = 0.24, // half as wide as who walks there, a slender one
  CLIMB = 0.4,
  FALL = 0.45, // metres: farther down is a fall
  FREE = 0.8; // metres before the head of a stair, at the least

/**
 * @param {ReturnType<import('../geometry/premises/building-plan.js').readBuilding>} building
 * @returns {{ places: number, falls: { x: number, z: number, y: number, deep: number, room: string }[] }} One for each metre of the plan where somebody falls.
 */
export function fallsIn(building) {
  const { rooms } = building,
    // a lift keeps its doors shut while its cabin is elsewhere
    shut = building.lifts
      .flatMap(({ stops }) => stops)
      .filter(({ door }) => door)
      .map(({ door: { x, z, ax, az, y, wide, high } }) => ({
        points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [x + (ax * i * wide) / 2 - az * k * 0.06, z + (az * i * wide) / 2 + ax * k * 0.06]), // prettier-ignore
        y0: y,
        y1: y + high,
      })),
    // a gate in a rail leads on to the top of a raked stand: that is ground to walk on, and its parapet and cheeks keep one from falling
    rows = rooms
      .filter(({ told, over }) => told?.hall?.shell && !over)
      .flatMap(
        room =>
          fitRoom(
            building,
            room,
            buildCell(
              building,
              building.cells.find(({ id }) => id === room.cell),
            ).floors.get(room.id),
          ).solids,
      ),
    field = createPrismField([...buildingSolids({ ...building, at: [0, 0], y: 0, turn: 0 }), ...shut, ...rows]),
    key = (i, k, y) => `${i},${k},${Math.round(y * 4)}`,
    places = new Map(),
    falls = new Map(),
    // from the middle of every room that one stands in, for what a door is shut to may open some day
    begins = rooms
      .filter(room => !room.isSky && !room.over)
      .flatMap(room =>
        room.parts.map(part => ({ room, i: Math.round(mean(part, 0) / GRID), k: Math.round(mean(part, 1) / GRID), y: room.y })),
      );
  for (const place of begins)
    if (Math.abs(field.ground(place.i * GRID, place.k * GRID, place.y + CLIMB) - place.y) < 0.05)
      places.set(key(place.i, place.k, place.y), place);
  for (const { i, k, y, room } of places.values())
    for (const [east, south] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      // prettier-ignore
      const [x, z] = [(i + east) * GRID, (k + south) * GRID];
      if (!field.clear(x, z, y, BROAD)) continue;
      const ground = field.ground(x, z, y + CLIMB);
      if (y - ground > FALL) {
        const at = `${Math.round(x)},${Math.round(z)},${Math.round(y)}`;
        if (ground > -Infinity && !falls.has(at)) falls.set(at, { x, z, y, deep: y - ground, room: room.name });
        continue;
      }
      const next = key(i + east, k + south, ground);
      if (!places.has(next)) places.set(next, { i: i + east, k: k + south, y: ground, room });
    }
  return { places: places.size, falls: [...falls.values()] };
}

const mean = (points, axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length;

/**
 * The stairs whose head stands against a wall, or over no floor: nobody could go on from them.
 *
 * @param {ReturnType<import('../geometry/premises/building-plan.js').readBuilding>} building
 * @returns {string[]} Where each arrives, and how far it is free there.
 */
export function blindStairs(building) {
  const { rooms, storeys, stairs } = building;
  return stairs
    .filter(({ frame }) => frame)
    .flatMap(({ above, flights }) => {
      const { from, to } = flights.at(-1),
        long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        way = [0, 1].map(axis => (to[axis] - from[axis]) / long),
        on = ahead => to.map((value, axis) => value + way[axis] * ahead),
        here = storeys[rooms[above].storey].rooms,
        free = wallFrom(here.flatMap(room => facesRound(building, room)), on(-0.1), way) - 0.1, // prettier-ignore
        hasFloor = here.some(({ over, parts }) => !over && parts.some(part => insidePolygon(part, ...on(0.5))));
      return free < FREE || !hasFloor ? [`${rooms[above].name}, ${to.map(value => value.toFixed(1))}: ${free.toFixed(2)} m`] : [];
    });
}
