/**
 * The recipes of a shop's and a café's things, and of a hall of prayer: shelves with goods, a menu board, a queue, tables on one foot, tub chairs, bins; a
 * rowed carpet, a niche, steps to speak from.
 *
 * @level whole
 * @module
 */
import { rowedCarpet, speakingSteps, wallNiche } from './devotion-parts.js';
import { vitrine } from './exhibit-parts.js';
import { displayShelves, shelfGoods } from './goods-shelves.js';
import { till } from './meeting-parts.js';
import { counterCase } from './serving-parts.js';
import { coffeeMachine, footTable, menuBoard, queueRail, sortingBins, tubChair } from './shop-parts.js';

// as wide, as deep and no higher than the glass allows, in the colors of a baker's window
const CAKES = { wide: null, deep: null, high: 0.2, colors: [0x6a3a22, 0xd9a860, 0xf0e2c8, 0xb0452f, 0x8a5a34] };

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const SHOP = {
  displayShelves: { title: 'Shop shelves', recipe: { shelves: { part: displayShelves } } },
  bookDisplay: {
    title: 'Shelves of books',
    usual: { goods: 'books', sides: 2, metal: 0x8a6a48 },
    recipe: { shelves: { part: displayShelves } },
  },
  shopCounter: {
    title: 'Counter to pay at',
    usual: { wide: 1.6, deep: 0.65, high: 0.95 },
    recipe: { case: { part: counterCase }, till: { part: till, on: 'case.top', wide: 0.4, deep: 0.42, high: 0.44 } },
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
  menuBoard: { title: 'Menu board', bars: false, recipe: { board: { part: menuBoard } } },
  queueRail: { title: 'Rail to queue along', recipe: { rail: { part: queueRail } } },
  footTable: { title: 'Table on one foot', recipe: { table: { part: footTable } } },
  highTable: { title: 'Table to stand at', usual: { wide: 0.6, high: 1.08 }, recipe: { table: { part: footTable } } },
  tubChair: { title: 'Tub chair', recipe: { chair: { part: tubChair } } },
  sortingBins: { title: 'Bins for sorted waste', recipe: { bins: { part: sortingBins } } },
};

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const DEVOTION = {
  rowedCarpet: { title: 'Carpet woven in rows', bars: false, recipe: { carpet: { part: rowedCarpet } } },
  wallNiche: { title: 'Niche in a wall', recipe: { niche: { part: wallNiche } } },
  speakingSteps: { title: 'Steps to speak from', recipe: { steps: { part: speakingSteps } } },
};
