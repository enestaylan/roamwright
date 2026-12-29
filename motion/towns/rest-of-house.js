/**
 * Who is in the rooms of a house that no row of `peopleIndoors` tells of: by what each room is for, some in one and nobody in the next, the same each time. What rooms of one use may hold is
 * dealt out among them: of a lesson, two who read, a lesson and nobody, half of the classrooms have a lesson.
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
 * @param {Object<string, object | (object | null)[]>} usual By the use of a room a row without its `storey` and `room`, or several that are dealt out among those rooms; `null` is an empty room.
 * @param {number} [seed=0]
 * @returns {object[]} More rows.
 */
export function restOfHouse(building, rows, usual, seed = 0) {
  const told = new Set(rows.filter(({ room }) => room).map(({ storey = 0, room }) => `${storey} ${room}`));
  const drawOf = ({ id }) => mulberry32(seed * 131 + id * 7919 + 17)(),
    alike = new Map();
  for (const room of building.rooms) {
    const { use } = room.told;
    if (typeof use !== 'string' || !usual[use] || told.has(`${room.storey} ${room.name}`)) continue;
    alike.set(use, [...(alike.get(use) ?? []), room]);
  }
  return [...alike].flatMap(([use, rooms], n) => {
    const several = [usual[use]].flat(),
      first = Math.floor(mulberry32(seed * 131 + n * 53 + 29)() * several.length);
    return rooms
      .sort((a, b) => drawOf(a) - drawOf(b))
      .flatMap(({ storey, name }, i) => {
        const row = several[(first + i) % several.length];
        return row ? [{ ...row, storey, room: name }] : [];
      });
  });
}
