/**
 * The recipes of what stands in a home of today and in a residence of many rooms: machines for the laundry, a cupboard with ovens in it, a wardrobe, a bed on
 * drawers, a run of desks under a shelf of boxes, a small refrigerator.
 *
 * @level whole
 * @module
 */
import { bedding } from './bed-parts.js';
import { FITTED } from './craft.js';
import { panelEnds, steelCase } from './desk-parts.js';
import { drawerBase, frontLoader, ovenPair } from './dwelling-parts.js';
import { uprightCabinet } from './kitchen-parts.js';
import { keptThings } from './lived-parts.js';
import { shelving } from './shelf-parts.js';
import { sheetTop } from './tube-parts.js';

const BIRCH = 0xdcc7a4,
  CHERRY = 0x8f3a24,
  WHITE = 0xe9ebea,
  own = { wide: null, deep: null };

/**
 * The recipes of a dwelling's things, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const DWELLING = {
  washingMachine: {
    title: 'Washing machine',
    takesRoom: ({ wide = 0.6, deep = 0.58, high = 0.85 }) => ({ wide: wide + 0.01, deep: deep + 0.08, high, back: deep / 2 }),
    recipe: { machine: { part: frontLoader } },
  },
  laundryTower: {
    title: 'Dryer on a washing machine',
    takesRoom: ({ wide = 0.6, deep = 0.58, high = 0.85 }) => ({ wide: wide + 0.01, deep: deep + 0.08, high: high * 2, back: deep / 2 }),
    usual: { high: 0.85 },
    recipe: { washer: { part: frontLoader }, dryer: { part: frontLoader, on: 'washer.top', ...own, dries: true } },
  },
  ovenColumn: {
    title: 'Oven and microwave in a tall cupboard',
    takesRoom: ({ wide = 0.6, deep = 0.6, high = 2.2 }) => ({ wide, deep: deep + 0.05, high, back: deep / 2 }),
    usual: { wide: 0.6, deep: 0.6, high: 2.2, color: CHERRY },
    recipe: {
      foot: { part: steelCase, high: 0.72, rows: 0, doors: 1, plinth: 0.1, of: 'polished' },
      ovens: { part: ovenPair, on: 'foot.top', ...FITTED, color: null, casing: CHERRY },
      over: { part: steelCase, on: 'ovens.top', ...FITTED, high: 0.49, rows: 0, doors: 1, plinth: 0, of: 'polished' },
    },
  },
  wardrobe: {
    title: 'Wardrobe',
    takesRoom: ({ wide = 0.9, deep = 0.58, high = 2.1 }) => ({ wide, deep: deep + 0.04, high, back: deep / 2 }),
    usual: { wide: 0.9, deep: 0.58, high: 2.1, color: BIRCH },
    recipe: { case: { part: steelCase, rows: 0, doors: 2, plinth: 0.07, of: 'wood' } },
  },
  drawerBed: {
    title: 'Bed with drawers under it',
    takesRoom: ({ wide = 0.95, long = 2, high = 0.34, head = 0 }) =>
      head ? { wide: long, deep: wide, high: high + 0.4, back: wide / 2 } : { wide, deep: long, high: high + 0.4, back: long / 2 },
    usual: { wide: 0.95, long: 2, wood: BIRCH },
    recipe: {
      base: { part: drawerBase },
      bedding: { part: bedding, on: 'base.beds', wide: null, long: null, thick: 0.17, falls: 0.03, cloth: 0xdfe1e2, linen: 0xf0efec, straw: 0xe6e3da },
    },
  },
  deskRun: {
    title: 'Desk with a case at one end',
    usual: { wide: 1.4, deep: 0.62, high: 0.74, color: BIRCH },
    recipe: {
      ends: { part: panelEnds, screen: 0.5, inset: 0 },
      top: { part: sheetTop, on: 'ends.top' },
      case: { part: steelCase, on: 'ends.under.1', ...own, wide: 0.4, deep: 0.5, high: 0.66, rows: 0, doors: 1, plinth: 0.03, of: 'polished' },
    },
  },
  boxShelf: {
    title: 'Shelf of open boxes on a wall',
    hangs: true,
    takesRoom: ({ wide = 1.4, deep = 0.3, high = 0.9 }) => ({ wide, deep, high, back: deep / 2 }),
    usual: { wide: 1.4, deep: 0.3, high: 0.9, wood: BIRCH, full: 0.6 }, // `full: 0` for one nobody has put anything on
    recipe: {
      boxes: { part: shelving, bays: 3, shelves: [0.015, 0.24, 0.57], thick: 0.02 },
      kept: { part: keptThings, on: 'boxes.boards', ...own, high: null },
    },
  },
  smallFridge: {
    title: 'Small refrigerator',
    takesRoom: ({ wide = 0.5, deep = 0.52, high = 0.84 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }),
    usual: { wide: 0.5, deep: 0.52, high: 0.84, color: WHITE },
    recipe: { cabinet: { part: uprightCabinet, doors: 1, shelves: 2, foot: 0.05, head: 0.02 } },
  },
}; // prettier-ignore
