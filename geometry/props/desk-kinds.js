/**
 * The recipes of what people work at and with in an office, a school or a shop: desks, cases of drawers, a filing cabinet, steel shelves, screens,
 * shelves of files, keyboards, a laptop, a telephone, a projector with its sheet, and a whole place at a computer.
 *
 * @level whole
 * @module
 */
import { panelEnds, steelCase, uprightShelving } from './desk-parts.js';
import { deskTelephone, flatScreen, keyPad, laptopBody, mouseOnPad, projectorBody, rollSheet, towerCase } from './screen-parts.js';
import { FITTED } from './craft.js';
import { shelfGoods } from './goods-shelves.js';
import { sheetTop, tubeFrame } from './tube-parts.js';

const PLACE = [[0, -0.16], [-0.04, 0.12], [0.31, 0.12], [-0.5, 0]]; // prettier-ignore
const FILES = [0x23262b, 0x2f4f7a, 0x7a2f2c, 0x8d979c, 0x3f5d49, 0xd8d3c6]; // the backs of box files
const own = { wide: null, high: null, of: null, color: null }; // no larger for a larger desk, nor of its colour

/**
 * The recipes of what people work at and with in an office, a school or a shop, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const DESK_WORK = {
  officeDesk: {
    title: 'Office desk',
    usual: { wide: 1.6, deep: 0.8, high: 0.74, color: 0xc9b591 },
    recipe: {
      ends: { part: panelEnds },
      top: { part: sheetTop, on: 'ends.top' },
      drawers: { part: steelCase, on: 'ends.under.1', ...own, wide: 0.42, deep: 0.55, high: 0.62, castors: true },
    },
  },
  drawerPedestal: { title: 'Case of drawers on castors', usual: { high: 0.58 }, recipe: { case: { part: steelCase, castors: true } } },
  filingCabinet: {
    title: 'Filing cabinet',
    usual: { wide: 0.47, deep: 0.62, high: 1.32 },
    recipe: { case: { part: steelCase, rows: 4, labels: true } },
  },
  glassCabinet: {
    title: 'Cabinet with glass doors',
    usual: { wide: 0.9, deep: 0.4, high: 1.9, color: 0xe3e5e2 },
    recipe: {
      case: { part: steelCase, rows: 1, doors: 2, glazed: true, plinth: 0.08 },
      goods: { part: shelfGoods, on: 'case.boards', ...FITTED, high: null, goods: ['files', 'boxes'], colors: FILES, full: 0.7 },
    },
  },
  steelShelves: { title: 'Steel shelves', recipe: { shelves: { part: uprightShelving } } },
  fileShelves: {
    title: 'Steel shelves with files',
    recipe: {
      shelves: { part: uprightShelving },
      files: { part: shelfGoods, on: 'shelves.boards', wide: null, deep: null, high: 0.34, goods: 'files', colors: FILES, run: 4, full: 0.82 }, // prettier-ignore
    },
  },
  monitor: {
    takesRoom: ({ wide = 0.54, high = 0.32 }) => ({ wide, deep: 0.2, high: high + 0.12, back: 0.13 }),
    title: 'Screen on its foot',
    bars: false,
    recipe: { screen: { part: flatScreen } },
  },
  wallScreen: {
    title: 'Screen on a wall',
    bars: false,
    usual: { wide: 1.45, high: 0.83 },
    takesRoom: ({ wide = 1.45, high = 0.83 }) => ({ wide, deep: 0.08, high }),
    recipe: { screen: { part: flatScreen, foot: 'wall' } },
  },
  keyboard: { title: 'Keyboard', recipe: { keys: { part: keyPad } } },
  mouse: {
    takesRoom: ({ pad = 0.22 }) => ({ wide: pad, deep: pad * 0.82, high: 0.04 }),
    title: 'Mouse on its pad',
    recipe: { mouse: { part: mouseOnPad } },
  },
  laptop: {
    takesRoom: ({ wide = 0.32, deep = 0.22 }) => ({ wide, deep: deep + 0.1, high: 0.24, back: deep / 2 + 0.1 }),
    title: 'Laptop',
    recipe: { body: { part: laptopBody } },
  },
  computerCase: { title: 'Computer’s case', recipe: { case: { part: towerCase } } },
  deskPhone: {
    takesRoom: ({ wide = 0.19 }) => ({ wide: wide * 1.06, deep: wide * 1.1, high: wide * 0.45 }), // it stands, and no paper is laid over it
    title: 'Telephone of a desk',
    recipe: { phone: { part: deskTelephone } },
  },
  projector: { title: 'Projector', bars: false, recipe: { body: { part: projectorBody } } },
  rollScreen: {
    takesRoom: ({ wide = 2.4, high = 1.6, off = 0.12 }) => ({ wide: wide + 0.12, deep: off + 0.06, high, back: 0 }),
    title: 'Sheet for a thrown picture',
    bars: false,
    recipe: { sheet: { part: rollSheet } },
  },
  computerPlace: {
    title: 'Place at a computer',
    usual: { wide: 1.2, deep: 0.7, high: 0.74 },
    recipe: {
      frame: { part: tubeFrame, tube: 0.03, splay: 0, inset: 0.02, thick: 0.025 },
      top: { part: sheetTop, on: 'frame.top', places: PLACE },
      screen: { part: flatScreen, on: 'top.places.0', ...own, thick: null },
      keys: { part: keyPad, on: 'top.places.1', wide: null, deep: null, of: null, color: null },
      mouse: { part: mouseOnPad, on: 'top.places.2', of: null, color: null },
      case: { part: towerCase, on: 'top.places.3', ...own, high: 0.36, wide: 0.16, deep: 0.36 },
    },
  },
};
