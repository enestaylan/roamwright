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
 * @param {string} [options.signs=''] Goes before every `sign` of a door that is a number, which then has two digits: `'FF-1'` makes 7 to FF-107.
 * @returns {object} The same cuts with the rooms' own words.
 */
export function roomsTold(rooms, words, { signs = '' } = {}) {
  const names = new Set(),
    signed = door => (typeof door?.sign === 'number' ? { ...door, sign: `${signs}${String(door.sign).padStart(2, '0')}` } : door),
    tell = room => {
      if (room.parts) return { ...room, parts: room.parts.map(tell) };
      names.add(room.name);
      const told = { ...room, ...words[room.name] };
      return told.doors ? { ...told, doors: told.doors.map(signed) } : told;
    },
    told = tell(rooms),
    lost = Object.keys(words).filter(name => !names.has(name));
  if (lost.length)
    throw new RangeError(`There is no room ${lost.map(name => `"${name}"`).join(', ')} here. There are ${[...names].join(', ')}.`);
  return told;
}
