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

import { mulberry32 } from '../../math/numbers/random.js';

const WALL = 0.15, // metres: how thick an inner wall is
  BESIDE = 3; // from the middle of a bench with its two plants to that of the bins beside them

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
  panels: Object.freeze({ thing: 'patchPanels' }), // what covers the wall over the fronts, up to the ceiling, with any of its words; null for none
  tiles: null, // panes of coloured light here and there in the grid: `{ colours, share, size, power }`, `share` how many of its fields, 0 to 1
  mats: true, // inside each of its doors a mat, with a plant to either side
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
  const { name, use, floor, wall, ceiling, style, lamps, passage, room = {} } = shop;
  if (passage)
    return {
      ...{
        name,
        sign: null,
        dressing: null,
        floor: floor ?? walk.floor,
        wall: wall ?? walk.wall,
        lamps: lamps ?? { every: 4, power: 0.7 },
      },
      ...{ sides: Object.fromEntries([walk.name, ...passage].map(other => [other, 'open'])), ...room },
    };
  return {
    ...{ name, use, sides: { [walk.name]: 'open' }, sign: null },
    ...{
      floor: floor ?? own.shopFloor,
      ceiling: { ...own.shopCeiling, high: Math.min(height - 0.5, shop.high ?? own.front), ...ceiling },
    },
    ...(wall && { wall }),
    ...{ style, lamps: lamps ?? { every: 2.6, power: 1.1 }, dressing: null },
    ...room,
  };
}

// What follows from the way a walk runs: a place out of metres along it and across it, and the way each row looks.
const frameOf = isX => ({
  put: (u, v) => (isX ? [u, v] : [v, u]),
  yaws: isX ? { back: 0, front: Math.PI } : { back: Math.PI / 2, front: -Math.PI / 2 },
  looks: isX ? { back: [0, 1], front: [0, -1] } : { back: [1, 0], front: [-1, 0] },
  // who comes in looks away from the walk: so its open side is the front that `MALL_USES` speak of
  towards: isX ? { back: '-z', front: '+z' } : { back: '-x', front: '+x' },
});

/**
 * One row of shops along a walk that is told elsewhere: its rooms, and the fronts, which stand in the walk.
 *
 * @param {object} o
 * @param {number} o.from Where it begins along the walk, and @param {number} o.to where it ends, plan metres.
 * @param {number} o.line Where the walk ends and the shops begin, across it. @param {number} o.deep How far they go back from there.
 * @param {'back' | 'front'} o.side On which side of the walk: at the lower z (or x), or at the higher.
 * @param {'x' | 'z'} [o.along='x'] The way the walk runs.
 * @param {object[]} o.shops As {@link shopArcade} has them.
 * @param {{ name: string, floor?: object, wall?: object }} o.walk The walk's room.
 * @param {object} [o.dress={}] Of {@link ARCADE}. @param {number} [o.height=6]
 * @returns {{ row: object, fronts: object[], shops: object[] }} `row` for a part of a cut, `fronts` for the `things` of the walk.
 */
export function shopRow({ from, to, line, deep, side, along = 'x', shops, walk, dress = {}, height = 6 }) {
  const isX = along === 'x',
    { put, yaws, looks, towards } = frameOf(isX),
    own = { ...ARCADE, ...dress },
    widths = shareOut(shops, to - from),
    [cuts, laid, fronts] = [[], [], []];
  let at = from;
  const parts = shops.map((shop, i) => {
    const name = shop.name ?? `${walk.name}${side === 'back' ? 'Back' : 'Front'}${i + 1}`, // (a storey may have several walks)
      wide = widths[i],
      u = at + wide / 2,
      tall = shop.high ?? own.front,
      place = [...put(u, line), yaws[side]];
    at += wide;
    if (i < shops.length - 1) cuts.push(at);
    laid.push({ name, sign: shop.sign ?? null, middle: put(u, line), out: looks[side], wide: wide - WALL, deep });
    if (shop.front !== null && !shop.passage)
      fronts.push({
        ...{ thing: 'shopFront', places: [place], wide: wide - WALL, high: tall },
        ...Object.fromEntries(
          ['door', 'along', 'brow', 'browColor', 'side', 'lit', 'shut'].flatMap(word =>
            shop[word] === undefined ? [] : [[word, shop[word]]],
          ),
        ),
        name: shop.sign ? { text: shop.sign, ...(shop.letters ?? {}) } : null,
        ...shop.front,
      });
    if (dress && own.panels && height - own.ceiling - tall > 0.5)
      fronts.push({ ...own.panels, wide, high: height - own.ceiling - tall, y: tall, places: [place] });
    return { ...roomOf({ ...shop, name }, walk, height, own), towards: towards[side] };
  });
  return { row: parts.length === 1 ? parts[0] : { cut: along, at: cuts, parts }, fronts, shops: laid };
}

// Which fields of a ceiling are lit in which colour, the same ones each time: strewn, no two of them in a row by rule.
function litTiles({ colours, share = 0.12, size = 0.58, power = 0.5 }, { long, breadth }) {
  const chance = mulberry32(Math.round(long * 97 + breadth * 13)),
    [across, down] = [Math.floor(long / size), Math.floor(breadth / size)],
    rows = colours.map(colour => ({ colour, size, power, spots: [] }));
  for (let i = 0; i < across; i++)
    for (let j = 0; j < down; j++)
      if (chance() < share) rows[Math.floor(chance() * rows.length)].spots.push([(i + 0.5 - across / 2) * size, (j + 0.5 - down / 2) * size]); // prettier-ignore
  return rows.filter(({ spots }) => spots.length);
}

// What a walk is dressed with by the rule: the open ceiling and its boxes of light, benches with plants, bins, and a mat inside each door.
function dressingOf({ isX, from, to, low, high, height, own, doors = [] }) {
  const { put, yaws } = frameOf(isX),
    [long, breadth, middle, under] = [to - from, high - low, (low + high) / 2, height - own.ceiling],
    dressed = [],
    spread = every => {
      const many = Math.max(1, Math.round(long / every));
      return Array.from({ length: many }, (_, i) => from + ((i + 0.5) / many) * long);
    };
  if (own.grid)
    dressed.push({
      ...{ thing: 'gridCeiling', y: under, cell: own.grid, places: [put((from + to) / 2, middle)] },
      ...(isX ? { wide: long - 0.4, deep: breadth - 0.1 } : { wide: breadth - 0.1, deep: long - 0.4 }),
    });
  if (own.tiles)
    dressed.push(...litTiles(own.tiles, { long: long - 0.4, breadth: breadth - 0.4 }).map(({ colour, spots, size, power }) => ({
      ...{ thing: 'glowBox', y: under + 0.005, wide: size, deep: size, high: 0.05, band: 0.012, drop: 0, lit: colour, power },
      places: spots.map(([u, v]) => put((from + to) / 2 + u, middle + v)),
    }))); // prettier-ignore
  if (own.lights)
    spread(own.lights).forEach((u, i) =>
      dressed.push({
        ...{ thing: 'glowBox', y: under - 0.75, lit: own.lit[i % own.lit.length], wide: i % 3 ? 1.1 : 1.6, deep: i % 3 ? 1.1 : 1.6 },
        places: [put(u, middle + ((i % 2) - 0.5) * breadth * 0.42)],
      }),
    );
  if (own.seats)
    for (const u of spread(own.seats)) {
      dressed.push({ thing: 'paddedBench', wide: 1.6, places: [[...put(u, middle), yaws.back]] });
      dressed.push({ thing: 'pottedPlant', places: [-1, 1].map(s => put(u + s * 1.25, middle)) });
    }
  if (own.bins) {
    // past the end of the bench and its plant that is nearest: never in it, and where people sit anyway
    const free = own.seats ? spread(own.seats).map(u => (u + BESIDE < to - 1 ? u + BESIDE : u - BESIDE)) : [],
      nearest = u => free.reduce((best, at) => (Math.abs(at - u) < Math.abs(best - u) ? at : best), free[0] ?? u);
    for (const u of new Set(spread(own.bins).map(nearest)))
      dressed.push({ thing: 'sortingBins', places: [[...put(u, middle), yaws.back]] });
  }
  if (own.mats)
    for (const { at, wide = 1.2, to: other } of doors) {
      if (!at || (other && other !== 'out')) continue; // (into a room)
      // the side of the walk it is nearest to, and in from there
      const [u, v] = put(...at),
        [end, off] = [
          [[1, 0], u - from],
          [[-1, 0], to - u],
          [[0, 1], v - low],
          [[0, -1], high - v],
        ].toSorted((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0],
        isEnd = end[0] !== 0,
        inward = (metres, aside) => {
          const go = metres - Math.max(0, off);
          return put(u + end[0] * go + (isEnd ? 0 : aside), v + end[1] * go + (isEnd ? aside : 0));
        },
        [mu, mv] = inward(1.7 + Math.max(0, off), 0);
      dressed.push({ thing: 'doormat', wide: wide + 0.3, deep: 1.7, places: [[mu, mv, (isEnd ? isX : !isX) ? Math.PI / 2 : 0]] });
      const aside = wide / 2 + 1.5;
      if ((isEnd ? breadth : long) > 2 * aside + 1) dressed.push({ thing: 'pottedPlant', places: [-1, 1].map(s => inward(1.4 + Math.max(0, off), s * aside)) }); // prettier-ignore
    }
  return dressed;
}

/**
 * Lays it out.
 *
 * @param {object} o
 * @param {number[]} o.area `[x0, z0, x1, z1]` in the plan's metres. The walk runs the longer way of it unless `along` says 'x' or 'z'.
 * @param {'x' | 'z'} [o.along]
 * @param {object} o.walk Its room: `name` (walk), and any other word of a room; `things` come beside those of the rule. `dress`: of {@link ARCADE}, what is otherwise, or null for a bare walk.
 * @param {{ deep: number, shops: object[] }} [o.back] The row at the lower z (or x), and @param {{ deep: number, shops: object[] }} [o.front] that at the higher. A shop: `sign` over its front, `use` (one of `ROOM_USES`) or its own
 *   words of a room as `room`, `wide`, `name`, `door` and `along` (the breadth and place of its way in), `high`, `brow`, `browColor`, `side` (a box that stands out), `lit`, `shut`, `front` (any other word of the thing `shopFront`, or null for none); or
 *   `passage`, the names of other rooms, for a way through between the shops, open to the walk and to them. A row may begin and end elsewhere than the walk: `from`, `to`.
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
    own = { ...ARCADE, ...dress },
    [walkLow, walkHigh] = [low + (back?.deep ?? 0), high - (front?.deep ?? 0)];
  if (walkHigh - walkLow < 2)
    throw new RangeError(`shopArcade: ${(walkHigh - walkLow).toFixed(1)} m are left for the walk between the shops`);
  const rowOf = (row, side) =>
      row &&
      shopRow({
        ...{ from, to, line: side === 'back' ? walkLow : walkHigh, side, along: isX ? 'x' : 'z', ...row },
        ...{ walk: { ...walk, name: walkName }, dress, height },
      }),
    [behind, before] = [rowOf(back, 'back'), rowOf(front, 'front')],
    rows = [behind?.row, null, before?.row],
    laid = [behind, before].flatMap(row => row?.shops ?? []),
    fronts = [behind, before].flatMap(row => row?.fronts ?? []),
    dressed = dress ? dressingOf({ isX, from, to, low: walkLow, high: walkHigh, height, own, doors: walk.doors }) : [];
  const passage = { name: walkName, ...walk, things: [...fronts, ...dressed, ...things] },
    parts = [rows[0], passage, rows[2]].filter(Boolean),
    at = [back && walkLow, front && walkHigh].filter(line => line !== undefined && line !== null && line !== false);
  return {
    ...{ rooms: parts.length === 1 ? passage : { cut: isX ? 'z' : 'x', at, parts }, shops: laid },
    rows: { back: rows[0] || null, walk: passage, front: rows[2] || null },
  };
}
