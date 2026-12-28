/**
 * The graduate who stands beside the statue in the square: his measures, his hair and beard, and what he wears, for the engine's people.
 * @module
 */

import { createPerson } from 'roamwright/rendering/people/person.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';

const BLACK = 0x1c1816;

/** His glasses, in metres. */
const GLASSES = {
  lens: [0.0535, 0.0365],
  bridge: 0.0135,
  square: 0.48,
  nasal: 0.12,
  flat: 0.8,
  taper: 0.17,
  raise: 0.03,
  rim: 0.0026,
  heavy: 1.1,
  high: 0.4,
  bar: 0.0075,
  arm: 0.007,
  drop: 0.0008,
  frame: 0x0b0a0a,
  inlay: 0xd6d9dc,
  tint: 0xc0661f,
  tintAbove: 0x2a1a11,
  mirror: 0.04,
};

/** The words `createPerson` makes him of. */
export const person = {
  seed: 7,
  age: 37,
  size: 1.965 / 1.8,
  build: 1.06,
  skin: 0xd49b79,
  hair: BLACK,
  eye: 0x37200f,
  measures: {
    height: 234,
    cheekbones: 153,
    skull: 167,
    skullLong: 205,
    forehead: 131,
    jaw: 152,
    flank: 134,
    pupils: 66,
    root: 17.5,
    nose: 43,
    noseOut: 18,
    noseLong: 45.5,
    lipLong: 14.5,
    chinLong: 53,
    mouth: 74,
    lid: 5.3,
    eye: 31,
    slant: 3.5,
  },
  features: { spread: 0 },
  proportions: {
    heads: 7.8,
    neck: 1.28,
    neckLong: 0.95,
    slope: 1.3,
    square: 0.01,
    shoulders: 1.09,
    chest: 1.1,
    depth: 1.06,
    waist: 0.95,
    hips: 0.98,
    arms: 1.03,
    legs: 1.06,
    hands: 0.98,
    muscle: 0.6,
  },
  wears: [
    { cut: 'shoes', colour: 0x17181a, kind: 'sneaker' },
    { cut: 'trousers', colour: 0x18181b, wide: 1.02, knee: 1.12, ankle: 1.14, heel: 0.094, folds: 0, stiff: 0.6, taut: 0.3 },
    {
      cut: 'buttoned shirt',
      colour: 0xe9ebee,
      hem: 0.8,
      curved: 0.05,
      lined: 0.3,
      pocket: true,
      cuffs: true,
      collar: { close: 0.006, belly: 0.0012 },
      deep: 0.01,
      ironed: true,
      folds: 0.25,
      stiff: 0.55,
      wide: 1.13,
      hips: 1.15,
      flanks: 0.16,
      lean: 0.2,
      arms: 1.2,
      mouth: 1.24,
      sleeve: 0.575,
      button: 0xdcdcd2,
      open: [
        [1.47, 0.036],
        [1.39, 0.002],
        [1.38, -0.01],
      ],
    },
  ],
  armBands: {
    right: { bare: true, heights: [-0.652], width: 0.009, colour: 0x17130f },
    left: {
      bare: true,
      heights: [-0.656],
      width: 0.017,
      colour: { color: 0x15120f, of: 'leather' },
      dial: { colour: 0xe8e8e4, rim: 0x94979b, high: 0.0052 },
    },
  },
  pendant: {
    form: 'eagle',
    high: 0.0266,
    deep: 0.0048,
    looks: 'right',
    metal: 0xb0b3b8,
    dark: 0.97,
    falls: 0.004,
    chain: { thick: 0.0015, metal: 0x8f9297 },
  },
  fingerRings: {
    left: {
      1: { colour: 0x8e9296, wide: 0.0026, thick: 0.0007 },
      2: { colour: 0x8a8e92, wide: 0.0044, thick: 0.0009, stone: { colour: 0x16110f } },
    },
  },
  person: {
    eyeWhites: 0.78,
    earHollow: 0.6,
    weather: 0.12,
    oil: 0.6,
    warmth: 0.7,
    tired: 0.35,
    traits: {
      full: 0.95,
      fat: 0.06,
      hollow: 0,
      cheek: 2.1,
      neckW: 1.12,
      noseBase: 0.8,
      noseTip: -0.2,
      bridge: 0.8,
      bridgeW: 0.2,
      brow: 0.5,
      browY: 0.1,
      browIn: -0.2,
      lidLow: 2.3,
      slope: 0.35,
      forehead: 0.5,
      corners: 0.6,
      smile: 2.2,
      beam: 3,
      lips: 0.9,
      eye: 1.35,
      open: 2,
      lipUpper: -0.6,
      lipLower: 0.3,
      fold: 2.8,
      bags: 0.4,
      hood: 0.3,
    },
    hair: {
      cut: 'combed',
      combed: 'left',
      fade: { from: 98, to: -6, least: 1, sides: 9.5, bend: 1.7, behind: 46, topBehind: 4 },
      grey: 0,
      hairline: { square: 1, edge: 9, peak: -6, temples: -4 },
      beard: {
        parts: { drop: 4, soft: 9, tuft: 26, burns: 0.95 },
        long: 88,
        full: 14,
        bend: 0.75,
        lift: 0.75,
        shape: {
          cheek: 10,
          begins: -40,
          jaw: 82,
          swell: 2.2,
          narrow: 1,
          round: 2.2,
          forward: 20,
          tuck: 0.6,
          deep: 78,
          dense: 1.25,
          wave: 0.9,
          dry: 0.15,
          soft: 0.4,
          behind: [0.98, 30],
          strays: 70,
          gleam: 0,
          bands: 0.8,
        },
      },
      moustache: { long: 66, wide: 1.5, sweep: -9, tips: 13, over: 9.5, full: 10, out: 9, parted: 0, gathers: 0.86, falls: 0.3, dense: 3 },
      beardColour: 0x201f20,
      moustacheColour: 0x1a191a,
      browColour: BLACK,
      brow: 1.5,
      browForm: { up: -0.8, arch: 0.8, tail: 0.5, apart: 4.5, long: 1, dense: 2, thins: 0.3 },
      length: 1.25,
      volume: 1.2,
      quiff: 9,
      ribbon: 4,
      through: 1.9,
      recede: 0,
    },
  },
};

// What he does with his hands while he stands: both hang close and loose, now the one and now the other a little forward, and at times
// the thumb of the right one is hooked where the pocket is.
const LEFT = [0.09, 0.05, 0.07, -0.14, 0, 0, 0],
  RIGHT = [-0.07, 0.04, 0.06, -0.2, 0.04, 0, -0.03],
  AT_EASE = [
    [LEFT, RIGHT],
    [RIGHT, LEFT],
    [LEFT, [0.48, -0.51, 0.45, -1.2, 0.58, 0.63, -0.02]],
  ];

/**
 * Makes him, with what he wears.
 * @param {object} [words] More words for `createPerson`, laid over his own; `bare` leaves out what he wears on his head and hands.
 * @returns {import('roamwright/rendering/people/person.js').Person} He stands on the origin and faces +z.
 */
export function createGraduate({ bare = false, ...words } = {}) {
  const him = createPerson({ ...person, ...words }, { kinds: todaysGarments(), material: sewnClothes() });
  him.move('stand', { habits: AT_EASE });
  if (!bare) wearGlasses(him, GLASSES);
  return him;
}
