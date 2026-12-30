/**
 * The floor of a building as a map draws it: its rooms, its walls with the doors left open, its stairs, in the world. Worker-safe.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { sketchFloor, storeyAt } from 'roamwright/geometry/premises/floor-sketch.js';
 *
 * const building = readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * });
 * const { rooms, walls } = sketchFloor(building, storeyAt(building, [6, 1.7, 4]));
 * ```
 *
 * @level part
 * @need the floor plan of the storey one stands on, for a map
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const REACH = 30, // metres round whoever stands in it that a small map shows of a floor
  LEAST = 0.05; // metres: a shorter piece of wall is not drawn

/**
 * The sketch.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Of it are read `at` and `turn`, where it stands, `storeys`, `walls` and `stairs`.
 * @param {number} index The storey's number, of its `storeys`.
 * @returns {{ reach: number, rooms: number[][][], walls: number[][][], stairs: number[][][] }} Outlines and lines of `[x, z]`, metres of the world; `reach` as the map's `floor` takes it.
 */
export function sketchFloor({ at, turn, storeys, walls, stairs }, index) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    put = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    lines = [];
  for (const { storey, kind, from, to, length, doors } of walls) {
    if (storey !== index || kind === 'open') continue;
    const on = u => put([from[0] + ((to[0] - from[0]) * u) / length, from[1] + ((to[1] - from[1]) * u) / length]);
    let begun = 0;
    for (const { u, opening } of [...doors].sort((a, b) => a.u - b.u)) {
      if (u - opening.wide / 2 - begun > LEAST) lines.push([on(begun), on(u - opening.wide / 2)]);
      begun = u + opening.wide / 2;
    }
    if (length - begun > LEAST) lines.push([on(begun), on(length)]);
  }
  return {
    reach: REACH,
    rooms: storeys[index].rooms.filter(room => !room.isSky).flatMap(room => room.parts.map(part => part.map(put))),
    walls: lines,
    stairs: stairs.filter(({ storey }) => storey === index || storey === index - 1).map(({ hole }) => hole.map(put)),
  };
}

/**
 * The storey a place lies in.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Of it are read `at`, `y` and `turn`, where it stands, and `storeys`.
 * @param {number[]} point `[x, y, z]` in the world.
 * @returns {number | null} The storey's number; null out of doors.
 */
export function storeyAt({ at, y: ground, turn, storeys }, [x, y, z]) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    [dx, dz, up] = [x - at[0], z - at[1], y - ground],
    [px, pz] = [dx * cos - dz * sin, dx * sin + dz * cos],
    storey = storeys.find(each => up >= each.y - 0.3 && up < each.y + each.height - 0.3 && insidePolygon(each.outline, px, pz));
  if (!storey) return null;
  // Open courts lie inside the outline. Their steps and landings belong outdoors just as the paving does.
  for (const room of storey.rooms) {
    if (!room.isSky) continue;
    for (const part of room.parts) if (insidePolygon(part, px, pz)) return null;
  }
  return storey.index;
}
