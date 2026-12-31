/**
 * The recipes of what stands at a public door and hangs over and beside it: canopies, a shop's sign, notice boards.
 *
 * @level whole
 * @module
 */
import { entranceCanopy } from './canopy-parts.js';
import { bendingPost, cashMachine, coolingBox, doormat, extinguisher, extinguisherRoom } from './doorside-parts.js';
import { glazedLeanTo } from './glazed-lean-to.js';
import { hungLeaf } from './hung-doors.js';
import { vestibuleSides } from './vestibule-sides.js';
import { noticeBoard } from './notice-parts.js';
import { roundPavilion, shadeSail } from './shade-parts.js';
import { signBoard } from './sign-board-parts.js';
import { onWall } from './spread.js';

const glazed = {
  part: hungLeaf,
  wide: null,
  high: null,
  thick: 0.05,
  of: 'iron',
  panes: [1, 2],
  stile: 0.066,
  bar: 0.065,
  foot: 0.12,
  color: 0xbfc2bb,
};

const canopyRoom = ({ wide = 4, deep = 2.2, high = 2.7 }) => ({ wide, deep, high, back: 0 }); // out from its wall

/**
 * The recipes of what stands at a public door and hangs beside it, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, barsBy?: string | string[], recipe: object }>}
 */
export const ENTRANCE = {
  windLobby: {
    title: 'Glazed vestibule',
    usual: { wide: 4, deep: 2.4, high: 2.5, color: 0xeee6d5 },
    takesRoom: ({ wide = 4, deep = 2.4, high = 2.5, thick = 0.22 }) => ({ wide, deep, high: high + thick, back: 0 }),
    shades: false, // a single shadow box would fill the doorway
    barsBy: ['sides.walls', 'roof.slab', 'lights.body', 'doors.body'],
    recipe: {
      sides: { part: vestibuleSides },
      roof: { part: entranceCanopy },
      lights: { ...glazed, on: 'sides.lights', handle: 'none', open: 0 },
      doors: { ...glazed, on: 'sides.leaves', handle: 'push', open: -Math.PI / 2 },
    },
  },
  doorCanopy: {
    takesRoom: canopyRoom,
    title: 'Canopy over a door',
    bars: false,
    usual: { posts: 2, lamps: 2 },
    recipe: { canopy: { part: entranceCanopy } },
  },
  freeCanopy: {
    takesRoom: ({ wide = 4, deep = 4, high = 2.3, rise = 0.45, thick = 0.08, shape }) => ({
      wide,
      deep,
      high: high + thick + (shape === 'flat' ? 0 : rise),
      back: 0,
    }),
    title: 'Free-standing shelter',
    barsBy: 'canopy.posts',
    usual: { deep: 4, high: 2.3, of: 'iron', shape: 'arched', broad: 0.12, thick: 0.08 },
    recipe: { canopy: { part: entranceCanopy, held: 'posts' } },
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
  glazedLeanTo: {
    title: 'Glazed lean-to',
    takesRoom: ({ wide = 6, deep = 1.6, high = 2.2, rise = 0.6, over = 0.12 }) => ({ ...{ wide: wide + over * 2, deep: deep + over }, high: high + rise + 0.1, back: 0 }), // prettier-ignore
    barsBy: ['body.walls'],
    recipe: { body: { part: glazedLeanTo } },
  },
  shopSign: {
    takesRoom: ({ wide = 2.4, high = 0.7, deep = 0.06, arms = 0, armOut = 0.5, armUp = 0.22 }) => ({
      wide,
      back: 0,
      deep: deep + (arms ? armOut + 0.1 : 0.03),
      high: high + (arms ? armUp + 0.05 : 0),
    }),
    title: 'Sign over a shop',
    hangs: true,
    bars: false,
    flame: { lit: false, size: 0.01, light: 0.5, tint: [1, 0.82, 0.55] },
    recipe: { board: { part: signBoard } },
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
  bendingPost: {
    takesRoom: ({ wide = 0.08, foot = 0.2, high = 0.75 }) => ({ wide: Math.max(wide, foot), deep: Math.max(wide, foot), high }),
    title: 'Post that bends',
    recipe: { post: { part: bendingPost } },
  },
  doormat: { title: 'Door mat', bars: false, recipe: { mat: { part: doormat } } },
  coolingBox: {
    takesRoom: ({ wide = 0.8, high = 0.55 }) => ({ wide: wide + 0.18, deep: 0.43, high, back: 0 }),
    title: 'Air conditioner’s box',
    hangs: true,
    bars: false,
    recipe: { box: { part: coolingBox } },
  },
  cashMachine: {
    takesRoom: ({ wide = 0.62, high = 1.05, up = 0.68, signHigh = 0.26 }) => ({
      wide: wide + 0.07,
      deep: 0.27,
      high: up + high + signHigh + 0.05,
      back: 0,
    }),
    title: 'Cash machine in a wall',
    hangs: true,
    bars: false,
    recipe: { machine: { part: cashMachine } },
  },
  extinguisher: {
    takesRoom: extinguisherRoom,
    title: 'Fire extinguisher',
    hangs: true,
    bars: false,
    recipe: { bottle: { part: extinguisher } },
  },
};
