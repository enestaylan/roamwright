/**
 * The recipes of a shop's and a café's things, and of a hall of prayer: shelves with goods, a menu board, a queue, tables on one foot, tub chairs, bins; a
 * rowed carpet, a niche, steps to speak from.
 *
 * @level whole
 * @module
 */
import { rowedCarpet, speakingSteps, wallNiche } from './devotion-parts.js';
import { displayShelves } from './goods-shelves.js';
import { footTable, menuBoard, queueRail, sortingBins, tubChair } from './shop-parts.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const SHOP = {
  displayShelves: { title: 'Shop shelves', recipe: { shelves: { part: displayShelves } } },
  bookDisplay: {
    title: 'Shelves of books',
    usual: { goods: 'books', sides: 2, metal: 0x8a6a48 },
    recipe: { shelves: { part: displayShelves } },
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
