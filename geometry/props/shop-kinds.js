/**
 * The recipes of a shop's and a café's things: shelves with goods, a menu board, a queue, tables on one foot, tub chairs, bins.
 *
 * @level whole
 * @module
 */
import { uprightShelving } from './desk-parts.js';
import { vitrine } from './exhibit-parts.js';
import { displayShelves, shelfGoods } from './goods-shelves.js';
import { necklaceDisplay } from './necklace-display.js';
import { till } from './meeting-parts.js';
import { counterCase } from './serving-parts.js';
import { coffeeMachine, footTable, menuBoard, queueRail, sortingBins, tubChair } from './shop-parts.js';

// as wide, as deep and no higher than the glass allows, in the colors of a baker's window
const CAKES = { wide: null, deep: null, high: 0.2, colors: [0x6a3a22, 0xd9a860, 0xf0e2c8, 0xb0452f, 0x8a5a34] };

// The floor about a rail's posts, from the farthest of them to either side.
const roomOfLine = (line, high) => {
  const [wide, deep] = [0, 1].map(axis => 2 * Math.max(...line.map(post => Math.abs(post[axis]))) + 0.34);
  return { wide, deep, high };
};

// What one does before the shelves of a shop, on whichever side of them there is room to stand.
const BROWSED = ['front', 'back'].map(side => ({ side, does: { browse: 5, choose: 2, rest: 2 } }));

/**
 * The recipes of a shop's and a café's things, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const SHOP = {
  displayShelves: {
    takesRoom: ({ wide = 1.8, deep = 0.36, high = 1.5, sides = 1 }) => ({
      wide,
      deep: deep * sides + 0.02,
      high,
      back: sides === 2 ? deep + 0.01 : 0.02,
    }),
    title: 'Shop shelves',
    stands: BROWSED,
    recipe: { shelves: { part: displayShelves } },
  },
  bookDisplay: {
    takesRoom: ({ wide = 1.8, deep = 0.36, high = 1.5, sides = 1 }) => ({
      wide,
      deep: deep * sides + 0.02,
      high,
      back: sides === 2 ? deep + 0.01 : 0.02,
    }),
    title: 'Shelves of books',
    stands: BROWSED,
    usual: { goods: 'books', sides: 2, metal: 0x8a6a48 },
    recipe: { shelves: { part: displayShelves } },
  },
  stockedShelves: {
    title: 'Steel shelves with boxes',
    usual: { wide: 1, deep: 0.4, high: 2 },
    recipe: {
      shelves: { part: uprightShelving },
      boxes: {
        part: shelfGoods,
        on: 'shelves.boards',
        wide: null,
        deep: null,
        high: 0.3,
        goods: { form: 'carton', wide: [0.16, 0.38], high: [0.14, 0.28], deep: 0.3, gap: 0.05, stuff: 'cloth', run: 1 },
        colors: [0xb08d62, 0xa9875c, 0x8d979c, 0x4c6379],
        full: 0.8,
      },
    },
  },
  goodsLaid: {
    // on whatever is as high as its `y`: a table, a sill, a pallet
    title: 'Goods laid out',
    takesRoom: ({ wide = 1.4, deep = 0.7, high = 0.4 }) => ({ wide, deep, high }),
    bars: false,
    usual: { wide: 1.4, deep: 0.7, high: 0.4 },
    recipe: { goods: { part: shelfGoods, full: 1 } },
  },
  shopCounter: {
    title: 'Counter to pay at',
    stands: [
      { side: 'front', apart: 1.1, does: { rest: 5, phone: 0.5 } },
      { side: 'back', off: 0.38, along: 0.35, staff: 'seller', does: { rest: 6, scan: 1, phone: 1 } },
    ],
    usual: { wide: 1.6, deep: 0.65, high: 0.95 },
    recipe: { case: { part: counterCase }, till: { part: till, on: 'case.top', wide: 0.4, deep: 0.42, high: 0.44 } },
  },
  jewelCounter: {
    title: 'Necklaces under glass',
    usual: { wide: 1.6, deep: 0.62, high: 0.88, of: 'wood', color: 0xeee7da, panel: 0x392328, top: 0x332026 },
    takesRoom: ({ wide = 1.6, deep = 0.62, high = 0.88 }) => ({ wide: wide + 0.04, deep: deep + 0.04, high: high + 0.48 }),
    recipe: {
      case: { part: counterCase, over: 0.02 },
      glass: { part: vitrine, on: 'case.top', high: 0.48, wide: null, deep: null },
      display: { part: necklaceDisplay, on: 'glass.inside', high: null, wide: null, deep: null },
    },
  },
  cakeCounter: {
    title: 'Counter with cakes under glass',
    usual: { wide: 1.5, deep: 0.7, high: 0.85 },
    recipe: {
      case: { part: counterCase },
      glass: { part: vitrine, on: 'case.top', high: 0.5, shelves: 1, edge: 0.012, wide: null, deep: null },
      below: { part: shelfGoods, on: 'glass.inside', goods: 'cakes', ...CAKES },
      above: { part: shelfGoods, on: 'glass.shelves', goods: 'cakes', ...CAKES },
    },
  },
  coffeeCounter: {
    title: 'Counter with a coffee machine',
    usual: { wide: 1.6, deep: 0.7, high: 0.9 },
    recipe: { case: { part: counterCase }, machine: { part: coffeeMachine, on: 'case.top', wide: null, high: 0.5, deep: 0.52 } },
  },
  espressoMachine: {
    title: 'Espresso machine',
    takesRoom: ({ wide = 0.78, deep = 0.52, high = 0.5 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }), // its handles stand out before it
    usual: { wide: 0.78, deep: 0.52, high: 0.5 },
    recipe: { machine: { part: coffeeMachine } },
  },
  menuBoard: {
    takesRoom: ({ panels = 3, each = 0.85, high = 0.6 }) => ({ wide: panels * each + 0.04, deep: 0.04, high, back: 0 }),
    title: 'Menu board',
    bars: false,
    recipe: { board: { part: menuBoard } },
  },
  queueRail: {
    takesRoom: ({
      line = [
        [-1.4, 0],
        [1.4, 0],
      ],
      high = 0.96,
    }) => roomOfLine(line, high),
    title: 'Rail to queue along',
    recipe: { rail: { part: queueRail } },
  },
  footTable: { title: 'Table on one foot', recipe: { table: { part: footTable } } },
  highTable: { title: 'Table to stand at', usual: { wide: 0.6, high: 1.08 }, recipe: { table: { part: footTable } } },
  tubChair: { title: 'Tub chair', recipe: { chair: { part: tubChair } } },
  sortingBins: {
    takesRoom: ({ colors = [1, 2, 3, 4], each = 0.38, deep = 0.36, high = 0.9 }) => ({ wide: colors.length * each, deep, high }),
    title: 'Bins for sorted waste',
    recipe: { bins: { part: sortingBins } },
  },
};
