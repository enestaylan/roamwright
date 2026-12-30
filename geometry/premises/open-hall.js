/**
 * One large hall as several rooms of a plan with nothing between them: a supermarket, a works, a hall of a fair. A room is built and drawn as a whole, so a hall of eighty metres told as one room is all there
 * whenever a corner of it is seen; cut into open parts, only those are that are near and in sight. One tells the hall once, and what stands in it by its place in the plan. Worker-safe.
 *
 * ```js
 * import { hallBays, openHall } from 'roamwright/geometry/premises/open-hall.js';
 *
 * const { bays, cuts } = hallBays({ x: [0, 20, 40, 60], z: [0, 18, 36] });
 * const { rooms, names } = openHall({
 *   name: 'market',
 *   ...cuts, // x: [20, 40], z: [18]
 *   columns: bays.map(({ x, z }) => [x, z]),
 *   floor: { surface: 'tile', colour: 0xd9d8d2 }, // any word of a room, for all of it
 *   things: [{ thing: 'longShelves', wide: 8, places: [[8, 6, 0], [28, 6, 0], [48, 6, 0]] }],
 *   own: { market5: { lamps: null } }, // and of one part alone
 * });
 * names; // market1 ... market6
 * const plan = { name: 'Market', outline: [[0, 0], [0, 36], [60, 36], [60, 0]], storeys: [{ height: 5, rooms }] };
 * ```
 *
 * @level place
 * @need a very large hall in a building one walks into: a supermarket, a factory floor, an exhibition hall
 * @module
 */

const partOf = (cuts, at) => cuts.filter(cut => at >= cut).length;

/**
 * @param {object} o Besides these, any word of a room (docs/walk-in-buildings.md), for every part: `floor`, `ceiling`, `lamps`, `style`; `sides` and `doors` belong in `own`.
 * @param {string} o.name The parts are called by it and a number from 1, along x first: `market1`.
 * @param {number[]} [o.x=[]] The lines of equal x it is cut by, metres, the smallest first. Best where nothing stands: down an aisle.
 * @param {number[]} [o.z=[]] Those of equal z.
 * @param {object[]} [o.things=[]] What stands in it, as the `things` of a room, each with its `places`: each place goes to the part it lies in.
 * @param {number[][]} [o.columns=[]] `[x, z]` of each column. @param {object} [o.column] The other words of `columns`: `wide`, `round`, `colour`.
 * @param {Record<string, object>} [o.own={}] By the name of a part, what it alone is told: its `doors`, its `sides` towards what is not of this hall.
 * @returns {{ rooms: object, names: string[] }} `rooms` for a storey, or for one part of a larger cut.
 */
export function openHall({ name, x = [], z = [], things = [], columns = [], column = {}, own = {}, ...words }) {
  const across = x.length + 1,
    names = Array.from({ length: across * (z.length + 1) }, (_, n) => `${name}${n + 1}`),
    held = names.map(() => []),
    posts = names.map(() => []),
    numberOf = ([px, pz]) => partOf(z, pz) * across + partOf(x, px);
  for (const stranger of Object.keys(own))
    if (!names.includes(stranger)) throw new RangeError(`openHall: "${name}" has no part "${stranger}"; it has ${names.join(', ')}`);
  for (const post of columns) posts[numberOf(post)].push(post);
  for (const { places, ...row } of things) {
    if (!places) throw new RangeError(`openHall: "${row.thing}" of "${name}" needs its \`places\``);
    const byPart = Map.groupBy(places, numberOf);
    for (const [n, some] of byPart) held[n].push({ ...row, places: some });
  }
  const roomAt = n => {
    const { sides, things: more = [], ...rest } = own[names[n]] ?? {},
      isLast = (n + 1) % across === 0;
    return {
      ...{ name: names[n], dressing: null, ...words, ...rest },
      sides: { ...(!isLast && { [names[n + 1]]: 'open' }), ...(names[n + across] && { [names[n + across]]: 'open' }), ...sides },
      ...(posts[n].length && { columns: { ...column, at: posts[n] } }),
      things: [...held[n], ...more],
    };
  };
  const cutBy = (axis, at, parts) => (parts.length === 1 ? parts[0] : { cut: axis, at, parts }),
    rows = Array.from({ length: z.length + 1 }, (_, k) =>
      cutBy(
        'x',
        x,
        Array.from({ length: across }, (_unused, i) => roomAt(k * across + i)),
      ),
    );
  return { rooms: cutBy('z', z, rows), names };
}

/**
 * Lay out things that span a bay, such as ceiling panels or ducts, so each goes with its part of an open hall.
 *
 * @param {object} o
 * @param {number[]} o.x West to east, the cuts including the two outer walls, in plan metres.
 * @param {number[]} o.z North to south, likewise.
 * @param {number[]} [o.gap=[0, 0]] Metres left free across and along, half at each edge.
 * @returns {{ cuts: { x: number[], z: number[] }, bays: { x: number, z: number, wide: number, deep: number }[] }} Cuts for `openHall` and each bay's middle and clear span, down each column in turn.
 */
export function hallBays({ x, z, gap = [0, 0] }) {
  const spans = (edges, clearance) =>
    edges.slice(1).map((end, i) => {
      const start = edges[i];
      if (end - start <= clearance) throw new RangeError('hallBays: each span must be wider than its gap');
      return [(start + end) / 2, end - start - clearance];
    });
  const down = spans(z, gap[1]),
    bays = spans(x, gap[0]).flatMap(([across, wide]) => down.map(([along, deep]) => ({ x: across, z: along, wide, deep })));
  return { cuts: { x: x.slice(1, -1), z: z.slice(1, -1) }, bays };
}
