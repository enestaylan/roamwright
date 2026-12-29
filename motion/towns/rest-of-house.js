/**
 * Who is in the rooms of a house that no row of `peopleIndoors` tells of: by what each room is for, some in one and nobody in the next, the same each time.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
 * import { restOfHouse } from 'roamwright/motion/towns/rest-of-house.js';
 *
 * const plan = { name: 'School', outline: [[0, 0], [0, 12], [18, 12], [18, 0]], storeys: [{ height: 3.4, rooms: { cut: 'z', at: [9], parts: [
 *     { name: 'one', use: 'classroom', doors: ['way'] },
 *     { name: 'way', use: 'studyCorridor', doors: [{ at: [0, 10.5] }] },
 *   ] } }] },
 *   building = readBuilding(plan),
 *   told = [{ does: 'pass', many: 6 }],
 *   usual = { classroom: [{ does: 'lecture', share: 0.6 }, { does: 'study', share: 0.2 }, null] }; // a lecture, a few who read, or nobody
 * const storeys = peopleIndoors(building, [...told, ...restOfHouse(building, told, usual)]);
 * ```
 *
 * @level place
 * @need people in every room of a house without a row for each
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

/**
 * @param {ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ storey?: number, room?: string }[]} rows Those there are already, as `peopleIndoors` takes them.
 * @param {Object<string, object | (object | null)[]>} usual By the use of a room a row without its `storey` and `room`, or several of which each room has one; `null` is an empty room.
 * @param {number} [seed=0]
 * @returns {object[]} More rows.
 */
export function restOfHouse(building, rows, usual, seed = 0) {
  const told = new Set(rows.filter(({ room }) => room).map(({ storey = 0, room }) => `${storey} ${room}`));
  return building.rooms.flatMap(({ id, storey, name, told: { use } }) => {
    const choice = typeof use === 'string' && !told.has(`${storey} ${name}`) && usual[use];
    if (!choice) return [];
    const several = [choice].flat(),
      row = several[Math.floor(mulberry32(seed * 131 + id * 7919 + 17)() * several.length)];
    return row ? [{ ...row, storey, room: name }] : [];
  });
}
