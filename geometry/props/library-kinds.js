/**
 * Where people read and where the books stand. The shelves take their books a bay at a time. A reading table's screen
 * stands on its top, leaving a clear surface to each side.
 *
 * @level whole
 * @module
 */
import { displayShelves } from './goods-shelves.js';
import { lowWall } from './room-divider-parts.js';
import { bookRun, cartShelves, journalCover, shelfEnd, slopingRack } from './stack-parts.js';
import { tubeFrame } from './tube-parts.js';
import { TUBE } from './tube-kinds.js';

const FRAME = 0.16; // metres to the foot of the cart's shelves

/** The library's things by name, as `buildThing` takes them. */
export const LIBRARY = {
  bookStack: {
    title: 'Stack of books',
    usual: { wide: 3.6, high: 2.175, deep: 0.27, shelves: 6, sides: 2, bays: 0.9, metal: 0x2b2d30 },
    takesRoom: ({ wide, high, deep, sides }) => ({
      wide: wide + 0.066,
      high: high + 0.025,
      deep: sides === 2 ? 2 * deep : deep + 0.02,
      back: sides === 2 ? deep : 0.02,
    }),
    recipe: {
      frame: { part: displayShelves, capped: true, goods: false },
      panels: { part: shelfEnd, on: 'frame.ends' },
      volumes: { part: bookRun, on: 'frame.boards' },
    },
  },
  journalRack: {
    title: 'Current issues on sloping trays',
    usual: { wide: 1.8, high: 1.7, deep: 0.38 },
    takesRoom: ({ wide, high, deep }) => ({ wide, high, deep, back: 0 }),
    recipe: { trays: { part: slopingRack }, issues: { part: journalCover, on: 'trays.places' } },
  },
  bookCart: {
    title: 'Rolling cart for returned books',
    usual: { wide: 0.92, high: 0.89, deep: 0.46, full: 0.55, run: 1 },
    takesRoom: ({ wide, high, deep }) => ({ wide: wide + 0.11, high: high + FRAME + 0.045, deep }),
    recipe: {
      wheels: { part: tubeFrame, high: FRAME, thick: 0, castors: true, splay: 0, bend: 0.022 },
      shelves: { part: cartShelves, on: 'wheels.top' },
      volumes: { part: bookRun, on: 'shelves.boards' },
    },
  },
  readingTable: {
    title: 'Reading table with a low screen',
    usual: { wide: 2.4, deep: 1.24, high: 0.74 },
    recipe: {
      ...TUBE.tubeTable.recipe,
      divider: {
        part: lowWall,
        on: 'top.top',
        high: 0.28,
        deep: 0.04,
        color: 0xa4a4a0,
        kick: 0.02,
        coping: 0.012,
        over: 0.002,
        cap: 0x858481,
      },
    },
  },
};
