/**
 * The recipes of what stands at a public door and hangs beside it: canopies and notice boards.
 *
 * @level whole
 * @module
 */
import { entranceCanopy } from './canopy-parts.js';
import { bendingPost, coolingBox, doormat, extinguisher } from './doorside-parts.js';
import { noticeBoard } from './notice-parts.js';
import { roundPavilion, shadeSail } from './shade-parts.js';
import { onWall } from './spread.js';

const canopyRoom = ({ wide = 4, deep = 2.2, high = 2.7 }) => ({ wide, deep, high, back: 0 }); // out from its wall

/**
 * The recipes of what stands at a public door and hangs beside it, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const ENTRANCE = {
  doorCanopy: {
    takesRoom: canopyRoom,
    title: 'Canopy over a door',
    bars: false,
    usual: { posts: 2, lamps: 2 },
    recipe: { canopy: { part: entranceCanopy } },
  },
  foldedCanopy: {
    takesRoom: canopyRoom,
    title: 'Folded concrete canopy',
    bars: false,
    usual: { wide: 9, deep: 3.2, high: 2.9 },
    recipe: { canopy: { part: entranceCanopy, shape: 'folded', folds: 6, rise: 0.4, thick: 0.14, posts: 3, broad: 0.34 } },
  },
  glassCanopy: {
    takesRoom: canopyRoom,
    title: 'Glass canopy',
    bars: false,
    usual: { wide: 3, deep: 1.4, high: 2.6 },
    recipe: { canopy: { part: entranceCanopy, shape: 'sloped', rise: 0.25, glazed: true, held: 'rods' } },
  },
  domeAwning: {
    takesRoom: canopyRoom,
    title: 'Awning rounded to the front',
    bars: false,
    usual: { wide: 2.6, deep: 1.2, high: 2.35, color: 0x7d8386 },
    recipe: { canopy: { part: entranceCanopy, shape: 'awning', rise: 0.9, thick: 0.02, of: 'cloth' } },
  },
  roundPavilion: {
    takesRoom: ({ wide = 3.4, high = 2.3, rise = 1.1 }) => ({ wide, deep: wide, high: high + rise }),
    title: 'Round pavilion of cloth on iron',
    bars: false,
    recipe: { pavilion: { part: roundPavilion } },
  },
  shadeSail: {
    takesRoom: ({ wide = 5, deep = 5, high = 4.2 }) => ({ wide: wide + 0.12, deep: deep + 0.12, high: high + 0.25 }),
    title: 'Shade sail on its masts',
    bars: false,
    recipe: { sail: { part: shadeSail } },
  },
  noticeBoard: { takesRoom: onWall(1.8, 0.05, 1.2), title: 'Notice board', bars: false, recipe: { board: { part: noticeBoard } } },
  standingNotices: {
    takesRoom: ({ wide = 1.5, high = 1.2 }) => ({ wide: wide + 0.44, deep: 0.76, high: high + 1.2 }),
    title: 'Notice board on posts',
    usual: { wide: 1.5 },
    recipe: {
      board: { part: noticeBoard, stands: true, roofed: true, of: 'wood', frame: 0x5a4330, surface: 0x7a5f42, rim: 0.05, full: 0.5 },
    },
  },
  noticeStand: {
    takesRoom: ({ wide = 1.5, high = 1.2 }) => ({ wide: wide + 0.3, deep: 0.5, high: high + 1 }),
    title: 'Notice board on posts of steel, for a hall',
    usual: { wide: 1.5 },
    recipe: {
      board: { part: noticeBoard, stands: true, both: true, of: 'iron', frame: 0x8b9094, surface: 0xb08a5c, rim: 0.04, full: 0.8 },
    },
  },
  bendingPost: { title: 'Post that bends', recipe: { post: { part: bendingPost } } },
  doormat: { title: 'Door mat', bars: false, recipe: { mat: { part: doormat } } },
  coolingBox: {
    takesRoom: ({ wide = 0.8, high = 0.55 }) => ({ wide: wide + 0.18, deep: 0.43, high, back: 0 }),
    title: 'Air conditioner’s box',
    hangs: true,
    bars: false,
    recipe: { box: { part: coolingBox } },
  },
  extinguisher: {
    takesRoom: ({ high = 0.52, up = 0.55, sign = 1.75 }) => ({ wide: 0.22, deep: 0.21, high: Math.max(up + high, sign + 0.1), back: 0 }),
    title: 'Fire extinguisher',
    hangs: true,
    bars: false,
    recipe: { bottle: { part: extinguisher } },
  },
};
