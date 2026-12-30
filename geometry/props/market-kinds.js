/**
 * The recipes of a supermarket and of a hall of shops: long shelves, cold cabinets, freezers, stands of fruit, bread and fish, counters under glass, the till with its belt, trolleys and
 * baskets, boards over the aisles, posters with a price, the names of departments along a wall; a shop's front with its name, panels, an open ceiling.
 *
 * What a world sells is its own: `goods` takes its rows (`geometry/props/goods-shelves.js`), and a room that has a painter for them (`rendering/props/goods-stock.js`) draws thousands.
 *
 * @level whole
 * @module
 */
import { crossSign, footKerb, glowBox, gridCeiling, hungBoard, patchPanels, shopFront, wallBand } from './arcade-parts.js';
import { beltCounter, handBaskets, laneSign, trolleys, watchedWay } from './checkout-parts.js';
import { clothesRail, dressForm } from './clothes-parts.js';
import { coolChest, coolWall } from './cold-parts.js';
import { FITTED } from './craft.js';
import { displayShelves, shelfGoods } from './goods-shelves.js';
import { iceBed, layGoods, leaningBeds, pallet } from './laid-goods.js';
import { till } from './meeting-parts.js';
import { counterCase, glassGuard, sunkPans } from './serving-parts.js';
import { serviceMachine } from './service-machine-parts.js';
import { letterRow } from './stroke-letters.js';

const APPLE = { form: 'ball', wide: 0.075, high: 0.073, deep: 0.07, color: 0xb3261e },
  LEMON = { form: 'ball', wide: 0.062, high: 0.07, deep: 0.058, color: 0xe6c02f },
  PEPPER = { form: 'ball', wide: 0.07, high: 0.09, deep: 0.06, color: 0x3f7a35 },
  LOAF = { form: 'loaf', wide: 0.13, high: 0.26, deep: 0.09, color: 0xb5793b },
  // bass and bream, red mullet, mackerel
  FISH = [
    { form: 'fish', wide: 0.09, high: 0.33, deep: 0.05, color: 0x9aa6ad, gloss: 0.9 },
    { form: 'fish', wide: 0.06, high: 0.19, deep: 0.036, color: 0xc4685a, gloss: 0.9 },
    { form: 'fish', wide: 0.065, high: 0.28, deep: 0.042, color: 0x5d7680, gloss: 0.9 },
  ],
  // steaks, legs of a hen, mince
  CUTS = [
    { form: 'loaf', wide: 0.13, high: 0.19, deep: 0.03, color: 0x9c2b28, gloss: 0.7 },
    { form: 'head', wide: 0.09, high: 0.15, deep: 0.06, color: 0xe0b498, gloss: 0.6 },
    { form: 'tray', wide: 0.17, high: 0.21, deep: 0.05, color: 0xb84a40, gloss: 0.6 },
  ],
  PACK = { form: 'pack', wide: 0.17, high: 0.22, deep: 0.05, color: 0x3a6ea5 };

// Words painted or lit on a joint, no larger than it has room for.
const words = (on, more) => ({ part: letterRow, on, text: 'A', high: 0.2, fit: 1.4, ...more });
const upright = { wide: null, deep: null, high: null },
  GUARDED = 0.11, // metres a kerb with its bumper stands out of a face
  kerbOn = on => ({ part: footKerb, on, wide: null, out: GUARDED }),
  // beds that lean, one row over the other, and trolleys pushed into each other, whose joint is under the handle
  bedsOf = ({ wide = 2.4, deep = 0.62, rows = 2, low = 0.42, step = 0.26, lean = 0.3, sides = 1 }) => {
    const total = rows * deep * Math.cos(lean) * sides;
    return { wide, deep: total + 0.05, high: low + (rows - 1) * step + deep * Math.sin(lean) + 0.13 };
  },
  trolleysOf = ({ count = 1, every = 0.24, long = 0.92, wide = 0.56, high = 1.02 }) => ({
    wide: wide + 0.03,
    deep: (count - 1) * every + long + 0.03,
    high,
    back: 0.02,
  }),
  HANDLES = 0.05, // and those of its glass doors
  TOP_OUT = 0.02, // and the top of a counter
  // the room of what stands with its back to a wall and a kerb before it; `kerb: null` leaves that out
  runOf =
    usual =>
    ({ wide = usual.wide, deep = usual.deep, high = usual.high, doors = 0, kerb }) => ({
      wide,
      deep: deep + 0.02 + (kerb === null ? (doors ? HANDLES : TOP_OUT) : (kerb?.out ?? GUARDED)),
      high,
      back: deep / 2 + 0.02,
    });

// What is done before a shelf, before a counter and behind it, each with how often.
const CHOOSES = { choose: 6, rest: 2, phone: 0.3 },
  WAITS = { rest: 5, phone: 0.5 },
  SERVES = { serve: 5, rest: 2 };

/**
 * The recipes of a supermarket and of a hall of shops, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, stands?: import('../rooms/stands.js').StandRow[], recipe: object }>}
 */
export const MARKET = {
  longShelves: {
    title: 'Long shelves of a supermarket',
    stands: [
      { side: 'front', does: CHOOSES },
      { side: 'back', does: CHOOSES },
    ],
    takesRoom: ({ wide = 6, deep = 0.45, high = 1.95, sides = 2 }) => ({
      wide,
      deep: deep * sides + 0.02,
      high,
      back: sides === 2 ? deep + 0.01 : 0.02,
    }),
    usual: { wide: 6, deep: 0.45, high: 1.95, shelves: 6, sides: 2, bays: 1.25, metal: 0xdcdedc, edge: 0xb9bdbf },
    recipe: { shelves: { part: displayShelves } },
  },
  coolShelves: {
    title: 'Wall of cold shelves',
    stands: [{ side: 'front', does: CHOOSES }],
    takesRoom: runOf({ wide: 2.5, deep: 0.95, high: 2.05 }),
    recipe: { case: { part: coolWall }, goods: { part: shelfGoods, on: 'case.boards', ...upright }, kerb: kerbOn('case.front') },
  },
  coolDoors: {
    title: 'Freezer with glass doors',
    stands: [{ side: 'front', does: CHOOSES }],
    takesRoom: runOf({ wide: 2.4, deep: 0.95, high: 2.05 }),
    usual: { wide: 2.4, doors: 3, shelves: 5 },
    recipe: { case: { part: coolWall }, goods: { part: shelfGoods, on: 'case.boards', ...upright }, kerb: kerbOn('case.front') },
  },
  coolChest: {
    // a kerb before each of its sides, since it is chosen from both
    takesRoom: ({ wide = 2.4, deep = 1, high = 0.88 }) => ({ wide, deep: deep + 2 * GUARDED + 0.02, high }),
    title: 'Freezer chest',
    stands: [
      { side: 'front', does: CHOOSES },
      { side: 'back', does: CHOOSES },
    ],
    recipe: {
      chest: { part: coolChest },
      goods: { part: layGoods, on: 'chest.wells', ...FITTED, goods: PACK, piled: 6 },
      kerb: kerbOn('chest.sides'),
    },
  },
  fruitStand: {
    title: 'Stand of fruit and vegetables',
    stands: [{ side: 'front', does: CHOOSES }],
    takesRoom: bedsOf,
    usual: { wide: 2.4, rows: 2 },
    recipe: {
      stand: { part: leaningBeds },
      goods: { part: layGoods, on: 'stand.beds', ...FITTED, goods: [APPLE, LEMON, PEPPER], piled: 2 },
    },
  },
  breadStand: {
    title: 'Stand of bread',
    stands: [{ side: 'front', does: CHOOSES }],
    takesRoom: bedsOf,
    usual: { wide: 1.8, rows: 3, deep: 0.5, crateColor: 0x8a6238, low: 0.5, step: 0.3, lean: 0.35 },
    recipe: { stand: { part: leaningBeds }, goods: { part: layGoods, on: 'stand.beds', ...FITTED, goods: LOAF, piled: 1 } },
  },
  fishCounter: {
    title: 'Fish on ice',
    stands: [
      { side: 'front', does: WAITS },
      { side: 'back', apart: 9, staff: 'butcher', does: SERVES },
    ],
    takesRoom: runOf({ wide: 2.4, deep: 1.05, high: 0.86 }),
    usual: { wide: 2.4, deep: 1.05, high: 0.86 },
    recipe: {
      case: { part: counterCase, opened: 0.86, shelves: 0, color: 0xdfe4e4 },
      ice: { part: iceBed, on: 'case.opening', wide: null, deep: null, high: 0.03 },
      fish: { part: layGoods, on: 'ice.top', ...FITTED, goods: FISH, each: 0.8, piled: 1 },
      guard: { part: glassGuard, on: 'case.top', ...FITTED, high: 0.36, lean: 0.5, open: 0.05 },
      kerb: kerbOn('case.front'),
    },
  },
  // cheese, olives, salads: in pans under glass
  freshCounter: {
    title: 'Counter of cheese and olives',
    stands: [
      { side: 'front', does: WAITS },
      { side: 'back', apart: 9, staff: 'server', does: SERVES },
    ],
    takesRoom: runOf({ wide: 2.4, deep: 0.95, high: 0.92 }),
    usual: { wide: 2.4, deep: 0.95, high: 0.92 },
    recipe: {
      case: { part: counterCase, opened: 0.74, shelves: 0, color: 0xe4e2dc },
      pans: {
        part: sunkPans,
        on: 'case.opening',
        ...FITTED,
        food: [0x2c2a22, 0x7d8a35, 0xf0ead6, 0x51331f, 0xece6d4, 0xb4512c],
        lumps: 0.02,
        full: 0.95,
      },
      guard: { part: glassGuard, on: 'case.top', ...FITTED, high: 0.46, lean: 0.35, open: 0.05 },
      kerb: kerbOn('case.front'),
    },
  },
  meatCounter: {
    title: 'Counter of meat',
    stands: [
      { side: 'front', does: WAITS },
      { side: 'back', apart: 9, staff: 'butcher', does: SERVES },
    ],
    takesRoom: runOf({ wide: 2.4, deep: 0.95, high: 0.92 }),
    usual: { wide: 2.4, deep: 0.95, high: 0.92 },
    recipe: {
      case: { part: counterCase, shelves: 0, color: 0xe4e2dc },
      cuts: { part: layGoods, on: 'case.top', wide: null, deep: 0.62, goods: CUTS, each: 0.55, piled: 1 },
      guard: { part: glassGuard, on: 'case.top', ...FITTED, high: 0.46, lean: 0.35, open: 0.05 },
      kerb: kerbOn('case.front'),
    },
  },
  checkout: {
    title: 'Till with a belt',
    stands: [
      { side: 'front', along: 0.6, off: 0.42, does: WAITS, line: { towards: -1, long: 5.4, through: 0.9 } },
      { side: 'back', along: 0.6, off: -0.12, staff: 'cashier', does: { scan: 6, rest: 1 } },
    ],
    takesRoom: ({ wide = 3.4, deep = 0.62, high = 0.96, wing = 0.5 }) => ({ wide, deep: deep + wing, high, back: deep / 2 + wing }),
    barsBy: ['counter.body'],
    recipe: {
      counter: { part: beltCounter },
      till: { part: till, on: 'counter.till', wide: 0.34, deep: 0.3, high: 0.4, drawer: 0.02 },
      sign: { part: laneSign, on: 'counter.mast', wide: 0.34 },
      number: words('sign.faces', { text: '1', high: 0.2, fit: 0.24, color: 0xffffff }),
      goods: { part: shelfGoods, on: 'counter.belt', wide: 0.8, deep: 0.26, high: 0.3, run: 1, goods: ['boxes', 'bottles', 'tins'] },
    },
  },
  shoppingTrolley: { title: 'Shopping trolley', takesRoom: trolleysOf, recipe: { trolley: { part: trolleys } } },
  trolleyRow: { title: 'Row of trolleys', takesRoom: trolleysOf, usual: { count: 8 }, recipe: { trolley: { part: trolleys } } },
  handBaskets: { title: 'Pile of baskets', recipe: { baskets: { part: handBaskets } } },
  watchedWay: {
    title: 'Posts that watch a way out',
    takesRoom: ({ wide = 1.6, deep = 0.4, high = 1.55, thick = 0.035 }) => ({ wide: wide + thick + 0.18, deep: deep + 0.1, high }),
    barsBy: ['way.posts'],
    recipe: { way: { part: watchedWay } },
  },
  palletPile: {
    title: 'Goods on a pallet',
    usual: { wide: 1.2, deep: 0.8 },
    recipe: {
      pallet: { part: pallet, high: 0.144 },
      goods: {
        part: shelfGoods,
        on: 'pallet.top',
        wide: null,
        deep: null,
        high: 0.9,
        goods: { form: 'carton', wide: 0.3, high: 0.22, deep: 0.26, gap: 0.004, layers: 3, run: 9, color: 0xb08d62 },
      },
    },
  },
  aisleBoard: {
    title: 'Board over an aisle',
    bars: false,
    recipe: {
      board: { part: hungBoard },
      words: words('board.lines', { high: 0.17, color: 0xf4f2ea }),
      number: words('board.ends', { high: 0.28, color: 0xf4f2ea, stroke: 0.2 }),
    },
  },
  pricePoster: {
    title: 'Poster with a price',
    hangs: true,
    bars: false,
    usual: { wide: 0.6, high: 0.84, thick: 0.012, drop: 0.9, head: 0.24, color: 0xf6d13c, band: 0xb3262b },
    recipe: {
      board: { part: hungBoard },
      title: words('board.heads', { high: 0.09, fit: 0.5, color: 0xffffff }),
      price: words('board.lines', { text: '1', high: 0.24, fit: 0.5, stroke: 0.19, color: 0xb3262b }),
    },
  },
  departmentBand: {
    title: 'Name of a department along a wall',
    hangs: true,
    bars: false,
    recipe: { band: { part: wallBand }, words: words('band.name', { high: 0.28, fit: 5, stroke: 0.17, out: 0.02, color: 0x24493a }) },
  },
  crossSign: {
    // a cross standing out from the wall on an arm, as tall as it is long
    takesRoom: ({ wide = 0.8, out = 0.12, thick = 0.14 }) => ({ wide: thick, deep: out + wide, high: wide, back: 0 }),
    title: "Chemist's lit cross",
    hangs: true,
    bars: false,
    recipe: { sign: { part: crossSign } },
  },
  bankMachine: {
    title: "Bank's machine",
    stands: [{ side: 'front', does: { pick: 5, rest: 1 } }],
    takesRoom: ({ wide = 0.75, deep = 0.6, high = 2.05 }) => ({ wide, deep, high, back: 0 }),
    recipe: {
      machine: { part: serviceMachine },
      name: words('machine.head', { text: 'BANK', high: 0.13, fit: 0.6, of: 'glow', color: 0xffffff }),
    },
  },
  ticketMachine: {
    title: 'Ticket machine',
    stands: [{ side: 'front', does: { pick: 5, rest: 1 } }],
    takesRoom: ({ wide = 0.7, deep = 0.5, high = 1.9 }) => ({ wide, deep, high, back: 0 }),
    usual: { wide: 0.7, deep: 0.5, high: 1.9, head: 0.22, screen: [0.48, 0.44], keys: 0, color: 0x3c4246, lit: 0xd8a02a },
    recipe: {
      machine: { part: serviceMachine },
      name: words('machine.head', { text: 'TICKETS', high: 0.1, fit: 0.56, of: 'glow', color: 0x1a1a1a }),
    },
  },
  kerb: {
    // along a face, standing out of it as far as its bumper does (2.5 m where no face says)
    takesRoom: ({ wide = 2.5, out = GUARDED, up = 0.26, bumper = 0.07 }) => ({ wide, deep: out, high: up + bumper / 2, back: 0 }),
    title: 'Kerb with a bumper',
    bars: false,
    recipe: { kerb: { part: footKerb } },
  },
  shopFront: {
    title: 'Front of a shop',
    takesRoom: ({ wide = 6, deep = 0.14, high = 4 }) => ({ wide, deep, high }),
    barsBy: ['front.bars'],
    recipe: { front: { part: shopFront }, name: words('front.name', { high: 0.34, fit: 5, of: 'glow', color: 0xf4f2ea, out: 0.02 }) },
  },
  clothesRail: {
    title: 'Rail of clothes',
    stands: [
      { side: 'front', does: { pick: 5, rest: 1 } },
      { side: 'back', does: { pick: 5, rest: 1 } },
    ],
    takesRoom: ({ wide = 1.5, deep = 0.5, high = 1.5, wall = false }) => ({ wide, deep, high, back: wall ? 0 : deep / 2 }),
    recipe: {
      rail: { part: clothesRail },
      goods: {
        part: shelfGoods,
        on: 'rail.hung',
        ...upright,
        goods: 'hung',
        colors: [0x2f3f55, 0x7a2a34, 0xb9a58a, 0x34383a, 0xd9d4c8, 0x51683f, 0x9a6b3c],
      },
    },
  },
  dressForm: {
    title: 'Figure in a window',
    takesRoom: ({ high = 1.78 }) => ({ wide: high * 0.31, deep: 0.34, high }),
    recipe: { figure: { part: dressForm } },
  },
  patchPanels: { title: 'Wall of framed panels', bars: false, usual: { wide: 4, high: 3 }, recipe: { panels: { part: patchPanels } } },
  gridCeiling: { title: 'Open grid ceiling', bars: false, recipe: { grid: { part: gridCeiling } } },
  glowBox: { title: 'Box of light', bars: false, recipe: { box: { part: glowBox } } },
};
