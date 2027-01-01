/**
 * The recipes of what gives light: lamps, lanterns, torches, braziers and a censer, each a row of parts. A row's `flame` says how large its
 * fire is and how much light it gives; the joint `flame` of one of its parts says where it burns. What hangs has a chain to the ceiling
 * (`ceiling`, or `chain: { long }`), and what is on a wall has the wall at its back. The lamps of today that are let into a ceiling or hang on a cord
 * of their own (`drop`) have the ceiling where they are set down.
 *
 * @level whole
 * @module
 */
import { cordShade, lightCase, litSign, lowPost, spotCan } from './electric-parts.js';
import { trunk } from './hearth-parts.js';
import { armedPost, bracket, branches, fireBasket, glowGlobe, glowStone, jetRing, lanternBody, wick } from './light-parts.js';
import { ringChandelier } from './ring-lights.js';
import { candle } from './small-parts.js';
import { bail, vessel } from './vessel-parts.js';
import { loopHandle } from './ware-parts.js';
import { chain, coals, splayedLegs, torchStave } from './fire-parts.js';
import { FIRE_BOWL, STREET, metal } from './street-kinds.js';
import { onWall } from './spread.js';
import { letterRow } from './stroke-letters.js';

const IRON = 0x3e3a37,
  BRASS = 0x9b7a3c,
  BRONZE = 0x7f6d53,
  OIL = 0x3a2a10;

// Outlines from the foot to the rim, as shares of half the breadth and of the height.
const LAMP_BOWL = [
    [0.1, 0],
    [0.5, 0.12],
    [0.86, 0.5],
    [0.96, 0.84],
    [1, 0.86],
    [1, 1],
  ],
  OIL_LAMP = [
    [0.5, 0],
    [0.62, 0.1],
    [0.96, 0.42],
    [1, 0.6],
    [0.74, 0.9],
    [0.5, 1],
  ],
  // a foot, a shaft and what widens under a bowl
  COLUMN = [
    [1, 0],
    [1, 0.1],
    [0.84, 0.13],
    [0.32, 0.18],
    [0.28, 0.5],
    [0.32, 0.86],
    [0.7, 0.97],
    [0.7, 1],
  ],
  LAMP_STAND = [
    [1, 0],
    [1, 0.02],
    [0.7, 0.035],
    [0.16, 0.05],
    [0.11, 0.08],
    [0.11, 0.5],
    [0.18, 0.52],
    [0.11, 0.54],
    [0.11, 0.95],
    [0.3, 0.985],
    [0.3, 1],
  ],
  // a shaft, a pierced ball and its pointed lid
  CENSER = [
    [0.22, 0],
    [0.2, 0.55],
    [0.34, 0.58],
    [0.86, 0.66],
    [1, 0.75],
    [0.88, 0.83],
    [0.56, 0.87],
    [0.6, 0.875],
    [0.32, 0.93],
    [0.08, 0.985],
    [0, 1],
  ];

const hungBowl = {
  bowl: metal(LAMP_BOWL, { thick: 0.006, full: 0.72, drink: OIL }),
  wick: { part: wick, on: 'bowl.rim', tip: 0, over: 0.08 },
  hangers: { part: splayedLegs, on: 'bowl.rim', wide: 0.23, head: 0.02, high: 0.16, thick: 0.007, tie: 0 },
  chain: { part: chain, on: 'hangers.top', detail: 1 },
};

/**
 * What burns, by name. `flame`: the height of its fire in metres; its light, in units of a small fire, and what it gives as a light of the
 * moving world where that is less (`siteLight`), `lift` metres over the flame; its linear colour; `lit: false` for one that is lit only when
 * told. `bars`: whether it bars a walker's way, where its size does not say it:
 * not what hangs or is fixed over people's heads.
 *
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean, flame?: { size: number, light: number, siteLight?: number, lift?: number, tint?: number[], lit?: boolean } }>}
 */
export const LIGHTS = {
  oilLamp: {
    title: 'Oil lamp',
    usual: { wide: 0.11, high: 0.045, color: 0x9a6a47 },
    flame: { size: 0.04, light: 0.22 },
    recipe: {
      body: { part: vessel, outline: OIL_LAMP, lip: 0.9, thick: 0.004, full: 0.7, drink: OIL },
      wick: { part: wick, on: 'body.spout' },
      handle: { part: loopHandle, on: 'body.wall', turn: Math.PI, from: 0.25, to: 0.85, out: 0.03, thick: 0.009 },
    },
  },
  lampStand: {
    title: 'Lamp on a stand',
    usual: { wide: 0.3, high: 1.25, color: BRASS },
    flame: { size: 0.05, light: 0.5 },
    recipe: {
      stand: metal(LAMP_STAND, { closed: true }),
      bowl: metal(OIL_LAMP, { on: 'stand.rim', wide: 0.17, high: 0.06, lip: 0.7, thick: 0.004, full: 0.7, drink: OIL }),
      wick: { part: wick, on: 'bowl.spout' },
    },
  },
  lantern: {
    title: 'Lantern',
    flame: { size: 0.05, light: 0.45, tint: [1, 0.72, 0.42] },
    recipe: { body: { part: lanternBody }, bail: { part: bail, on: 'body.ring', wide: null, rise: 0.045, thick: 0.005, color: 0x8a6a34 } },
  },
  hangingLantern: {
    title: 'Hanging lantern',
    bars: false,
    usual: { wide: 0.32, high: 0.78, color: BRASS },
    flame: { size: 0.06, light: 0.45, tint: [1, 0.72, 0.42] },
    recipe: {
      body: { part: lanternBody, hood: 0.26, foot: 0.23, pointed: true },
      chain: { part: chain, on: 'body.ring', detail: 1 },
    },
  },
  wallLantern: {
    title: 'Lantern on a wall',
    bars: false,
    usual: { color: IRON },
    flame: { size: 0.05, light: 0.6, tint: [1, 0.72, 0.42] },
    recipe: {
      bracket: { part: bracket, high: 0.5, wide: 0.06, reach: 0.55, arm: 0.9, thick: 0.022, braced: true, hangs: 0.38 },
      body: { part: lanternBody, on: 'bracket.hung', wide: 0.16, high: 0.31 },
      bail: { part: bail, on: 'body.ring', wide: null, rise: 0.07, thick: 0.007 },
    },
  },
  poleLantern: {
    title: 'Lantern on a pole',
    usual: { high: 2.9, color: IRON },
    flame: { size: 0.05, light: 0.6, tint: [1, 0.72, 0.42] },
    recipe: {
      post: { part: armedPost },
      body: { part: lanternBody, on: 'post.hung', wide: 0.18, high: 0.33 },
      bail: { part: bail, on: 'body.ring', wide: null, rise: 0.07, thick: 0.007 },
    },
  },
  hangingLamp: {
    title: 'Hanging lamp',
    bars: false,
    usual: { wide: 0.25, high: 0.12, color: IRON },
    flame: { size: 0.06, light: 0.5 },
    recipe: hungBowl,
  },
  hangingGlobe: {
    title: 'Glowing globe on a chain',
    bars: false,
    flame: { size: 0.1, light: 0.45, tint: [1, 0.86, 0.66] },
    recipe: {
      globe: { part: glowGlobe },
      chain: { part: chain, link: 0.05, color: BRASS, detail: 1 },
    },
  },
  ringLamp: {
    title: 'Ring of gas jets on a chain',
    bars: false,
    flame: { size: 0.02, light: 1.4, tint: [1, 0.74, 0.42] },
    recipe: { ring: { part: jetRing }, chain: { part: chain, on: 'ring.hub', color: BRASS, detail: 1 } },
  },
  ringChandelier: {
    hangs: true,
    takesRoom: ({ wide = 2.4, drop = 3 }) => ({ wide, deep: wide, high: drop }),
    title: 'Chandelier of rings',
    bars: false,
    flame: { size: 0.02, light: 2.6, tint: [1, 0.82, 0.58] },
    recipe: { rings: { part: ringChandelier } },
  },
  ceilingBox: {
    title: 'Ceiling light',
    bars: false,
    flame: { size: 0.02, light: 1.1, tint: [0.94, 0.97, 1] },
    recipe: { case: { part: lightCase } },
  },
  tubeLight: {
    title: 'Bare tube in its case',
    bars: false,
    usual: { wide: 1.25, deep: 0.09, high: 0.07 },
    flame: { size: 0.02, light: 0.9, tint: [0.92, 0.98, 1] },
    recipe: { case: { part: lightCase, front: 'tubes', tubes: 1 } },
  },
  downlight: {
    title: 'Spot in a ceiling',
    bars: false,
    flame: { size: 0.02, light: 0.45, tint: [1, 0.88, 0.72] },
    recipe: { can: { part: spotCan } },
  },
  uplight: {
    title: 'Spot in the floor',
    bars: false,
    flame: { size: 0, light: 0.32, tint: [1, 0.64, 0.32] },
    recipe: { can: { part: spotCan, up: true, color: IRON } },
  },
  shadeLamp: {
    title: 'Lamp with a shade on a cord',
    bars: false,
    flame: { size: 0.05, light: 0.7, tint: [1, 0.84, 0.62] },
    recipe: { shade: { part: cordShade } },
  },
  wallGlobe: {
    takesRoom: ({ bracket = {}, globe = {} }) => {
      const diameter = globe.wide ?? 0.2;
      return {
        wide: Math.max(bracket.wide ?? 0.07, diameter),
        deep: (bracket.reach ?? 0.16) + diameter / 2,
        high: Math.max(bracket.high ?? 0.2, diameter),
        back: 0,
      };
    },
    title: 'Globe lamp on a wall',
    bars: false,
    usual: { color: IRON },
    flame: { size: 0.08, light: 0.55, tint: [1, 0.86, 0.66] },
    recipe: {
      bracket: { part: bracket, high: 0.2, wide: 0.07, reach: 0.16, thick: 0.018, hangs: 0.03 },
      globe: { part: glowGlobe, on: 'bracket.hung', wide: 0.2 },
    },
  },
  twinSpot: {
    title: 'Wall light that shines up and down',
    bars: false,
    flame: { size: 0.02, light: 0.5, tint: [1, 0.86, 0.66] },
    recipe: {
      bracket: { part: bracket, low: 0.1, high: 0.1, wide: 0.08, reach: 0.12, arm: 0.5, thick: 0.03, hangs: 0 },
      over: { part: spotCan, on: 'bracket.hold', wide: 0.11, out: 0.14, up: true },
      under: { part: spotCan, on: 'bracket.hold', wide: 0.11, out: 0.14 },
    },
  },
  pathLamp: {
    title: 'Low lamp beside a path',
    flame: { size: 0.02, light: 0.4, tint: [1, 0.82, 0.58] },
    recipe: { post: { part: lowPost } },
  },
  exitSign: {
    takesRoom: onWall(0.36, 0.05, 0.18),
    title: 'Lit sign of the way out',
    bars: false,
    flame: { size: 0.01, light: 0.08, tint: [0.4, 1, 0.6] },
    recipe: { sign: { part: litSign } },
  },
  wordSign: {
    takesRoom: ({ sign: { wide = 1.2, high = 0.26, thick = 0.07 } = {} }) => ({ wide, deep: thick, high }),
    title: 'Lit sign with words',
    bars: false,
    flame: { size: 0.01, light: 0.12, tint: [1, 0.96, 0.88] },
    recipe: {
      sign: { part: litSign, wide: 1.2, high: 0.26, thick: 0.07, shows: [], ground: 0xf1efe6, color: 0x2b2d30 },
      words: { part: letterRow, on: 'sign.foot', text: 'LIFT', high: 0.13, fit: 1.1, of: 'glow', color: 0x15171a, over: 0.002 },
    },
  },
  torch: { title: 'Torch', flame: { size: 0.26, light: 0.8 }, recipe: { torch: { part: torchStave } } },
  poleTorch: STREET.poleTorch,
  wallTorch: {
    title: 'Torch on a wall',
    bars: false,
    flame: { size: 0.26, light: 0.8 },
    recipe: {
      bracket: { part: bracket, low: 0.15, high: 0.3, reach: 0.17, ring: 0.055, lean: 0.25 },
      torch: { part: torchStave, on: 'bracket.hold', sunk: 0.36, over: 0.18 },
    },
  },
  wallCresset: {
    title: 'Fire basket on a wall',
    bars: false,
    usual: { color: IRON },
    flame: { size: 0.32, light: 0.6 },
    recipe: {
      bracket: { part: bracket, high: 0.34, wide: 0.06, reach: 0.32, arm: 0.8, braced: true },
      basket: { part: fireBasket, on: 'bracket.hold' },
      coals: { part: coals, on: 'basket.inside', wide: null, count: 7, over: 0.41 },
    },
  },
  candelabra: {
    title: 'Candelabra',
    usual: { color: BRASS },
    flame: { size: 0.05, light: 0.28 },
    recipe: { stand: { part: branches }, candles: { part: candle, on: 'stand.cups', high: 0.2, thick: 0.032 } },
  },
  wallSconce: {
    title: 'Sconce',
    bars: false,
    usual: { color: BRONZE },
    flame: { size: 0.05, light: 0.28 },
    recipe: {
      bracket: { part: bracket, high: 0.3, reach: 0.25, arm: 0.5 },
      cup: metal(LAMP_BOWL, { on: 'bracket.hold', wide: 0.12, high: 0.045, thick: 0.004 }),
      candle: { part: candle, on: 'cup.inside', high: 0.15, thick: 0.034 },
    },
  },
  crystalSconce: {
    title: 'Shining stone on a wall',
    bars: false,
    usual: { color: BRONZE },
    recipe: {
      bracket: { part: bracket, high: 0.6, reach: 0.36, arm: 0.5 },
      cup: metal(LAMP_BOWL, { on: 'bracket.hold', wide: 0.24, high: 0.16, thick: 0.006 }),
      stone: { part: glowStone, on: 'cup.inside', wide: 0.2, high: 0.5, sunk: 0.02 },
    },
  },
  brazier: STREET.brazier,
  tallBrazier: {
    title: 'Fire basket on a pole',
    usual: { long: 5 },
    flame: { size: 0.8, light: 2 },
    recipe: {
      pole: { part: trunk, upright: true, thick: 0.2 },
      stays: { part: splayedLegs, wide: 2, high: 2.6, head: 0.24, thick: 0.1, tie: 0, of: 'wood', color: 0x4a3a2a },
      basket: { part: fireBasket, on: 'pole.top', wide: 1.4, high: 0.9, bars: 12, thick: 0.04 },
      coals: { part: coals, on: 'basket.inside', wide: null, heap: 0.24, count: 24, over: 0.44 },
    },
  },
  columnBrazier: {
    title: 'Brazier on a column',
    usual: { color: 0x82776a },
    flame: { size: 0.18, light: 1.3, tint: [1, 0.68, 0.34] },
    recipe: {
      stand: metal(COLUMN, { wide: 0.56, high: 0.74, closed: true }),
      bowl: metal(FIRE_BOWL, { on: 'stand.rim', wide: 0.68, high: 0.2, thick: 0.02 }),
      coals: { part: coals, on: 'bowl.inside', level: 0.55, wide: 0.6, heap: 0.1, count: 14, over: 0.03 },
    },
  },
  censer: {
    title: 'Censer',
    bars: true,
    usual: { color: BRASS },
    flame: { size: 0.18, light: 0.4, lit: false }, // it smokes
    recipe: {
      legs: { part: splayedLegs, wide: 0.34, head: 0.06, high: 0.24, thick: 0.022, tie: 0 },
      body: metal(CENSER, { wide: 0.36, high: 1.34, closed: true }),
      top: { part: wick, on: 'body.rim', tip: 0, over: 0.1 },
    },
  },
  chain: { title: 'Chain', bars: false, recipe: { chain: { part: chain } } },
};
