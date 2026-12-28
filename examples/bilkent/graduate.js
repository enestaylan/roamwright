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
  lens: [0.056, 0.0395],
  bridge: 0.0135,
  square: 0.5,
  nasal: 0.05,
  flat: 0.62,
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
  tintAbove: 0x4a3024,
  mirror: 0.06,
};

/** The words `createPerson` makes him of. */
export const person = {
  seed: 7,
  age: 37,
  size: 1.9 / 1.8,
  build: 1.06,
  skin: 0xdaaa86,
  hair: BLACK,
  eye: 0x3d2513,
  measures: {
    height: 240,
    cheekbones: 153,
    skull: 167,
    skullLong: 205,
    forehead: 131,
    jaw: 152,
    flank: 134,
    pupils: 67,
    root: 17.5,
    nose: 43,
    noseOut: 18,
    noseLong: 49,
    lipLong: 10.5,
    chinLong: 50,
    mouth: 74,
    lid: 4.7,
    eye: 31.5,
    slant: 3.5,
  },
  features: { spread: 0 },
  proportions: {
    heads: 7.7,
    neck: 1.28,
    neckLong: 0.95,
    slope: 1.06,
    shoulders: 1.07,
    chest: 1.1,
    depth: 1.06,
    waist: 0.95,
    hips: 0.98,
    arms: 1.03,
    legs: 1.05,
    hands: 0.98,
    muscle: 0.6,
  },
  wears: [
    { cut: 'shoes', colour: 0x17181a, kind: 'sneaker' },
    { cut: 'trousers', colour: 0x18181b, wide: 1.06, knee: 1.06, ankle: 1.04, folds: 0.25, stiff: 0.45 },
    {
      cut: 'buttoned shirt',
      colour: 0xe9ebee,
      hem: 0.8,
      curved: 0.05,
      pocket: true,
      deep: 0.02,
      folds: 0.8,
      wide: 1.17,
      hips: 1.12,
      flanks: 0.16,
      lean: 0.1,
      arms: 1.34,
      mouth: 1.42,
      button: 0xdcdcd2,
      open: [
        [1.47, 0.036],
        [1.37, 0.002],
        [1.36, -0.01],
      ],
    },
  ],
  armBands: { right: { heights: [-0.655], width: 0.009, colour: 0x17130f }, left: { heights: [-0.65], width: 0.017, colour: 0x15120f } },
  fingerRings: { left: { 1: 0xb9bcc0, 2: 0xc6c8ca } },
  person: {
    weather: 0.12,
    oil: 0.4,
    warmth: 0.6,
    tired: 0.35,
    traits: {
      full: 0.75,
      fat: 0.06,
      hollow: 0,
      cheek: 1.7,
      neckW: 1.12,
      noseBase: 1.15,
      noseTip: -1.0,
      bridge: 0.8,
      bridgeW: 0.2,
      brow: 0.5,
      browY: -0.9,
      browIn: 0.7,
      lidLow: 1.2,
      slope: 0.35,
      forehead: 0.5,
      corners: 1.2,
      smile: 5.6,
      open: 0.4,
      lipUpper: -1,
      lipLower: 0.2,
      fold: 2.3,
      bags: 0.4,
      hood: 0.5,
    },
    hair: {
      cut: 'combed',
      combed: 'left',
      fade: { from: 98, to: -4, least: 1, sides: 13, bend: 1.2, behind: 26 },
      grey: { temples: 0.012, top: 0.003 },
      hairline: { square: 0.85, peak: -8, temples: -3 },
      beard: {
        parts: { drop: 4, soft: 18, tuft: 26, burns: 0.95 },
        long: 98,
        full: 14,
        bend: 0.75,
        lift: 0.75,
        shape: {
          cheek: 12,
          begins: -40,
          jaw: 82,
          swell: 1.95,
          narrow: 1.1,
          round: 2.5,
          forward: 20,
          tuck: 0.6,
          deep: 78,
          dense: 2.2,
          wave: 0.9,
          dry: 0.15,
          strays: 200,
          gleam: 0,
          bands: 1.6,
        },
      },
      moustache: { long: 68, wide: 1.62, sweep: -14, tips: 13, over: 9, full: 13, out: 13, parted: 0.3, gathers: 0.92, dense: 2.8 },
      beardColour: 0x241e1b,
      moustacheColour: 0x2e2622,
      browColour: BLACK,
      brow: 1.7,
      browForm: { up: -3.6, arch: 0.4, tail: -0.6, apart: 4, long: 0, dense: 3 },
      length: 1,
      volume: 1,
      quiff: 13,
      recede: 0,
    },
  },
};

/**
 * Makes him, with what he wears.
 * @param {object} [words] More words for `createPerson`, laid over his own; `bare` leaves out what he wears on his head and hands.
 * @returns {import('roamwright/rendering/people/person.js').Person} He stands on the origin and faces +z.
 */
export function createGraduate({ bare = false, ...words } = {}) {
  const him = createPerson({ ...person, ...words }, { kinds: todaysGarments(), material: sewnClothes() });
  if (!bare) wearGlasses(him, GLASSES);
  return him;
}
