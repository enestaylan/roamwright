/**
 * The recipes of what stands in streets, markets and camps: casks, crates, a stall and its goods, sacks, tents, a cookfire, a brazier, a torch on a
 * pole. The builders of towns take them from this short list, which is in a page's first load; `THINGS` (thing-kinds.js) has them among all the
 * others, fetched with the first room that has any.
 *
 * ```js
 * standInStreet(kit, 'poleTorch', { x: 2, z: -1, long: 3 });
 * ```
 *
 * @level whole
 * @need a cask, a crate, a stall, a tent or a torch on open ground, in a page's first load
 * @module
 */
import { BARREL } from './barrel-kind.js';
import { boardBox, ironBands, lid } from './box-parts.js';
import { foldedCloth, sack } from './sacking.js';
import { FITTED } from './craft.js';
import { chain, coals, IRON, splayedLegs, torchStave } from './fire-parts.js';
import { stoneHearth, trunk } from './hearth-parts.js';
import { plankTop } from './plank-top.js';
import { roundFood } from './round-food.js';
import { spread } from './spread.js';
import { standFrom } from './stand-from.js';
import { awning, stallFrame } from './stall-parts.js';
import { hideTent, ridgeCanvas } from './tent-parts.js';
import { bail, staveBody, vessel } from './vessel-parts.js';

const SILVER = 0xb9bbbd,
  POT = 0x35322f,
  POLES = 0x3a2e22;

/** How large the fire of a hearth and a cookfire is, and how much light it gives. */
export const FIRE = { size: 0.6, light: 1 };

// Outlines from the foot to the rim, as shares of half the breadth and of the height.
/** A jar's outline: wide at the shoulder, drawn in at the neck. */
export const JAR = [
  [0.5, 0],
  [0.58, 0.03],
  [0.86, 0.32],
  [1, 0.6],
  [0.94, 0.76],
  [0.68, 0.9],
  [0.6, 0.94],
  [0.66, 1],
];
/** The outline of a cup that widens to its rim. */
export const CUP = [
  [0.72, 0],
  [0.78, 0.03],
  [0.92, 0.5],
  [1, 1],
];
/** The outline of a goblet: a foot, a stem with a knop, a bowl. */
export const GOBLET = [
  [0.78, 0],
  [0.76, 0.03],
  [0.3, 0.07],
  [0.15, 0.13],
  [0.13, 0.3],
  [0.22, 0.34],
  [0.13, 0.39],
  [0.3, 0.46],
  [0.82, 0.6],
  [0.98, 0.78],
  [1, 1],
];
/** The outline of a shallow dish with a broad rim. */
export const DISH = [
  [0.56, 0],
  [0.6, 0.2],
  [0.72, 0.42],
  [0.97, 0.86],
  [1, 1],
];
const CAULDRON = [
  [0.4, 0],
  [0.78, 0.13],
  [0.98, 0.4],
  [1, 0.6],
  [0.88, 0.84],
  [0.82, 0.92],
  [0.92, 1],
];
/** The outline of an iron bowl a fire burns in. */
export const FIRE_BOWL = [
  [0.16, 0],
  [0.34, 0.1],
  [0.7, 0.42],
  [0.94, 0.82],
  [1, 0.88],
  [1, 1],
];
const IRON_CUP = [
  [0.4, 0],
  [0.62, 0.1],
  [0.94, 0.8],
  [1, 1],
];

/**
 * The row of a thing made round from one outline. Its size and its color are the whole's, so that a caller's words reach the body; the parts on it
 * keep to the body's joints.
 *
 * @param {string} title What it is called.
 * @param {number[][]} outline From the foot to the rim, as shares of half the breadth and of the height.
 * @param {object} usual What it is told unless a caller says otherwise: `wide`, `high`, `color`.
 * @param {object} [body] More words of `vessel` that are the body's alone.
 * @param {object} [others] The rows of what is on it: a handle, a cork.
 * @returns {{ title: string, usual: object, recipe: object }} The row.
 */
export const thrown = (title, outline, usual, body = {}, others = {}) => ({
  title,
  usual,
  recipe: { body: { part: vessel, outline, ...body }, ...others },
});

/**
 * A part's row: a bowl or a cup that a smith has beaten to an outline.
 *
 * @param {number[][]} outline As `thrown` takes it.
 * @param {object} [more] More words of `vessel`, and `on`, the joint it stands on.
 * @returns {object} The row.
 */
export const metal = (outline, more = {}) => ({ part: vessel, outline, of: 'iron', wear: 0.05, ...more });

const WARE = {
  jar: thrown('Jar', JAR, { wide: 0.28, high: 0.36 }, { thick: 0.009 }),
  cauldron: {
    title: 'Cauldron',
    usual: { wide: 0.44, high: 0.34, color: POT },
    recipe: {
      body: { part: vessel, outline: CAULDRON, thick: 0.01, of: 'iron' },
      bail: { part: bail, on: 'body.rim', wide: null, rise: 0.2 },
    },
  },
  apple: { title: 'Apple', recipe: { fruit: { part: roundFood } } },
  foldedCloth: { title: 'Folded cloth', recipe: { cloth: { part: foldedCloth } } },
};
const LOTS = {
  fruitBox: {
    title: 'Box of fruit',
    usual: { wide: 0.5, deep: 0.6, high: 0.16 },
    recipe: {
      box: { part: boardBox, thick: 0.014, rows: 1 },
      fruit: {
        part: spread,
        on: 'box.inside',
        ...FITTED,
        things: [WARE.apple],
        lay: 'heaped',
        count: 16,
        told: { detail: 1, wide: 0.12, high: 0.11 },
      },
    },
  },
  jars: {
    title: 'A few jars',
    usual: { wide: 0.5, deep: 0.36 },
    recipe: { jars: { part: spread, things: [WARE.jar], count: 3, gap: 0.01, told: { wide: 0.16, high: 0.26 } } },
  },
};

/**
 * What towns, markets and camps are furnished with.
 * @type {Object<string, { title: string, usual?: object, recipe: object, flame?: object }>}
 */
export const STREET = {
  ...BARREL,
  crate: {
    title: 'Crate',
    usual: { wide: 0.6, deep: 0.5, high: 0.45 },
    recipe: {
      case: { part: boardBox, thick: 0.018, slats: 0.012, cleats: 0.055, shut: true },
      lid: { part: lid, on: 'case.hinge', thick: 0.018, over: 0 },
    },
  },
  coffer: {
    title: 'Coffer',
    usual: { wide: 0.34, deep: 0.22, high: 0.15 },
    recipe: {
      case: { part: boardBox, rows: 1, thick: 0.014 },
      lid: { part: lid, on: 'case.hinge', domed: 0.06, thick: 0.012, over: 0.004, bands: 2 },
      bands: { part: ironBands, on: 'case.foot', corners: false },
    },
  },
  ...WARE,
  cup: thrown('Cup', CUP, { wide: 0.085, high: 0.09 }, { thick: 0.005 }),
  goblet: thrown('Goblet', GOBLET, { wide: 0.082, high: 0.16, color: SILVER }, { thick: 0.002, of: 'iron', wear: 0 }),
  dish: thrown('Dish', DISH, { wide: 0.26, high: 0.026 }, { thick: 0.004 }),
  ...LOTS,
  lyingSack: { title: 'Lying sack', usual: { wide: 0.5, long: 0.82 }, recipe: { sack: { part: sack, lying: true } } },
  stall: {
    title: 'Market stall',
    usual: { wide: 2.5, deep: 1.13 },
    recipe: {
      frame: { part: stallFrame },
      counter: { part: plankTop, on: 'frame.counter', ...FITTED, planks: 3 },
      shelf: { part: plankTop, on: 'frame.shelf', ...FITTED, planks: 2 },
      awning: { part: awning, on: 'frame.eaves', ...FITTED },
      goods: {
        part: spread,
        on: 'counter.top',
        ...FITTED,
        things: [LOTS.fruitBox, LOTS.jars, LOTS.fruitBox, WARE.foldedCloth],
        turned: 0.1,
        count: 4,
        gap: 0.1,
        told: { detail: 1 },
      },
      barrel: { part: staveBody, on: 'frame.beside', wide: 0.65, high: 0.86 },
      sack: { part: sack, on: 'frame.behind', wide: 0.46, long: 0.72 },
    },
  },
  brazier: {
    title: 'Brazier',
    usual: { color: IRON },
    flame: { size: 0.55, light: 1.3 },
    recipe: {
      legs: { part: splayedLegs, wide: 0.66, high: 0.84, head: 0.42, thick: 0.032, sinks: 0.07 },
      bowl: metal(FIRE_BOWL, { on: 'legs.top', wide: 0.72, high: 0.24, thick: 0.014 }),
      coals: { part: coals, on: 'bowl.inside', level: 0.6, wide: 0.62, heap: 0.12, count: 12, over: 0.3 },
    },
  },
  poleTorch: {
    title: 'Torch on a pole',
    usual: { color: IRON },
    flame: { size: 0.35, light: 1 },
    recipe: {
      pole: { part: torchStave, long: 3, sunk: 0.3, thick: 0.09, head: 0.2, bound: 0.24, over: 0.02 },
      cup: metal(IRON_CUP, { on: 'pole.collar', wide: 0.26, high: 0.18, thick: 0.01 }),
    },
  },
  ridgeTent: { title: 'Ridge tent', usual: { wide: 3.4, long: 4.6, high: 2.2 }, recipe: { tent: { part: ridgeCanvas } } },
  wallTent: {
    title: 'Wall tent',
    usual: { wide: 4.2, long: 5.2, high: 2.5 },
    recipe: { tent: { part: ridgeCanvas, eaves: 0.95, door: 1.75, ropes: 1.15 } },
  },
  tipi: { title: 'Tipi', usual: { wide: 5, high: 5.6 }, recipe: { tent: { part: hideTent } } },
  domeTent: {
    title: 'Dome tent',
    usual: { wide: 4.4, high: 3 },
    recipe: { tent: { part: hideTent, round: 1, poles: 5, out: 0.6, door: 1.3 } },
  },
  cookfire: {
    title: 'Cookfire',
    usual: { wide: 1.9, high: 1.9 },
    flame: FIRE,
    recipe: {
      legs: { part: splayedLegs, head: 0.05, thick: 0.06, tie: 0, of: 'wood', color: POLES, hangs: 1.26 },
      hearth: { part: stoneHearth, wide: 1.2 },
      pot: { ...WARE.cauldron.recipe.body, on: 'legs.hung', wide: 0.48, high: 0.38, color: 0x2a2826 },
      bail: { ...WARE.cauldron.recipe.bail, on: 'pot.rim', detail: 1 },
      chain: { part: chain, on: 'bail.grip', long: 0.66, detail: 2 },
    },
  },
  logSeat: { title: 'Log to sit on', recipe: { log: { part: trunk } } },
};

/**
 * Stands one of a street's things on the ground, as `standOnGround` (on-ground.js) does any thing, without bringing the others with it.
 *
 * @param {Object<string, import('../builder/builder.js').GB>} kit A house kit's builders, by stuff.
 * @param {string} name One of `STREET`.
 * @param {object} [options] As `standOnGround` takes them: `x`, `y`, `z`, `yaw`, `shade`, and what the thing is told.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts.
 */
export const standInStreet = (kit, name, options, list) => standFrom(STREET, kit, name, options, list);
