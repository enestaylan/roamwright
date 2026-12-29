/**
 * A storey told once and said again with what differs: a pattern of cuts, corridors and stairs that stays, and the rooms that change from floor to floor.
 * All of it is data, so a house of ten floors is one pattern and ten short rows. Worker-safe.
 *
 * ```js
 * const FLOOR = { cut: 'z', at: [6, 8.4], parts: [{ cut: 'x', into: 3, parts: [{ slot: 'north', to: 'corridor' }] }, { name: 'corridor' }, { name: 'hall' }] },
 *   USES = { classroom: { along: 0.88, sign: '{name}' }, office: { along: 0.3 } };
 * storeyRooms(FLOOR, { north: ['101', '102', ['deans', 'office']], hall: { things: SEATS } }, { uses: USES, use: 'classroom' });
 * // the `rooms` of a storey: three rooms with their doors to the corridor, the corridor, and the hall with its seats
 * ```
 *
 * @level part
 * @need the floors of a house that are all but alike, each told in a row
 * @module
 */

const NAMED = /\{(\w+)\}/g;

// A copy with every `{word}` of its texts said. What has no word of that name stays as it is, for a later one.
function said(value, words) {
  if (typeof value === 'string') return value.replace(NAMED, (whole, word) => words[word] ?? whole);
  if (Array.isArray(value)) return value.map(each => said(each, words));
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(Object.entries(value).map(([word, each]) => [word, said(each, words)]));
  return value;
}

/**
 * Lays the rooms of one storey into a pattern.
 *
 * @param {object | object[]} pattern As a storey's `rooms`: a cut, a room or a list of rooms with an `outline` each. In it `{ slot, to, outlines, ...words }` is the place
 *   of one room or of several that `told` has under that name: `to` the room their doors lead to, `outlines` the outline of each, the other words what each has.
 *   A room with a `name` takes what `told` has under its name, over its own words.
 * @param {Object<string, object | string | (object | string | string[])[]>} [told={}] What this storey has, by slot or by name. A room is told by its words, by
 *   its name alone, or as `[name, use, door]`, its door a share along the wall or the `[x, z]` of its middle; several as a list of these.
 * @param {object} [options]
 * @param {Object<string, object>} [options.uses={}] What every room of a use has, by the use: words of a room, and `along`, where its door is in its wall.
 *   A use not named here is a use of the engine (`ROOM_USES`).
 * @param {string} [options.use] The use of a room told by its name alone.
 * @param {Object<string, string>} [options.words={}] What stands for `{word}` in every text of the pattern and of what is told, as `{ floor: 'Z' }` in
 *   'corridor{floor}'. `{name}` is the room's own name.
 * @returns {object | object[]} The `rooms` of a storey, as `readBuilding` takes them.
 */
export function storeyRooms(pattern, told = {}, { uses = {}, use: usual, words = {} } = {}) {
  const left = new Set(Object.keys(told));
  const roomOf = (given, { to, outlines, ...own }, i) => {
    const isShort = typeof given === 'string' || Array.isArray(given),
      [name, use = usual, place] = typeof given === 'string' ? [given] : isShort ? given : [],
      { along, ...kind } = (isShort && (uses[use] ?? { use })) || {},
      outline = outlines && { outline: outlines[i] },
      where = Array.isArray(place) ? { at: place } : { along: place ?? along },
      door = isShort && to && { doors: [{ to, ...where }] },
      whole = { ...own, ...outline, ...door, ...kind, ...(isShort ? { name } : given) };
    return said(whole, { ...words, name: said(whole.name ?? '', words) });
  };
  const lay = part => {
    if (part.parts) return [{ ...part, parts: part.parts.flatMap(lay) }];
    const { slot = said(part.name, words), ...own } = part,
      given = told[slot];
    left.delete(slot);
    if (given === undefined) {
      if (!part.name) throw new Error(`Nothing is told for the slot "${slot}" of the storey.`);
      return [said(own, { ...words, name: said(part.name, words) })];
    }
    // one that is parted itself, or is written whole, stands there as it is
    const several = Array.isArray(given) ? given : [given];
    return several.map((each, i) => (each.parts || each.part ? said(each, words) : roomOf(each, own, i)));
  };
  const rooms = Array.isArray(pattern) ? pattern.flatMap(lay) : lay(pattern)[0];
  if (left.size) throw new Error(`The storey has no room and no slot "${[...left].join('", "')}".`);
  return rooms;
}
