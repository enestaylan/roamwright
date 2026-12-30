/**
 * A walk between shops that is too long for one room: told once, cut into stretches with nothing between them, so that only those near and in sight are drawn. Each stretch is a `shopArcade` with rows of its own, and any of its
 * three parts may stand in a cut of the storey's own where other rooms meet the walk. Worker-safe.
 *
 * ```js
 * const { walk, stretches } = longArcade({
 *   name: 'street', // its stretches: street1, street2
 *   area: [0, 8, 80, 16], // of the walk alone
 *   at: [40],
 *   walk: { floor: { surface: 'granite', colour: 0xd8cfc0 } },
 *   back: { deep: 8, shops: [[{ sign: 'NAR', use: 'bookshop' }], [{ sign: 'ADA', use: 'cafe' }, { sign: 'KOZA', use: 'shoeShop' }]] },
 *   own: { street1: { doors: [{ at: [0, 12], wide: 2.4, leaves: 2 }] } },
 * });
 * const shops = { cut: 'x', at: [40], parts: stretches.map(({ back }) => back) };
 * const plan = { name: 'Street', outline: [[0, 0], [0, 16], [80, 16], [80, 0]], storeys: [{ height: 6, rooms: { cut: 'z', at: [8], parts: [shops, walk] } }] };
 * ```
 *
 * @level place
 * @need the long street of a large shopping centre, an airport's pier, a station's hall, with shops along it
 * @module
 */
import { shopArcade } from './shop-arcade.js';

/**
 * @param {object} o
 * @param {string} o.name The stretches are called by it and a number from 1.
 * @param {number[]} o.area `[x0, z0, x1, z1]` of the walk without its shops, plan metres. It runs the longer way of it unless `along` says so. @param {'x' | 'z'} [o.along]
 * @param {number[]} [o.at=[]] The lines it is cut by, along it, the smallest first.
 * @param {object} [o.walk={}] Any word of a room for all of it, and `dress`, as `shopArcade` has it.
 * @param {{ deep: number, shops: (?object[] | { from?: number, to?: number, shops: object[] })[] }} [o.back] The shops at the lower z (or x), a list for each stretch, null where there are none or something else stands; a list
 *   that does not go from line to line says where it begins and ends. @param {object} [o.front] Those at the higher.
 * @param {Record<string, object>} [o.own={}] By the name of a stretch, what it alone is told: its `doors`, `sides`, `things`, `dress`.
 * @param {number} [o.height=6] The storey's.
 * @returns {{ walk: object, stretches: { name: string, back: ?object, walk: object, front: ?object }[], shops: object[] }} `walk`, all stretches as one part of a cut; of each its three parts; and where each shop is.
 */
export function longArcade({ name, area: [x0, z0, x1, z1], along, at = [], walk = {}, back, front, own = {}, height = 6 }) {
  const isX = (along ?? (x1 - x0 >= z1 - z0 ? 'x' : 'z')) === 'x',
    lines = [isX ? x0 : z0, ...at, isX ? x1 : z1],
    names = lines.slice(1).map((_, i) => `${name}${i + 1}`);
  for (const stranger of Object.keys(own))
    if (!names.includes(stranger)) throw new RangeError(`longArcade: "${name}" has no stretch "${stranger}"; it has ${names.join(', ')}`);
  const laid = names.map((stretch, i) => {
    const [from, to] = [lines[i], lines[i + 1]],
      rowOf = row => {
        const told = row?.shops[i];
        return told && { deep: row.deep, ...(Array.isArray(told) ? { shops: told } : told) };
      },
      [behind, before] = [rowOf(back), rowOf(front)],
      [low, high] = [-(behind?.deep ?? 0), before?.deep ?? 0],
      { sides, dress, ...words } = own[stretch] ?? {};
    return shopArcade({
      ...{ area: isX ? [from, z0 + low, to, z1 + high] : [x0 + low, from, x1 + high, to], along: isX ? 'x' : 'z', height },
      walk: {
        ...{ ...walk, ...words, name: stretch },
        dress: walk.dress === null ? null : { ...walk.dress, ...dress },
        sides: { ...(i && { [names[i - 1]]: 'open' }), ...sides },
      },
      ...{ back: behind || undefined, front: before || undefined },
    });
  });
  const stretches = laid.map(({ rows }, i) => ({ name: names[i], ...rows }));
  return {
    walk: at.length ? { cut: isX ? 'x' : 'z', at, parts: stretches.map(stretch => stretch.walk) } : stretches[0].walk,
    ...{ stretches, shops: laid.flatMap(({ shops }) => shops) },
  };
}
