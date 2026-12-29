/**
 * A hall of shops by rule: a walk with a row of shops to one side or to both, as the rooms of a plan. Each shop is told by a short row, its name, what it sells and how broad it is; the walk's own dressing, the fronts of the
 * shops, the light, the benches, follows from its length. Worker-safe.
 *
 * ```js
 * const { rooms } = shopArcade({
 *   area: [0, 0, 48, 24], // x and z of two corners
 *   walk: { wide: 8, name: 'walk' },
 *   back: { deep: 8, shops: [{ sign: 'PAPATYA', use: 'clothesShop', wide: 12 }, { sign: 'NAR', use: 'bookshop' }, { sign: 'ADA', use: 'cafe', wide: 9 }] },
 *   front: { deep: 8, shops: [{ sign: 'KOZA', use: 'shoeShop' }, { sign: 'LODOS', use: 'chemistShop' }] },
 * });
 * const plan = { name: 'Arcade', outline: [[0, 0], [0, 24], [48, 24], [48, 0]], storeys: [{ height: 6, rooms }] };
 * ```
 *
 * @level place
 * @need a shopping mall, an arcade, a station with a row of shops, out of a list of names
 * @module
 */

const WALL = 0.15; // metres: how thick an inner wall is

/** What a walk is dressed with unless it is told, metres. */
export const ARCADE = Object.freeze({
  front: 4.2, // the height of a shop's front with its brow
  ceiling: 0.4, // how far the open grid hangs under the slab
  grid: 0.3, // from blade to blade; 0 for no grid
  lights: 6.4, // from one box of light to the next; 0 for none
  shopFloor: Object.freeze({ surface: 'wood', colour: 0xa98e6c }), // of a shop that names none
  shopCeiling: Object.freeze({ surface: 'paint', colour: 0xe2e2de }),
  lit: Object.freeze([0xffb07a, 0xff9a94, 0xffd08a, 0xffa58a]),
  seats: 16, // from one bench with its plants to the next; 0 for none
  bins: 40,
  panels: true, // over the fronts, up to the ceiling
});

/**
 * How broad each shop of a row is: those that say it have it, the others share what is left.
 *
 * @param {{ wide?: number }[]} shops
 * @param {number} long Metres there are.
 * @returns {number[]} Metres, as many as shops.
 * @throws {RangeError} Where they do not fit.
 */
export function shareOut(shops, long) {
  const told = shops.reduce((sum, { wide = 0 }) => sum + wide, 0),
    open = shops.filter(({ wide }) => wide === undefined).length,
    each = open ? (long - told) / open : 0;
  if (told > long + 1e-6 || (open && each < 2.5))
    throw new RangeError(
      `shopArcade: ${shops.length} shops find no room in ${long.toFixed(1)} m: ${told.toFixed(1)} m of it are told, and ${open} more need 2.5 m each`,
    );
  const scale = open ? 1 : long / told;
  return shops.map(({ wide }) => (wide === undefined ? each : wide * scale));
}

// One shop as a room of the plan, open to the walk.
function roomOf(shop, walk, height, own) {
  const { name, use, floor, wall, ceiling, style, lamps, room = {} } = shop;
  return {
    ...{ name, use, sides: { [walk]: 'open' }, sign: null },
    ...{
      floor: floor ?? own.shopFloor,
      ceiling: { ...own.shopCeiling, high: Math.min(height - 0.5, shop.high ?? own.front), ...ceiling },
    },
    ...(wall && { wall }),
    ...{ style, lamps: lamps ?? { every: 2.6, power: 1.1 }, dressing: null },
    ...room,
  };
}

/**
 * Lays it out.
 *
 * @param {object} o
 * @param {number[]} o.area `[x0, z0, x1, z1]` in the plan's metres. The walk runs the longer way of it unless `along` says 'x' or 'z'.
 * @param {'x' | 'z'} [o.along]
 * @param {object} o.walk Its room: `name` (walk), and any other word of a room; `things` come beside those of the rule. `dress`: of {@link ARCADE}, what is otherwise, or null for a bare walk.
 * @param {{ deep: number, shops: object[] }} [o.back] The row at the lower z (or x), and @param {{ deep: number, shops: object[] }} [o.front] that at the higher. A shop: `sign` over its front, `use` (one of `ROOM_USES`) or its own
 *   words of a room as `room`, `wide`, `name`, `door` and `along` (the breadth and place of its way in), `high`, `brow`, `browColor`, `side` (a box that stands out), `lit`, `shut`, `front` (any other word of the thing `shopFront`, or null for none).
 * @param {number} [o.height=6] The storey's.
 * @returns {{ rooms: object, shops: { name: string, sign: string, middle: number[], out: number[], wide: number, deep: number }[], rows: { back: ?object, walk: object, front: ?object } }} `rooms` for a storey, or for a part of one; `rows`, the same three by themselves, where the lines they are cut by run on
 *   past the walk; of each shop the `middle` of its front, the way it looks and its size.
 */
export function shopArcade({
  area: [x0, z0, x1, z1],
  along,
  walk: { dress = {}, things = [], name: walkName = 'walk', ...walk } = {},
  back,
  front,
  height = 6,
}) {
  const isX = (along ?? (x1 - x0 >= z1 - z0 ? 'x' : 'z')) === 'x',
    [from, to, low, high] = isX ? [x0, x1, z0, z1] : [z0, z1, x0, x1],
    put = (u, v) => (isX ? [u, v] : [v, u]),
    yaws = isX ? { back: 0, front: Math.PI } : { back: Math.PI / 2, front: -Math.PI / 2 },
    looks = isX ? { back: [0, 1], front: [0, -1] } : { back: [1, 0], front: [-1, 0] },
    // who comes in looks away from the walk: so its open side is the front that `MALL_USES` speak of
    towards = isX ? { back: '-z', front: '+z' } : { back: '-x', front: '+x' },
    own = { ...ARCADE, ...dress },
    [walkLow, walkHigh] = [low + (back?.deep ?? 0), high - (front?.deep ?? 0)],
    middle = (walkLow + walkHigh) / 2,
    laid = [],
    fronts = [],
    long = to - from;
  if (walkHigh - walkLow < 2)
    throw new RangeError(`shopArcade: ${(walkHigh - walkLow).toFixed(1)} m are left for the walk between the shops`);
  const rowOf = (row, side) => {
    const widths = shareOut(row.shops, long),
      line = side === 'back' ? walkLow : walkHigh,
      cuts = [];
    let at = from;
    const parts = row.shops.map((shop, i) => {
      const name = shop.name ?? `${walkName}${side === 'back' ? 'Back' : 'Front'}${i + 1}`, // (a storey may have several walks)
        wide = widths[i],
        u = at + wide / 2,
        tall = shop.high ?? own.front;
      at += wide;
      if (i < row.shops.length - 1) cuts.push(at);
      laid.push({ name, sign: shop.sign ?? null, middle: put(u, line), out: looks[side], wide: wide - WALL, deep: row.deep });
      if (shop.front !== null)
        fronts.push({
          ...{ thing: 'shopFront', places: [[...put(u, line), yaws[side]]], wide: wide - WALL, high: tall },
          ...Object.fromEntries(
            ['door', 'along', 'brow', 'browColor', 'side', 'lit', 'shut'].flatMap(word =>
              shop[word] === undefined ? [] : [[word, shop[word]]],
            ),
          ),
          name: shop.sign ? { text: shop.sign, ...(shop.letters ?? {}) } : null,
          ...shop.front,
        });
      if (dress && own.panels && height - own.ceiling - tall > 0.5)
        fronts.push({ thing: 'patchPanels', wide, high: height - own.ceiling - tall, y: tall, places: [[...put(u, line), yaws[side]]] });
      return { ...roomOf({ ...shop, name }, walkName, height, own), towards: towards[side] };
    });
    return parts.length === 1 ? parts[0] : { cut: isX ? 'x' : 'z', at: cuts, parts };
  };
  const rows = [back && rowOf(back, 'back'), null, front && rowOf(front, 'front')],
    dressed = [];
  if (dress) {
    const spread = every => {
        const many = Math.max(1, Math.round(long / every));
        return Array.from({ length: many }, (_, i) => from + ((i + 0.5) / many) * long);
      },
      under = height - own.ceiling,
      breadth = walkHigh - walkLow;
    if (own.grid)
      dressed.push({
        thing: 'gridCeiling',
        y: under,
        cell: own.grid,
        ...(isX ? { wide: long - 0.4, deep: breadth - 0.1 } : { wide: breadth - 0.1, deep: long - 0.4 }),
        places: [put((from + to) / 2, middle)],
      });
    if (own.lights)
      spread(own.lights).forEach((u, i) =>
        dressed.push({
          thing: 'glowBox',
          y: under - 0.75,
          lit: own.lit[i % own.lit.length],
          wide: i % 3 ? 1.1 : 1.6,
          deep: i % 3 ? 1.1 : 1.6,
          places: [put(u, middle + ((i % 2) - 0.5) * breadth * 0.42)],
        }),
      );
    if (own.seats)
      for (const u of spread(own.seats)) {
        dressed.push({ thing: 'paddedBench', wide: 1.6, places: [[...put(u, middle), yaws.back]] });
        dressed.push({ thing: 'pottedPlant', places: [-1, 1].map(s => put(u + s * 1.25, middle)) });
      }
    if (own.bins)
      for (const u of spread(own.bins))
        dressed.push({ thing: 'sortingBins', places: [[...put(Math.min(to - 1, u + own.seats / 2 || u), middle), yaws.back]] });
  }
  const passage = { name: walkName, ...walk, things: [...fronts, ...dressed, ...things] },
    parts = [rows[0], passage, rows[2]].filter(Boolean),
    at = [back && walkLow, front && walkHigh].filter(line => line !== undefined && line !== null && line !== false);
  return {
    ...{ rooms: parts.length === 1 ? passage : { cut: isX ? 'z' : 'x', at, parts }, shops: laid },
    rows: { back: rows[0] || null, walk: passage, front: rows[2] || null },
  };
}
