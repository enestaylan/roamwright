/**
 * Whether whoever comes in at a house's door comes against a table or a board: what stands on the floor right behind the doors that lead out. For the checks of a world. Worker-safe.
 *
 * ```js
 * import { thingsInDoorways } from 'roamwright/geometry/premises/doorway-room.js';
 *
 * const hall = { name: 'hall', doors: [{ at: [4, 0], wide: 1.8 }], things: [{ thing: 'highTable', places: [[4.2, 1.1, 0]] }] },
 *   plan = { name: 'House', at: [0, 0], outline: [[0, 0], [8, 0], [8, 6], [0, 6]], storeys: [{ height: 3.4, rooms: hall }] };
 * const found = thingsInDoorways(plan); // [{ thing: 'highTable', place: [4.2, 1.1, 0], ahead: 0.925, aside: 0.2 }]
 * ```
 *
 * @level part
 * @need to find the table or notice board that stands in the way of whoever comes in at a door
 * @module
 */
import { doorsOut } from './doors-out.js';

// what lies under one's feet
const FLAT = ['doormat', 'rug'];

// Every row of things of a storey, whatever wing, room or group it is told in.
function* rowsOf(told) {
  if (!told || typeof told !== 'object') return;
  if (told.thing && told.places) yield told;
  for (const [name, part] of Object.entries(told)) if (name !== 'places') yield* rowsOf(part);
}

/**
 * Finds what stands in the way.
 *
 * @param {object} plan The house, as `readBuilding` takes it.
 * @param {object} [options]
 * @param {object[]} [options.houses=[plan]] The houses near, for `doorsOut`.
 * @param {number} [options.deep=1.5] Metres behind a door that stay free.
 * @param {number} [options.wide=1.2] Metres across the way in, at a door that is no narrower.
 * @param {number} [options.high=0.25] What hangs or lies higher than this over the floor, metres, is on a wall or a table.
 * @param {string[]} [options.flat=['doormat', 'rug']] Things one walks over.
 * @returns {{ thing: string, place: number[], ahead: number, aside: number }[]} Its place in the plan's frame, how far it stands behind the door's outer face, and how far beside its middle, metres.
 */
export function thingsInDoorways(plan, { houses = [plan], deep = 1.5, wide = 1.2, high = 0.25, flat = FLAT } = {}) {
  const { at: [x0, z0] = [0, 0], turn = 0, y = 0, cellars = 0, storeys } = plan,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    doors = doorsOut(plan, { houses }),
    found = [];
  let floor = y - storeys.slice(0, cellars).reduce((sum, { height }) => sum + height, 0);
  for (const { height, rooms } of storeys) {
    const here = doors.filter(door => Math.abs((door.y ?? y) - floor) < 1);
    if (here.length)
      for (const { thing, places, y: up = 0 } of rowsOf(rooms)) {
        if (up > high || flat.includes(thing)) continue;
        for (const place of places) {
          const [px, pz] = place,
            [x, z] = [x0 + px * cos + pz * sin, z0 - px * sin + pz * cos];
          for (const door of here) {
            const ahead = (door.x - x) * door.nx + (door.z - z) * door.nz,
              aside = Math.abs((x - door.x) * door.nz - (z - door.z) * door.nx);
            if (ahead > 0.1 && ahead < deep && aside < Math.min(wide, door.width ?? wide) / 2) found.push({ thing, place, ahead, aside });
          }
        }
      }
    floor += height;
  }
  return found;
}
