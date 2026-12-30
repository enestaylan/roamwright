/**
 * The recipes of what lies about where many are cooked for: ladles on their rail, knives, boards, piles of dishes, racks of glasses, bread, salt and napkins for a table, a card with
 * a price, and what the place is kept clean with.
 *
 * @level whole
 * @module
 */
import { barredCage, foldedSign, lidBin, mopBucket } from './cleaning-parts.js';
import { hanging, pegs } from './hanging-parts.js';
import { caddy, choppingBoard, dishPile, glassRack, hookRail, knifeRack, napkinBox, standingCard } from './cookware-parts.js';
import { FITTED } from './craft.js';
import { lowWall } from './room-divider-parts.js';
import { roundFood } from './round-food.js';
import { spread } from './spread.js';
import { clippedPlant } from './planter-parts.js';
import { vessel } from './vessel-parts.js';

const LINEN = 0xe9e6dd,
  WHITE = 0xecebe5,
  BREAD = 0xb07a3c;

const SHAKER = [
    [0.9, 0],
    [1, 0.08],
    [0.72, 0.74],
    [0.72, 1],
  ],
  OIL = [
    [1, 0],
    [1, 0.5],
    [0.38, 0.78],
    [0.34, 1],
  ],
  POT = [
    [0.96, 0],
    [1, 0.03],
    [1, 0.94],
    [1.04, 1],
  ];

const onWall =
    (deep, up, usual) =>
    ({ wide = usual }) => ({ wide, deep, high: up, back: 0 }),
  apron = (peg, cloth, long = 0.95) => ({ part: hanging, on: `pegs.pegs.${peg}`, wide: 0.13, long, taper: -1.9, folds: 3, deep: 0.03, cloth, weight: 0.4 }), // prettier-ignore
  roll = { recipe: { roll: { part: roundFood, wide: 0.09, high: 0.05, hollow: 0, stalk: false, blush: 1.2, color: BREAD } } },
  shaker = (place, color) => ({ part: vessel, on: `stand.places.${place}`, outline: SHAKER, wide: 0.036, high: 0.085, wear: 0, of: 'polished', closed: true, color }); // prettier-ignore

/**
 * The recipes of what lies about where many are cooked for, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, bars?: boolean, takesRoom?: Function, recipe: object }>}
 */
export const COOKWARE = {
  ladleRail: {
    takesRoom: onWall(0.14, 0.05, 1.2),
    title: 'Rail of ladles',
    hangs: true,
    bars: false,
    recipe: { rail: { part: hookRail } },
  },
  panRail: {
    takesRoom: onWall(0.16, 0.05, 1.6),
    title: 'Rail of pans',
    hangs: true,
    bars: false,
    usual: { wide: 1.6 },
    recipe: { rail: { part: hookRail, every: 0.27, long: 0.46, tools: ['pan', 'pan', 'ladle', 'pan', null] } },
  },
  knifeStrip: {
    takesRoom: onWall(0.05, 0.25, 0.5),
    title: 'Knives on their strip',
    hangs: true,
    bars: false,
    recipe: { rack: { part: knifeRack } },
  },
  choppingBoard: { title: 'Chopping board', bars: false, recipe: { board: { part: choppingBoard } } },
  platePile: { title: 'Plates in piles', usual: { wide: 0.24, piles: 2 }, takesRoom: ({ wide = 0.24, piles = 2, gap = 0.02 }) => ({ wide: piles * (wide + gap), deep: wide, high: 0.22 }), bars: false, recipe: { plates: { part: dishPile } } }, // prettier-ignore
  bowlPile: { title: 'Bowls in piles', usual: { wide: 0.14, high: 0.055, piles: 3 }, takesRoom: ({ wide = 0.14, piles = 3, gap = 0.02 }) => ({ wide: piles * (wide + gap), deep: wide, high: 0.3 }), bars: false, recipe: { bowls: { part: dishPile, count: 14, pitch: 0.017, foot: 0.45 } } }, // prettier-ignore
  glassRack: { title: 'Glasses in their rack', bars: false, recipe: { rack: { part: glassRack } } },
  stockPot: {
    title: 'Great pot with its lid',
    usual: { wide: 0.42, high: 0.38 },
    recipe: { pot: { part: vessel, outline: POT, thick: 0.004, wear: 0, of: 'polished', color: 0xb0b4b4, closed: true } },
  },
  breadBasket: {
    title: 'Bread in a box',
    usual: { wide: 0.5, deep: 0.34 },
    bars: false,
    recipe: {
      box: { part: caddy, high: 0, rim: 0.09, places: 1, of: 'wood', color: 0x9a7448 },
      rolls: { part: spread, on: 'box.floor', ...FITTED, things: [roll], lay: 'heaped', count: 20 },
    },
  },
  tableStand: {
    title: 'Salt, pepper, oil and napkins',
    bars: false,
    recipe: {
      stand: { part: caddy },
      salt: shaker(0, 0xe6e6e0),
      pepper: shaker(1, 0x3a3632),
      oil: { part: vessel, on: 'stand.places.2', outline: OIL, wide: 0.05, high: 0.16, thick: 0.002, wear: 0, of: 'clear', color: 0xd9dcc0, drink: 0xb09a2a, full: 0.6 },
      napkins: { part: napkinBox, on: 'stand.back', wide: 0.13, deep: 0.05, high: 0.1 },
    }, // prettier-ignore
  },
  napkinBox: { title: 'Box of napkins', bars: false, recipe: { box: { part: napkinBox } } },
  standingCard: { title: 'Card that stands', bars: false, recipe: { card: { part: standingCard } } },
  // where who cooks leaves what they wear at work
  apronHooks: {
    takesRoom: ({ count = 5, apart = 0.26 }) => ({ wide: count * apart + 0.06, deep: 0.14, high: 0.2, back: 0 }),
    title: 'Aprons on their hooks',
    hangs: true,
    bars: false,
    usual: { count: 5, apart: 0.26 },
    recipe: {
      pegs: { part: pegs, wood: 0xb9b6ac, thick: 0.02, out: 0.08 },
      apron: apron(0, LINEN),
      coat: apron(1, WHITE, 1.05),
      blue: apron(3, 0x3c5674, 0.88),
    },
  },
};

/** Bins, a mop and a sign: what every house of many guests is cleaned with. @type {typeof COOKWARE} */
export const CLEANING = {
  wheeledBin: {
    takesRoom: ({ wide = 0.48, deep = 0.54, high = 0.92 }) => ({ wide, deep: deep + 0.13, high }), // its lid reaches out over the wheels
    title: 'Bin on wheels',
    recipe: { bin: { part: lidBin } },
  },
  roundBin: {
    title: 'Round bin with a bag',
    usual: { wide: 0.5, high: 0.68 },
    takesRoom: ({ wide = 0.5, high = 0.68 }) => ({ wide: wide * 1.05, deep: wide * 1.05, high }),
    recipe: { bin: { part: lidBin, round: true, wheels: false, lid: false, color: 0x8f9493, bag: 0x24262a } },
  },
  wetFloorSign: { title: 'Sign for a wet floor', bars: false, recipe: { sign: { part: foldedSign } } },
  mopBucket: {
    takesRoom: ({ wide = 0.3, deep = 0.42, high = 0.34 }) => ({ wide, deep: deep + 0.16, high }), // the mop leans out behind it
    title: 'Mop in its bucket',
    recipe: { bucket: { part: mopBucket } },
  },
  barredCage: {
    takesRoom: ({ wide = 2, deep = 1, high = 1.5 }) => ({ wide, deep, high }),
    title: 'Cage of bars for bags of rubbish',
    recipe: { cage: { part: barredCage } },
  },
};

/** Walls one looks over, plain, with plants along the top or with a pane. @type {typeof COOKWARE} */
export const DIVIDERS = {
  lowWall: { title: 'Low wall with a coping', recipe: { wall: { part: lowWall } } },
  plantedWall: {
    takesRoom: ({ wide, deep, high }) => ({ wide: wide + 0.2, deep: deep + 0.21, high: high + 0.4 }), // its plants hang over
    title: 'Low wall with plants in it',
    usual: { wide: 2, deep: 0.42, high: 0.85 },
    recipe: {
      wall: { part: lowWall, trough: 0.3, capOf: 'stone', cap: 0xc9c2b2 },
      plants: { part: clippedPlant, on: 'wall.soil', shape: 'box', high: 0.4, stem: 0, long: 0.06, shaggy: 0.16 },
    },
  },
  screenWall: { title: 'Low wall with a glass screen', recipe: { wall: { part: lowWall, high: 0.95, screen: 0.55 } } },
};
