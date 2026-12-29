/**
 * The recipes of the engine's vessels: what holds food, drink and goods, from a jar to a cauldron, each a row of parts.
 *
 * @level whole
 * @module
 */
import { BARREL } from './barrel-kind.js';
import { quills } from './book-parts.js';
import { FITTED } from './craft.js';
import { splayedLegs } from './fire-parts.js';
import { bentLimbs } from './line-parts.js';
import { candle, firewood } from './small-parts.js';
import { bail, staveBody, vessel } from './vessel-parts.js';
import { loopHandle, panHandle, sherds, stopper, wickerBody } from './ware-parts.js';
import { CUP, DISH, GOBLET, JAR, STREET, thrown } from './street-kinds.js';

const PEWTER = 0x9b9b97,
  TIN = 0x8d8f90,
  IRON = 0x35322f,
  BRASS = 0x9b7a3c;

/** A candle's flame, as light-kinds.js tells one: a room glows by it, and a face at arm's length does not turn white. */
export const CANDLE_FLAME = Object.freeze({ size: 0.04, light: 0.22, siteLight: 0.035, lift: 0.14 });

const JUG = [
  [0.62, 0],
  [0.7, 0.03],
  [0.94, 0.24],
  [1, 0.4],
  [0.86, 0.6],
  [0.58, 0.76],
  [0.54, 0.86],
  [0.64, 1],
];
const BOTTLE = [
  [0.92, 0],
  [1, 0.03],
  [1, 0.5],
  [0.86, 0.62],
  [0.42, 0.74],
  [0.34, 0.8],
  [0.34, 0.95],
  [0.44, 0.96],
  [0.42, 1],
];
const FLASK = [
  [0.3, 0],
  [0.62, 0.05],
  [0.94, 0.25],
  [1, 0.42],
  [0.82, 0.62],
  [0.38, 0.76],
  [0.22, 0.82],
  [0.2, 0.95],
  [0.28, 1],
];
const ALEMBIC = [
  [0.2, 0],
  [0.62, 0.06],
  [0.95, 0.24],
  [1, 0.38],
  [0.84, 0.56],
  [0.44, 0.7],
  [0.22, 0.8],
  [0.19, 0.95],
  [0.26, 1],
];
const DECANTER = [
  [0.82, 0],
  [0.98, 0.03],
  [1, 0.2],
  [0.9, 0.36],
  [0.5, 0.5],
  [0.28, 0.6],
  [0.25, 0.88],
  [0.36, 1],
];
const MUG = [
  [0.96, 0],
  [1, 0.03],
  [1, 1],
];
const BOWL = [
  [0.4, 0],
  [0.44, 0.08],
  [0.76, 0.36],
  [0.94, 0.7],
  [1, 1],
];

const CORK = { part: stopper, on: 'body.rim', wide: null, high: 0.02, color: 0xa88a5c };

/**
 * What holds food, drink and goods.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const VESSELS = {
  jar: STREET.jar,
  amphora: thrown(
    'Amphora',
    JAR.map(([radius, share], i) => (i > 4 ? [radius * 0.52, 0.72 + (share - 0.9) * 2.8] : [radius * (i < 2 ? 0.6 : 1), share * 0.86])),
    { wide: 0.36, high: 0.76 },
    { thick: 0.012 },
    { handles: { part: loopHandle, on: 'body.wall', count: 2, from: 0.6, to: 0.93, thick: 0.024 } },
  ),
  jug: thrown(
    'Jug',
    JUG,
    { wide: 0.17, high: 0.24 },
    { lip: 0.22, thick: 0.006 },
    { handle: { part: loopHandle, on: 'body.wall', turn: Math.PI, from: 0.34, to: 0.92 } },
  ),
  bottle: thrown('Bottle', BOTTLE, { wide: 0.08, high: 0.28, color: 0x24402a }, { closed: true, wear: 0.1 }, { cork: CORK }),
  flask: thrown('Flask', FLASK, { wide: 0.15, high: 0.22 }, { flat: 0.5, closed: true }, { cork: CORK }),
  // what an alchemist distils in: a round body over a fire of three legs, its beak bent down to what it drips into
  alembic: {
    title: 'Alembic on its stand',
    usual: { wide: 0.15 },
    recipe: {
      stand: { part: splayedLegs, wide: 0.19, head: 0.1, high: 0.11, thick: 0.012, tie: 0.45 },
      body: { part: vessel, on: 'stand.top', outline: ALEMBIC, high: 0.24, closed: true, color: 0x61756c, wear: 0.1 },
      beak: {
        part: bentLimbs,
        on: 'body.rim',
        of: 'iron',
        thick: 0.03,
        tip: 0.4,
        bark: 0x6d675a,
        limbs: [{ points: [[0, -0.02, 0], [0.02, 0.02, 0], [0.09, 0.01, 0], [0.19, -0.09, 0]] }], // prettier-ignore
      },
    },
  },
  decanter: thrown(
    'Decanter',
    DECANTER,
    { wide: 0.12, high: 0.26, color: 0xdfeaf0, full: 0.42, drink: 0x7a1f24 },
    { of: 'clear', thick: 0.003, wear: 0 },
    { cork: { part: stopper, on: 'body.rim', of: 'clear', wide: null, high: 0.03, knob: 0.05, color: 0xdfeaf0 } },
  ),
  cup: STREET.cup,
  mug: thrown(
    'Tin mug',
    MUG,
    { wide: 0.086, high: 0.1, color: TIN },
    { thick: 0.0015, of: 'iron', wear: 0.1 },
    { handle: { part: loopHandle, on: 'body.wall', of: 'iron', color: TIN, from: 0.2, to: 0.86, out: 0.032, thick: 0.006 } },
  ),
  goblet: STREET.goblet,
  bowl: thrown('Bowl', BOWL, { wide: 0.17, high: 0.07 }, { thick: 0.007 }),
  dish: STREET.dish,
  plate: thrown('Plate', DISH, { wide: 0.27, high: 0.018, color: PEWTER }, { thick: 0.0025, of: 'iron', wear: 0 }),
  basin: thrown('Basin', BOWL, { wide: 0.42, high: 0.14, color: BRASS }, { thick: 0.008, of: 'iron', wear: 0.1 }),
  pan: thrown(
    'Pan',
    DISH,
    { wide: 0.26, high: 0.05, color: IRON },
    { thick: 0.005, of: 'iron', wear: 0.3 },
    { handle: { part: panHandle, on: 'body.wall' } },
  ),
  inkwell: thrown(
    'Inkwell',
    CUP,
    { wide: 0.055, high: 0.045, color: IRON, full: 0.8, drink: 0x0c0c12 },
    { thick: 0.008, of: 'iron' },
    { quills: { part: quills, on: 'body.inside', count: 0 } },
  ),
  tankard: {
    title: 'Tankard',
    usual: { wide: 0.105, high: 0.14 },
    recipe: {
      body: {
        part: staveBody,
        foot: 1,
        rim: 0.86,
        belly: 0,
        staves: 9,
        hoops: [0.12, 0.84],
        hoop: 0.014,
        thick: 0.007,
        head: false,
      },
      handle: { part: loopHandle, on: 'body.wall', of: 'wood', color: 0x5a3e26, from: 0.14, to: 0.86, out: 0.04, thick: 0.014 },
    },
  },
  bucket: {
    title: 'Bucket',
    usual: { wide: 0.32, high: 0.3 },
    recipe: {
      body: {
        part: staveBody,
        foot: 0.78,
        rim: 1,
        belly: 1,
        staves: 12,
        hoops: [0.14, 0.8],
        hoop: 0.026,
        thick: 0.014,
        head: false,
      },
      bail: { part: bail, on: 'body.rim', wide: null, lying: true },
    },
  },
  ...BARREL,
  brokenJar: { title: 'Broken jar', recipe: { pieces: { part: sherds } } },
  basket: { title: 'Basket', recipe: { body: { part: wickerBody } } },
  logBasket: {
    title: 'Basket of logs',
    usual: { wide: 0.58, high: 0.36 },
    recipe: { body: { part: wickerBody }, logs: { part: firewood, on: 'body.inside', ...FITTED, count: 14 } },
  },
  cauldron: STREET.cauldron,
  candlestick: {
    title: 'Candlestick',
    flame: CANDLE_FLAME,
    usual: { wide: 0.11, high: 0.13, color: BRASS },
    recipe: {
      body: {
        part: vessel,
        outline: GOBLET.map(([radius, share], i) =>
          i < 7
            ? [radius, share * 1.6]
            : [
                [0.24, 0.72],
                [0.3, 0.9],
                [0.62, 0.94],
                [0.6, 1],
              ][i - 7],
        ),
        of: 'iron',
        closed: true,
        wear: 0,
      },
      candle: { part: candle, on: 'body.rim', high: 0.14 },
    },
  },
};
