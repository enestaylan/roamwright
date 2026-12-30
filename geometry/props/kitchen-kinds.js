/**
 * The recipes of a large kitchen's things: a stove with pots on it, a worktop, a sink, a hood, wire shelves, a refrigerator, and the machines of one that
 * feeds hundreds.
 *
 * @level whole
 * @module
 */
import { airDuct, drinksTap, floorDrain, hoodWasher, steamOven, tiltKettle } from './canteen-machine-parts.js';
import { bottleRows } from './cookware-parts.js';
import { FITTED } from './craft.js';
import { steelCase } from './desk-parts.js';
import { burners, extractHood, legTable, sinkTop, stoveBody, uprightCabinet, wireShelving } from './kitchen-parts.js';
import { STEEL } from './sheet-metal.js';
import { spread } from './spread.js';
import { vessel } from './vessel-parts.js';

const POT = [
  [0.96, 0],
  [1, 0.03],
  [1, 0.94],
  [1.04, 1],
];

const pot = (wide, high, color, closed = true) => ({
    takesRoom: () => ({ wide: wide * 1.04, deep: wide * 1.04, high }),
    recipe: { pot: { part: vessel, outline: POT, wide, high, thick: 0.004, wear: 0, of: 'polished', color, closed } },
  }),
  POTS = [pot(0.36, 0.28, 0xb0b4b4), pot(0.4, 0.14, 0xa7abab, false), pot(0.3, 0.24, 0xb9bcbb), pot(0.32, 0.12, 0xc3c0b6, false), pot(0.24, 0.2, 0xa9acac)], // prettier-ignore
  CHERRY = 0x7a2f1c, // the fronts of a fitted kitchen
  CANS = [0xc8ccca, 0xb3372c, 0xd9d2bd, 0x3d6b45, 0xc99a3a, 0xb9bfc0];

/**
 * The recipes of a large kitchen's things, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const KITCHEN = {
  stove: {
    takesRoom: ({ wide = 1.6, deep = 0.85, high = 0.88 }) => ({ wide, deep: deep + 0.07, high, back: deep / 2 }),
    title: 'Stove',
    usual: { wide: 1.6, deep: 0.85, high: 0.88 },
    recipe: { body: { part: stoveBody }, rings: { part: burners, on: 'body.top', ...FITTED } },
  },
  busyStove: {
    takesRoom: ({ wide = 1.6, deep = 0.85, high = 0.88 }) => ({ wide, deep: deep + 0.07, high, back: deep / 2 }),
    title: 'Stove with pots on it',
    usual: { wide: 1.6, deep: 0.85, high: 0.88 },
    recipe: {
      body: { part: stoveBody },
      rings: { part: burners, on: 'body.top', ...FITTED, lit: [0, 1, 3, 6] },
      tall: { part: vessel, on: 'rings.rings.0', outline: POT, wide: 0.34, high: 0.32, thick: 0.004, wear: 0, of: 'polished', color: 0xb3b6b6, full: 0.7, drink: 0xa8652c },
      wide: { part: vessel, on: 'rings.rings.6', outline: POT, wide: 0.36, high: 0.17, thick: 0.004, wear: 0, of: 'polished', color: 0xa9acac, full: 0.6, drink: 0xc9b98a },
      small: { part: vessel, on: 'rings.rings.3', outline: POT, wide: 0.24, high: 0.2, thick: 0.004, wear: 0, of: 'polished', color: 0xb8bbba, closed: true },
    }, // prettier-ignore
  },
  steelTable: { title: 'Steel worktop', recipe: { table: { part: legTable } } },
  steelSink: {
    title: 'Sink with two basins',
    usual: { wide: 1.8, deep: 0.7, high: 0.9 },
    recipe: { legs: { part: legTable, topped: false }, sink: { part: sinkTop, on: 'legs.top', ...FITTED } },
  },
  kitchenCounter: {
    title: 'Kitchen cupboards under a top with a basin',
    takesRoom: ({ wide, deep, high }) => ({ wide, deep: deep + 0.03, high: high + 0.35, back: deep / 2 }), // with its handles and its tap
    usual: { wide: 2.4, deep: 0.62, high: 0.9, color: CHERRY },
    recipe: {
      cases: { part: steelCase, rows: 1, across: 4, doors: 4, drawn: 0.24, plinth: 0.12, under: 0.04, of: 'polished' },
      top: { part: sinkTop, on: 'cases.top', ...FITTED, basins: 1, drain: 0.75, color: 0xe4dfd0, metal: STEEL },
    },
  },
  hungCupboards: {
    title: 'Cupboards hung on a wall',
    takesRoom: ({ wide, deep, high }) => ({ wide, deep: deep + 0.03, high, back: deep / 2 }),
    usual: { wide: 2.4, deep: 0.34, high: 0.68, color: CHERRY },
    recipe: { cases: { part: steelCase, rows: 0, doors: 4, plinth: 0, of: 'polished' } },
  },
  extractHood: { title: 'Hood over a stove', hangs: true, bars: false, recipe: { hood: { part: extractHood } } },
  wireShelves: { title: 'Wire shelves', recipe: { shelves: { part: wireShelving } } },
  potShelves: {
    title: 'Wire shelves with pots',
    recipe: {
      shelves: { part: wireShelving },
      pots: { part: spread, on: 'shelves.boards', ...FITTED, things: POTS, lay: 'row', mixed: true, gap: 0.05 },
    },
  },
  canShelves: {
    title: 'Wire shelves with cans and bottles',
    recipe: {
      shelves: { part: wireShelving },
      cans: { part: bottleRows, on: 'shelves.boards', ...FITTED, each: 0.12, high: 0.3, run: 4, rows: 2, canned: 0.7, colors: CANS },
    },
  },
  refrigerator: {
    takesRoom: ({ wide = 0.75, deep = 0.75, high = 2 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }),
    title: 'Refrigerator',
    recipe: { cabinet: { part: uprightCabinet } },
  },
  glassRefrigerator: {
    takesRoom: ({ wide = 1.2, deep = 0.75, high = 2 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }),
    title: 'Refrigerator with glass doors',
    usual: { wide: 1.2, doors: 2 },
    recipe: { cabinet: { part: uprightCabinet, glazed: true } },
  },
  drinksCabinet: {
    takesRoom: ({ wide = 1.2, deep = 0.75, high = 2 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }),
    title: 'Glass cabinet with drinks',
    usual: { wide: 1.2, doors: 2 },
    recipe: { cabinet: { part: uprightCabinet, glazed: true }, drinks: { part: bottleRows, on: 'cabinet.boards', ...FITTED, high: 0.26 } },
  },
  tiltKettle: {
    takesRoom: ({ wide = 1.2, deep = 0.85, high = 0.92 }) => ({ wide, deep: deep + 0.15, high, back: deep / 2 }),
    title: 'Kettle that tilts',
    recipe: { kettle: { part: tiltKettle } },
  },
  steamOven: {
    takesRoom: ({ wide = 0.9, deep = 0.8, high = 1.75 }) => ({ wide, deep: deep + 0.08, high, back: deep / 2 }),
    title: 'Oven of many trays',
    recipe: { oven: { part: steamOven } },
  },
  hoodWasher: {
    takesRoom: ({ wide = 0.68, deep = 0.72, high = 1.9, bench = 1.1 }) => ({
      wide: wide + bench * 2,
      deep: deep + 0.08,
      high,
      back: deep / 2,
    }),
    title: 'Washer for dishes with its benches',
    recipe: { washer: { part: hoodWasher } },
  },
  juiceTap: {
    takesRoom: ({ tanks = 2, each = 0.26, deep = 0.42, high = 0.62 }) => ({ wide: tanks * each, deep, high }),
    title: 'Juice to be drawn',
    recipe: { tap: { part: drinksTap } },
  },
  teaUrn: {
    takesRoom: ({ tanks = 1, each = 0.34, deep = 0.42, high = 0.62 }) => ({ wide: tanks * each, deep, high }),
    title: 'Urn of tea',
    usual: { tanks: 1, each: 0.34 },
    recipe: { tap: { part: drinksTap, seen: false, round: true } },
  },
  airDuct: {
    takesRoom: ({ long = 6, wide = 0.5 }) => ({ wide: long, deep: wide, high: 0.5 }),
    title: 'Air duct under a ceiling',
    hangs: true,
    bars: false,
    recipe: { duct: { part: airDuct } },
  },
  floorDrain: {
    takesRoom: ({ long = 1.2, wide = 0.25 }) => ({ wide: long, deep: wide, high: 0.01 }),
    title: 'Drain in a floor',
    bars: false,
    recipe: { drain: { part: floorDrain } },
  },
};
