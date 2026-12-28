/**
 * The recipes of what stands at a public door and hangs beside it: canopies and notice boards.
 *
 * @level whole
 * @module
 */
import { entranceCanopy } from './canopy-parts.js';
import { coolingBox, doormat, extinguisher } from './doorside-parts.js';
import { noticeBoard } from './notice-parts.js';

/** @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>} By name, as `buildThing` takes them. */
export const ENTRANCE = {
  doorCanopy: { title: 'Canopy over a door', bars: false, usual: { posts: 2, lamps: 2 }, recipe: { canopy: { part: entranceCanopy } } },
  foldedCanopy: {
    title: 'Folded concrete canopy',
    bars: false,
    usual: { wide: 9, deep: 3.2, high: 2.9 },
    recipe: { canopy: { part: entranceCanopy, shape: 'folded', folds: 6, rise: 0.4, thick: 0.14, posts: 3, broad: 0.34 } },
  },
  glassCanopy: {
    title: 'Glass canopy',
    bars: false,
    usual: { wide: 3, deep: 1.4, high: 2.6 },
    recipe: { canopy: { part: entranceCanopy, shape: 'sloped', rise: 0.25, glazed: true, held: 'rods' } },
  },
  domeAwning: {
    title: 'Awning rounded to the front',
    bars: false,
    usual: { wide: 2.6, deep: 1.2, high: 2.35, color: 0x7d8386 },
    recipe: { canopy: { part: entranceCanopy, shape: 'awning', rise: 0.9, thick: 0.02, of: 'cloth' } },
  },
  noticeBoard: { title: 'Notice board', bars: false, recipe: { board: { part: noticeBoard } } },
  standingNotices: {
    title: 'Notice board on posts',
    usual: { wide: 1.5 },
    recipe: {
      board: { part: noticeBoard, stands: true, roofed: true, of: 'wood', frame: 0x5a4330, surface: 0x7a5f42, rim: 0.05, full: 0.5 },
    },
  },
  doormat: { title: 'Door mat', bars: false, recipe: { mat: { part: doormat } } },
  coolingBox: { title: 'Air conditioner’s box', hangs: true, bars: false, recipe: { box: { part: coolingBox } } },
  extinguisher: { title: 'Fire extinguisher', hangs: true, bars: false, recipe: { bottle: { part: extinguisher } } },
};
