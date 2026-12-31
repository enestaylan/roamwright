/**
 * The sets of a shop, told as one sees them on the way in: shelves in bays along a wall with a lit band over them, clothes hung and folded along another, shelves to walk between, tables with goods on them, figures on a
 * low block in the window, a desk to pay at before its own wall, places to try things on. Each gives rows of things in the room's own measure, as `dining-sets.js` does for a restaurant, and `fromFront` lays them in the plan.
 *
 * ```js
 * import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
 * import { clothesWall, figures, goodsTables, payDesk, wallBays } from 'roamwright/geometry/rooms/shop-sets.js';
 *
 * const RIGHT = Math.PI / 2; // from the left wall to the right
 * const things = fromFront({ area: [0, 0, 10, 12], towards: '-z' }, [
 *   ...clothesWall({ at: [0.1, 6.5], turn: RIGHT, long: 9, colors: [0x2f3f55, 0xd9d4c8] }),
 *   ...wallBays({ at: [9.9, 6.5], turn: -RIGHT, long: 9, stock: ['shoes', 'boxes'], head: { names: ['SHOES', 'BAGS'] } }),
 *   ...goodsTables({ places: [[5, 4], [5, 6.6]], goods: 'folded' }),
 *   ...figures({ at: [2.4, 1], wears: [{ coat: 0x7a2a3a }, { coat: 0x2f3f55, legs: 0x26282a }] }),
 *   ...payDesk({ at: [5, 11.9], wide: 3.2, name: 'NORTH' }),
 * ]);
 * const room = { name: 'shop', things, towards: '-z' }; // a room of a plan, x from 0 to 10 and z from 0 to 12, open at z = 12
 * ```
 *
 * @level part
 * @need a shop fitted out as I remember it: its shelves, tables, window and desk, not in even rows
 * @module
 */
import { evenly, laid } from './dining-sets.js';

const HEAD = { high: 0.36, lit: 0xf6f3ea, power: 0.42, color: 0xe6e6e2, ink: 0x26282a }, // of the band over shelves
  BLOCK = { high: 0.12, color: 0xe9e7e2, foot: 0 }, // what figures stand on
  PANEL = { high: 2.7, deep: 0.08, foot: 0, color: 0xe4e2dc }, // behind a desk
  NAME = { high: 0.3, y: 2, stroke: 0.2, out: 0.03, color: 0x26282a }, // on that
  BACK = 0.03; // metres between a wall and what stands along it

// Bays over a stretch: their middles, and the breadth of one.
const baysOf = (long, each) => {
  const many = Math.max(1, Math.round(long / each)),
    wide = long / many;
  return { wide, xs: Array.from({ length: many }, (_, i) => (i + 0.5) * wide - long / 2) };
};

// Those of `list` whose turn it is, of `many` kinds that take turns.
const inTurn = (list, many) => Array.from({ length: many }, (_, k) => list.filter((_, i) => i % many === k));

/**
 * A lit band along a wall over what stands there, in one piece or, where it has names, in one for each.
 *
 * @param {object} o
 * @param {number[]} o.at Its middle at the wall, `[across, in]`. @param {number} [o.turn=0] Which way it looks: away from its wall. @param {number} o.long Metres. @param {number} o.y The height of its foot.
 * @param {number} [o.deep=0.14] How far it stands out. @param {string[]} [o.names] What it says from the left, `''` for a piece that says nothing.
 * @param {number} [o.high=0.36] @param {number | number[]} [o.lit] The colour it shines in, or those its pieces take in turn, and @param {number} [o.power=0.42] how much. @param {number} [o.color] Of its frame. @param {number} [o.ink] Of its letters.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function litBand({ at, turn = 0, long, y, deep = 0.14, names = [''], ...told }) {
  const { high, lit, power, color, ink } = { ...HEAD, ...told },
    { wide, xs } = baysOf(long, long / names.length);
  return laid(
    xs.map((x, i) => ({
      ...{
        thing: 'litBox',
        wide: wide - 0.01,
        high,
        deep,
        y,
        lit: [lit].flat()[i % [lit].flat().length],
        power,
        color,
        places: [[x, BACK]],
      },
      name: names[i] ? { text: names[i], color: ink, high: high * 0.46, fit: wide * 0.8 } : null,
    })),
    at,
    turn,
  );
}

/**
 * Shelves along a wall in bays, each full of the goods whose turn it is, and over them a lit band.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the run at the wall, `[across, in]`. @param {number} [o.turn=0] Which way it looks: away from its wall.
 * @param {number} o.long Metres. @param {number} [o.each=1.2] The breadth of a bay, about.
 * @param {number} [o.high=2.2] @param {number} [o.deep=0.34] @param {object} [o.shelf] What else its `displayShelves` are told, or another `thing`: `metal`, `edge`, `shelves`, `cupboards`.
 * @param {Array<string | object | object[]>} [o.stock] The goods of a bay, in turn from the left, as `shelfGoods` takes them.
 * @param {object | null} [o.head] The band, as {@link litBand} has it, without its place; null for none.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function wallBays({ at, turn = 0, long, each = 1.2, high = 2.2, deep = 0.34, shelf, stock = ['boxes'], head = {} }) {
  const { wide, xs } = baysOf(long, each),
    rows = inTurn(xs, stock.length).map((mine, k) => ({
      ...{ thing: 'displayShelves', wide: wide - 0.006, high, deep, shelves: 6, goods: stock[k], ...shelf },
      places: mine.map(x => [x, BACK]),
    }));
  return [...laid(rows.filter(({ places }) => places.length), at, turn), ...(head ? litBand({ at, turn, long, y: high + 0.05, deep: deep * 0.6, ...head }) : [])]; // prettier-ignore
}

/**
 * Clothes along a wall: rails, two one over the other, and shelves of folded ones, in turn, with pictures over them.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the run at the wall, `[across, in]`. @param {number} [o.turn=0] Which way it looks.
 * @param {number} o.long Metres. @param {number} [o.each=1.6] The breadth of a bay, about. @param {number} [o.high=2.15] How high the upper rail is.
 * @param {('rail' | 'rails' | 'shelf')[]} [o.bays] What a bay is, in turn: one long rail, two over each other, shelves.
 * @param {number[]} [o.colors] Of what hangs. @param {number[]} [o.folded] Of what is folded, the same unless told.
 * @param {object} [o.metal] What else its rails and shelves are told, `{ color, metal, edge }`.
 * @param {object | null} [o.pictures] Over every other bay, a `framedPicture` or another `thing` with its words, beginning with the bay of the number `first` (0 or 1): 1 where a wall behind has a joint; null for none.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function clothesWall({
  at,
  turn = 0,
  long,
  each = 1.6,
  high = 2.15,
  bays = ['rail', 'shelf', 'rails'],
  colors,
  folded = colors,
  metal = {},
  pictures = {},
}) {
  const { wide, xs: middles } = baysOf(long, each),
    { first = 0, ...picture } = pictures ?? {},
    of = kind => middles.filter((_, i) => bays[i % bays.length] === kind).map(x => [x, BACK]),
    hung = colors && { goods: { colors } },
    { color, ...board } = metal,
    rail = { thing: 'clothesRail', wall: true, wide: wide - 0.16, ...(color === undefined ? {} : { color }), ...hung };
  return laid(
    [
      { ...rail, high: high - 0.3, foot: 0.6, places: of('rail') },
      { ...rail, high: high / 2, foot: 0.12, places: of('rails') },
      { ...rail, y: high / 2 + 0.06, high: high / 2 - 0.06, foot: 0.1, places: of('rails') },
      { thing: 'displayShelves', wide: wide - 0.06, high, deep: 0.36, shelves: 6, goods: 'folded', ...(folded && { colors: folded }), ...board, places: of('shelf') }, // prettier-ignore
      ...(pictures ? [{ thing: 'framedPicture', wide: wide * 0.94, high: 1.1, y: high + 0.35, ...picture, places: middles.filter((_, i) => i % 2 === first).map(x => [x, BACK]) }] : []), // prettier-ignore
    ].filter(({ places }) => places.length),
    at,
    turn,
  );
}

/**
 * Shelves to walk between, two-sided, in runs one behind the other.
 *
 * @param {object} o
 * @param {number[][]} o.places The middle of each run, `[across, in, turn]`: at a quarter turn it runs inwards. @param {number} o.long Metres. @param {number} [o.each=1.2] The breadth of a bay, about.
 * @param {number} [o.high=1.5] @param {number} [o.deep=0.34] Of the shelves to one side. @param {object} [o.shelf] What else its `displayShelves` are told.
 * @param {Array<string | object | object[]>} [o.stock] The goods of a bay, in turn over all runs.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function islands({ places, long, each = 1.2, high = 1.5, deep = 0.34, shelf, stock = ['boxes'] }) {
  const { wide, xs } = baysOf(long, each),
    spots = places.flatMap(([u, v, turn = 0]) => laid([{ places: xs.map(x => [x, 0]) }], [u, v], turn)[0].places);
  return inTurn(spots, stock.length)
    .map((mine, k) => ({
      thing: 'displayShelves',
      sides: 2,
      wide: wide - 0.006,
      high,
      deep,
      shelves: 4,
      goods: stock[k],
      ...shelf,
      places: mine,
    })) // prettier-ignore
    .filter(row => row.places.length);
}

/**
 * Tables with goods on them.
 *
 * @param {object} o
 * @param {number[][]} o.places Where they stand, `[across, in, turn]`. @param {number} [o.wide=1.6] @param {number} [o.deep=0.85] @param {number} [o.high=0.76]
 * @param {object} [o.table] What else it is told, or another `thing` whose top is as high. @param {string | object | object[]} [o.goods='folded'] As `shelfGoods` takes them.
 * @param {object} [o.laid] What else the goods are told, `{ colors, run, full, tickets }`.
 * @param {number} [o.under=0] The height of a lower board with goods too, metres; 0 for none.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function goodsTables({ places, wide = 1.6, deep = 0.85, high = 0.76, table, goods = 'folded', laid: told, under = 0 }) {
  const pile = { thing: 'goodsLaid', wide: wide - 0.14, deep: deep - 0.1, high: 0.4, goods, ...told, places };
  return [
    { thing: 'table', wide, deep, high, ...table, places },
    { ...pile, y: high },
    ...(under ? [{ thing: 'plinth', wide: wide - 0.3, deep: deep - 0.3, high: under, foot: 0, color: table?.wood, of: 'wood', places }, { ...pile, wide: wide - 0.4, deep: deep - 0.34, high: high - under - 0.16, y: under }] : []), // prettier-ignore
  ];
}

/**
 * Figures in a row on a low block, as in a window.
 *
 * @param {object} o
 * @param {number[]} o.at The block's middle, `[across, in]`. @param {number} [o.turn=0] Which way they look: at 0 out of the front.
 * @param {object[]} o.wears One for each: its words, `{ coat, skirt, legs, skin, hem, high }`. @param {number} [o.every=0.72] Metres from one to the next.
 * @param {object | null} [o.block] What the `plinth` under them is told, `{ high, color, wide, deep }`; null for none.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function figures({ at, turn = 0, wears, every = 0.72, block = {} }) {
  const stand = { ...BLOCK, wide: wears.length * every + 0.1, deep: 0.7, ...block },
    y = block ? stand.high : 0;
  return laid(
    [
      ...(block ? [{ thing: 'plinth', ...stand, places: [[0, 0]] }] : []),
      // none stands quite as the next
      ...wears.map((told, i) => ({
        ...{ thing: 'dressForm', y, ...told },
        places: [[(i - (wears.length - 1) / 2) * every, 0.06 * Math.sin(i * 4.1), 0.34 * Math.sin(i * 2.7 + 0.6)]],
      })),
    ],
    at,
    turn,
  );
}

/**
 * Where one pays: a counter with its tills, room for who sells, and behind them a panel of its own with a name on it.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the panel's back, `[across, in]`. @param {number} [o.turn=0] Which way the counter looks.
 * @param {number} [o.wide=3.2] Of the counter, metres. @param {number} [o.tills=1] @param {number} [o.off=1.45] From the panel to the counter's middle.
 * @param {object} [o.counter] What else each `shopCounter` is told, `{ color, top, panel }`.
 * @param {object | null} [o.wall] The panel: `{ wide, high, color, of }`; null for none. @param {string | null} [o.name] What it says. @param {object} [o.letters] How: any word of `wallName`.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function payDesk({ at, turn = 0, wide = 3.2, tills = 1, off = 1.45, counter, wall = {}, name = null, letters }) {
  const { xs, wide: each } = baysOf(wide, wide / tills),
    panel = { wide: wide + 0.8, ...PANEL, ...wall };
  return laid(
    [
      { thing: 'shopCounter', wide: each - 0.004, ...counter, places: xs.map(x => [x, off]) },
      ...(wall ? [{ thing: 'plinth', ...panel, places: [[0, BACK + panel.deep / 2]] }] : []),
      ...(name ? [{ thing: 'wallName', text: name, ...NAME, ...letters, places: [[0, wall ? BACK + panel.deep : 0]] }] : []), // prettier-ignore
    ],
    at,
    turn,
  );
}

/**
 * Places to try things on, side by side with their backs to a wall: a panel between each two, a curtain before each.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of the row at the wall, `[across, in]`. @param {number} [o.turn=0] Which way they open. @param {number} [o.many=3]
 * @param {number} [o.each=1.05] The breadth of one, metres. @param {number} [o.deep=1.15] @param {number} [o.high=2.25] @param {number} [o.color] Of the panels. @param {number} [o.cloth] Of the curtains.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function fittingRooms({ at, turn = 0, many = 3, each = 1.05, deep = 1.15, high = 2.25, color = 0xe4e0d6, cloth = 0x8d8478 }) {
  const long = many * each,
    xs = evenly(long, each),
    side = { thing: 'plinth', deep, high, foot: 0, wide: 0.05, color };
  return laid(
    [
      { ...side, places: Array.from({ length: many + 1 }, (_, i) => [i * each - long / 2, BACK + deep / 2]) },
      { thing: 'plinth', wide: long + 0.05, deep: 0.06, high: 0.3, foot: 0, color, y: high, places: [[0, BACK + deep - 0.03]] },
      { thing: 'curtain', wide: each - 0.42, long: high - 0.2, y: high - 0.12, left: { cloth }, right: { cloth }, places: xs.map(x => [x, BACK + deep - 0.2]) }, // prettier-ignore
      { thing: 'wallMirror', wide: 0.5, high: 1.6, y: 0.35, places: xs.map(x => [x, BACK]) },
    ],
    at,
    turn,
  );
}
