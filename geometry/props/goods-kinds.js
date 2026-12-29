/**
 * The recipes of what is set out with goods: shelves with jars, bottles and scrolls on them. A market's stall is in street-kinds.js.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { FURNITURE } from './furniture-kinds.js';
import { shelving } from './shelf-parts.js';
import { SMALL } from './small-kinds.js';
import { spread } from './spread.js';
import { VESSELS } from './vessel-kinds.js';

const stocked = (title, things, usual = {}) => ({
  title,
  usual: { ...FURNITURE.shelves.usual, ...usual },
  recipe: { ...FURNITURE.shelves.recipe, goods: { part: spread, on: 'case.boards', ...FITTED, things, mixed: true, told: { detail: 1 } } },
});
/**
 * Shelves with what is kept on them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const STOCKED = {
  pantry: stocked('Pantry shelves', [VESSELS.jar, VESSELS.jug, VESSELS.bowl, VESSELS.basket, VESSELS.flask], { deep: 0.44 }),
  bottleRack: stocked('Shelves of bottles', [VESSELS.bottle, VESSELS.bottle, VESSELS.flask, VESSELS.jug], { deep: 0.26 }),
  scrollRack: {
    title: 'Rack of scrolls',
    usual: { wide: 1.2, deep: 0.34, high: 1.5 },
    recipe: {
      case: { part: shelving, shelves: 4, bays: 3 },
      scrolls: {
        part: spread,
        on: 'case.boards',
        ...FITTED,
        things: [SMALL.scroll],
        lay: 'heaped',
        facing: -Math.PI / 2,
        turned: 0.1,
        count: 11,
        told: { detail: 1, ends: 1 },
      },
    },
  },
};
