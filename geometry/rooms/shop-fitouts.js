/**
 * Whole shops told by a few words each: one that sells clothes, one of shelves to walk between (a chemist's, toys, things for the house), one of counters and tables (telephones, watches, spectacles, chocolate) and one
 * that shows rooms as at home. A shop's own colours, goods, names and furniture make it itself; the sets are those of `shop-sets.js`. Rows come in the room's own measure and `fromFront` lays them in the plan.
 *
 * ```js
 * import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
 * import { clothesHouse, shelfHouse } from 'roamwright/geometry/rooms/shop-fitouts.js';
 *
 * const NAVY = [0x31405a, 0x5f7ea6, 0xe2dfd6];
 * const jeans = clothesHouse({ wide: 12, deep: 11, colors: NAVY, wears: [{ coat: NAVY[1], legs: NAVY[0] }], desk: { name: 'INDIGO' } });
 * const chemist = shelfHouse({ wide: 8, deep: 11, stock: ['boxes', 'bottles'], head: { names: ['SKIN', 'HAIR'], lit: 0xe0405a } });
 * const rooms = [
 *   { name: 'jeans', towards: '-z', things: fromFront({ area: [0, 0, 12, 11], towards: '-z' }, jeans) }, // open at z = 11
 *   { name: 'chemist', towards: '-z', things: fromFront({ area: [12, 0, 20, 11], towards: '-z' }, chemist) },
 * ];
 * ```
 *
 * @level place
 * @need a row of shops of which each is itself, told by what it sells and its colours
 * @module
 */
import { evenly } from './dining-sets.js';
import { clothesWall, figures, fittingRooms, goodsTables, islands, payDesk, wallBays } from './shop-sets.js';

const RIGHT = Math.PI / 2, // from the left wall to the right
  LEFT = -RIGHT,
  IN = Math.PI,
  WALL = 0.09, // metres from the middle of a wall to its face, and a hair
  ENTRY = 2.5, // free inside the front, metres
  FAR = 2.9; // free before the wall at the back, for the desk and who sells

// Colours of what is not told: a sofa, the rug under it, the board behind a bed.
const SOFA = 0xb09a80,
  RUG = { border: 0x6a6258, cloth: 0xb8ada0, yarn: 0xd0c8bc },
  HEADBOARD = 0x9a8c7c;

// Middles of units in a field of the floor, row by row from the front.
const fieldOf = (across, inwards) => inwards.flatMap(v => across.map(u => [u, v]));

/** The field of a room between what stands along its walls: middles across it, and from the entry to the desk. */
function spread({ wide, deep }, [beside, aisle], { edge = 1.9, entry = ENTRY, far = FAR } = {}) {
  const [across, inwards] = [Math.max(0.2, wide - edge * 2), Math.max(0.2, deep - entry - far)];
  return [evenly(across, beside).map(u => u + wide / 2), evenly(inwards, aisle).map(v => v + entry + inwards / 2)];
}

/**
 * Where the figures of a window stand: a block to either side of the door, as many on each as fit.
 *
 * @param {object} o
 * @param {number} o.wide Of the shop, metres. @param {number} [o.door=0.5] Where its door is, from the left, 0 to 1, and @param {number} [o.clear=1.5] how far from its middle nothing stands.
 * @param {object[]} o.wears What figures wear, in turn, as `figures` has them. @param {number} [o.most=3] On one block. @param {object} [o.block] What that is told.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function windowFigures({ wide, door = 0.5, clear = 1.5, wears, most = 3, block }) {
  const at = Math.min(wide - clear, Math.max(clear, door * wide));
  return [
    [0.3, at - clear],
    [at + clear, wide - 0.3],
  ].flatMap(([from, to], side) => {
    const many = Math.min(most, Math.floor((to - from) / 0.75));
    return many < 1 ? [] : figures({ at: [(from + to) / 2, 0.85], wears: Array.from({ length: many }, (_, i) => wears[(i + side * most) % wears.length]), block }); // prettier-ignore
  });
}

/**
 * A field of a floor for clothes: rails, tables with piles and pairs of figures, by turns.
 *
 * @param {object} o
 * @param {number[]} o.across @param {number[]} o.inwards Where its columns and its rows are, metres from the left and metres in. @param {number[]} o.colors Of what hangs. @param {number[]} [o.folded] Of what is folded.
 * @param {('rail' | 'table' | 'figures')[]} [o.floor=['rail', 'table']] What stands there, in turn along a row; the next row begins `shift` further on. @param {number} [o.shift=1]
 * @param {object[]} [o.wears=[{}]] What figures wear. @param {object} [o.rail] What a `clothesRail` is told. @param {object} [o.table] The tables, as `goodsTables` has them.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function clothesField({
  across,
  inwards,
  colors,
  folded = colors,
  floor = ['rail', 'table'],
  shift = 1,
  wears = [{}],
  rail,
  table,
}) {
  const spots = inwards.flatMap((v, row) => across.map((u, i) => ({ place: [u, v], kind: floor[(i + row * shift) % floor.length] }))),
    of = kind => spots.filter(spot => spot.kind === kind).map(({ place }) => place),
    tables = of('table');
  return [
    { thing: 'clothesRail', wide: 1.5, high: 1.42, goods: { goods: 'hung', colors }, ...rail, places: of('rail') },
    ...(tables.length ? goodsTables({ ...table, places: tables, laid: { colors: folded, ...table?.laid } }) : []),
    ...of('figures').flatMap((at, i) => figures({ at, wears: [0, 1].map(k => wears[(i + k) % wears.length]) })),
  ].filter(({ places }) => places.length);
}

/**
 * A shop of clothes: rails and folded ones along its walls under pictures, rails and tables on the floor by turns, figures in the window, the desk at the back and beside it where one tries things on.
 *
 * @param {object} o
 * @param {number} o.wide @param {number} o.deep The room's, metres. @param {number} [o.door] Where its door is, from the left, 0 to 1.
 * @param {number[]} o.colors Of what hangs. @param {number[]} [o.folded] Of what is folded. @param {object[]} [o.wears] What the figures wear.
 * @param {('rail' | 'shelf' | 'rails')[]} [o.bays] Of its walls, in turn. @param {('rail' | 'table' | 'figures')[]} [o.floor=['rail', 'table']] What stands on the floor, in turn.
 * @param {number[]} [o.every=[2.7, 2.5]] From one to the next, across and inwards. @param {object} [o.metal] Of rails and shelves, as `clothesWall` has it. @param {object} [o.table] Of its tables, as `goodsTables` has it.
 * @param {object | null} [o.pictures] @param {object} [o.desk] As `payDesk` has it. @param {number} [o.rooms=3] To try things on in. @param {object} [o.fitting] What else those are told.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function clothesHouse({
  wide,
  deep,
  door,
  colors,
  folded,
  wears,
  bays,
  floor = ['rail', 'table'],
  every = [2.7, 2.5],
  metal,
  table,
  pictures,
  desk,
  rooms = 3,
  fitting,
}) {
  const [across, inwards] = spread({ wide, deep }, every),
    long = deep - 1.9,
    side = { long, bays, colors, folded, metal, pictures },
    rail = metal?.color === undefined ? {} : { color: metal.color },
    behind = wide - 0.6 - (rooms * 1.05) / 2;
  return [
    ...clothesWall({ ...side, at: [WALL, 1.6 + long / 2], turn: RIGHT }),
    ...clothesWall({ ...side, at: [wide - WALL, 1.6 + long / 2 - (rooms ? 0.7 : 0)], long: long - (rooms ? 1.4 : 0), turn: LEFT }),
    ...clothesField({ across, inwards, colors, folded, floor, wears, rail, table }),
    ...(wears ? windowFigures({ wide, door, wears }) : []),
    ...payDesk({ at: [rooms ? Math.max(2.3, wide * 0.36) : wide / 2, deep - WALL], wide: Math.min(3.2, wide * 0.3), ...desk }),
    ...(rooms ? fittingRooms({ at: [behind, deep - WALL], many: rooms, ...fitting }) : []),
  ].filter(({ places }) => places.length); // prettier-ignore
}

/**
 * A shop of shelves: bays along three walls under a lit band with what each holds, runs of shelves inwards to walk between, the desk by the door or at the back.
 *
 * @param {object} o
 * @param {number} o.wide @param {number} o.deep The room's, metres. @param {Array<string | object | object[]>} o.stock Its goods, a bay's in turn.
 * @param {object} [o.shelf] What its shelves are told, `{ metal, edge }`. @param {object | null} [o.head] The band of the side walls, as `litBand` has it. @param {object | null} [o.back] The same for the one at the back.
 * @param {number} [o.high=2.2] Of the wall's shelves. @param {number} [o.each=1.2] The breadth of a bay.
 * @param {{ high?: number, long?: number, beside?: number, stock?: Array, shelf?: object }} [o.runs] The shelves on the floor: `beside` from one run to the next.
 * @param {'back' | 'left' | 'right'} [o.pays='back'] Where the desk is: at the back or beside the front. @param {object} [o.desk] As `payDesk` has it.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function shelfHouse({ wide, deep, stock, shelf, head = {}, back = head, high = 2.2, each = 1.2, runs = {}, pays = 'back', desk }) {
  const { high: low = 1.5, beside = 2.35, stock: own = stock, shelf: metal = shelf } = runs,
    atBack = pays === 'back',
    // before a wall with the desk its shelves begin behind that
    from = way => (pays === way ? 4.2 : 1.5),
    side = (way, u, turn) => {
      const long = deep - from(way) - 0.5;
      return wallBays({ at: [u, from(way) + long / 2], turn, long, each, high, stock, shelf, head });
    },
    far = atBack ? FAR : 1.9,
    entry = 2.6,
    inwards = runs.long ?? deep - entry - far,
    many = Math.max(1, Math.floor((wide - 3.4) / beside) + 1),
    across = evenly(many * beside, beside).map(u => u + wide / 2),
    pay = { wide: 2.4, ...desk },
    // between the panel behind the desk and the shelves in the corner
    aside = [(pay.wall?.wide ?? pay.wide + 0.8) / 2 + 0.12, wide / 2 - 0.5],
    free = aside[1] - aside[0];
  return [
    ...side('left', WALL, RIGHT),
    ...side('right', wide - WALL, LEFT),
    ...(atBack
      ? free > 0.8
        ? [-1, 1].flatMap(way => wallBays({ at: [wide / 2 + (way * (aside[0] + aside[1])) / 2, deep - WALL], long: free, each, high, stock, shelf, head: back }))
        : []
      : wallBays({ at: [wide / 2, deep - WALL], long: wide - 1, each, high, stock: stock.toReversed(), shelf, head: back })),
    ...islands({ places: across.map(u => [u, entry + inwards / 2, RIGHT]), long: inwards, each, high: low, stock: own, shelf: metal }),
    ...payDesk({ at: atBack ? [wide / 2, deep - WALL] : [pays === 'left' ? WALL : wide - WALL, 2.4], turn: { back: 0, left: RIGHT, right: LEFT }[pays], ...pay }),
  ]; // prettier-ignore
}

/**
 * A shop of counters and tables: goods in lit bays along the side walls, tables or cases on the floor with what one may try, a long desk at the back.
 *
 * @param {object} o
 * @param {number} o.wide @param {number} o.deep The room's, metres. @param {Array<string | object | object[]>} o.stock Of the bays along the walls, in turn.
 * @param {object} [o.shelf] What those are told. @param {number} [o.high=2.1] @param {number} [o.each=1.2] @param {object | null} [o.head] The band over them.
 * @param {object[]} o.tables What stands on the floor, in turn: `{ thing, seats?, ...words }`, with `goods` a table as `goodsTables` has it. @param {number[]} [o.every=[2.9, 2.4]] From one to the next, across and inwards.
 * @param {object} [o.desk] As `payDesk` has it.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function counterHouse({ wide, deep, stock, shelf, high = 2.1, each = 1.2, head = {}, tables, every = [2.9, 2.4], desk }) {
  const long = deep - 2.6,
    side = { long, each, high, stock, shelf, head },
    spots = fieldOf(...spread({ wide, deep }, every, { edge: 1.6 }));
  return [
    ...wallBays({ ...side, at: [WALL, 1.4 + long / 2], turn: RIGHT }),
    ...wallBays({ ...side, at: [wide - WALL, 1.4 + long / 2], turn: LEFT }),
    ...tables.flatMap(({ seats, bears = [], turn = 0, ...told }, k) => {
      const places = spots.filter((_, i) => i % tables.length === k).map(at => [...at, turn]);
      if (!places.length) return [];
      return [
        ...(told.goods && !told.thing ? goodsTables({ ...told, places }) : [{ ...told, places }]),
        ...(seats ? [{ ...seats, places: places.map(([u, v]) => [u, v - 0.72, IN]) }] : []),
        ...bears.map(({ along = 0, off = 0, ...thing }) => ({ ...thing, places: places.map(([u, v]) => [u + along, v + off, 0]) })),
      ];
    }),
    ...payDesk({ at: [wide / 2, deep - WALL], wide: Math.min(wide - 2.4, 4.4), tills: wide > 7 ? 2 : 1, ...desk }),
  ]; // prettier-ignore
}

/**
 * Seats round a low table on a rug, as in a room at home: a long sofa, two tub chairs across from it, a table with a bowl.
 *
 * @param {object} o
 * @param {number[]} o.at The rug's middle, `[across, in]`. @param {number} [o.turn=0] Which way the sofa looks. @param {number} [o.cloth=0xb09a80] Its colour. @param {number} [o.pad] Of its cushions.
 * @param {object} [o.rug] What that is told. @param {object} [o.chair] What stands across from the sofa. @param {object} [o.table] The low one.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function sittingGroup({ at: [u, v], turn = 0, cloth = SOFA, pad, rug, chair, table }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    put = (x, z, yaw = 0) => [u + x * cos + z * sin, v + x * sin - z * cos, yaw + turn];
  return [
    { thing: 'rug', wide: 3, deep: 2.1, ...RUG, ...rug, places: [put(0, 0)] },
    { thing: 'sofa', seats: 3, each: 0.72, deep: 0.92, cloth, ...(pad !== undefined && { pad }), places: [put(0, -1.15)] },
    { thing: 'rimmedTable', wide: 0.95, high: 0.38, ...table, places: [put(0, 0.05)] },
    { thing: 'tubChair', cloth, ...chair, places: [put(-0.75, 1.25, IN + 0.25), put(0.75, 1.25, IN - 0.25)] },
  ];
}

/**
 * A bed made up, between two low chests with a lamp hung over each.
 *
 * @param {object} o
 * @param {number[]} o.at The middle of its head, at the wall behind it, `[across, in]`. @param {number} [o.turn=0] Which way its foot points. @param {object} [o.bed] What it is told. @param {object} [o.head] The board behind it, a `plinth`.
 * @param {object} [o.chest] What the chests are told. @param {object} [o.lamp] And the lamps. @param {number} [o.y=4.2] The ceiling's height.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function madeBed({ at: [u, v], turn = 0, bed, head, chest, lamp, y = 4.2 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    put = (x, z, yaw = 0) => [u + x * cos + z * sin, v + x * sin - z * cos, yaw + turn],
    sides = [put(-1.25, 0.32), put(1.25, 0.32)];
  return [
    { thing: 'plinth', wide: 1.9, deep: 0.1, high: 1.15, foot: 0, color: HEADBOARD, ...head, places: [put(0, 0.08)] },
    { thing: 'bed', wide: 1.6, long: 2, ...bed, places: [put(0, 1.2)] },
    { thing: 'chestOfDrawers', wide: 0.55, deep: 0.42, high: 0.5, ...chest, places: sides },
    { thing: 'shadeLamp', y, drop: y - 1.45, wide: 0.26, high: 0.24, ...lamp, places: sides },
  ];
}
