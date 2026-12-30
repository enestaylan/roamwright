/**
 * One plan of walls for many storeys: the cuts of a storey told once, and for each storey what its rooms are, by their names. Worker-safe.
 *
 * ```js
 * import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
 *
 * const WALLS = {
 *   ...{ cut: 'z', at: [5] },
 *   parts: [{ name: 'corridor' }, { cut: 'x', into: 2, parts: [{ name: 'west', doors: [{ to: 'corridor', sign: 1 }] }, { name: 'east', doors: [{ to: 'corridor', sign: 2 }] }] }],
 * };
 * export const storeys = [
 *   { height: 3.4, rooms: roomsTold(WALLS, { west: { use: 'office' }, east: { use: 'classroom' } }, { signs: 'A-1' }) }, // A-101 and A-102
 *   { height: 3.4, rooms: roomsTold(WALLS, { west: { use: 'store' }, east: { use: 'computerRoom' } }, { signs: 'A-2' }) },
 * ];
 * ```
 *
 * @level part
 * @need several storeys with the same walls and other rooms in them, their doors numbered
 * @module
 */

/**
 * Tells the rooms of a storey what they are.
 *
 * @param {object} rooms A room or a cut, as a storey's `rooms`. It stays as it is.
 * @param {Object<string, object>} words What each room is told besides, by its name: what is told here holds before what the plan of walls has.
 * @param {object} [options]
 * @param {string | Record<string, string>} [options.signs=''] A prefix before each numeric door sign, padded to two digits. Or a directory by room name:
 *   only the named rooms have plates, with the same text on their internal doors.
 * @returns {object} The same cuts with the rooms' own words.
 */
export function roomsTold(rooms, words, { signs = '' } = {}) {
  const directory = typeof signs === 'object' ? signs : null,
    names = new Set(),
    signed = door => (typeof door?.sign === 'number' ? { ...door, sign: `${signs}${String(door.sign).padStart(2, '0')}` } : door),
    tell = room => {
      if (room.parts) return { ...room, parts: room.parts.map(tell) };
      names.add(room.name);
      const told = { ...room, ...words[room.name] };
      if (directory) {
        const sign = Object.hasOwn(directory, room.name) ? directory[room.name] : null;
        told.sign = sign;
        if (told.doors)
          told.doors = told.doors.map(door => {
            if (typeof door === 'string') return { to: door, sign };
            return door.to === undefined ? door : { ...door, sign };
          });
        return told;
      }
      return told.doors ? { ...told, doors: told.doors.map(signed) } : told;
    },
    told = tell(rooms),
    lost = Object.keys({ ...words, ...directory }).filter(name => !names.has(name));
  if (lost.length)
    throw new RangeError(`There is no room ${lost.map(name => `"${name}"`).join(', ')} here. There are ${[...names].join(', ')}.`);
  return told;
}
