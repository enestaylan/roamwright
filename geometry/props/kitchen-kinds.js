/**
 * The recipes of a large kitchen's things: a stove with pots on it, a worktop, a sink, a hood, wire shelves and a refrigerator.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { burners, extractHood, legTable, sinkTop, stoveBody, uprightCabinet, wireShelving } from './kitchen-parts.js';
import { vessel } from './vessel-parts.js';

const POT = [
  [0.96, 0],
  [1, 0.03],
  [1, 0.94],
  [1.04, 1],
];

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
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
  extractHood: { title: 'Hood over a stove', hangs: true, bars: false, recipe: { hood: { part: extractHood } } },
  wireShelves: { title: 'Wire shelves', recipe: { shelves: { part: wireShelving } } },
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
};
