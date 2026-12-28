/**
 * The graduate who stands beside the statue in the square: his measures, his hair and beard, and what he wears, for the engine's people.
 * @module
 */

import { createPerson } from 'roamwright/rendering/people/person.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';

const BLACK = 0x1c1715;

/** His glasses, in metres. */
const GLASSES = {
  lens: [0.0555, 0.0405],
  bridge: 0.012,
  square: 0.42,
  flat: 0.62,
  taper: 0.13,
  raise: 0.03,
  rim: 0.0026,
  heavy: 1.1,
  high: 0.4,
  bar: 0.0075,
  arm: 0.007,
  drop: 0.0035,
  frame: 0x0b0a0a,
  inlay: 0xd6d9dc,
  tint: 0x9d5118,
  tintAbove: 0x361f13,
  mirror: 0.075,
};

/** The words `createPerson` makes him of. */
export const person = {
  seed: 7,
  age: 37,
  size: 1.9 / 1.8,
  build: 1.24,
  belly: 0.35,
  skin: 0xe3b19b,
  hair: BLACK,
  eye: 0x33200f,
  measures: {
    height: 249,
    cheekbones: 153,
    skull: 163,
    skullLong: 205,
    forehead: 124,
    jaw: 134,
    flank: 115,
    pupils: 67,
    root: 20,
    nose: 43,
    noseOut: 17,
    noseLong: 59,
    lipLong: 15.5,
    chinLong: 50,
    mouth: 59,
    lid: 4.6,
    eye: 31.5,
    slant: 3.5,
  },
  features: { spread: 0 },
  proportions: {
    heads: 7.64,
    neck: 1.36,
    neckLong: 0.9,
    slope: 1.1,
    shoulders: 1.08,
    chest: 1.1,
    depth: 1.1,
    waist: 1.14,
    hips: 1.06,
    arms: 1.12,
    hands: 1.08,
  },
  person: {
    weather: 0.12,
    oil: 0.4,
    warmth: 1.25,
    tired: 0.35,
    traits: {
      full: 0.95,
      fat: 0.38,
      hollow: 0,
      cheek: 1.1,
      neckW: 1.12,
      noseBase: 1.1,
      noseTip: -0.35,
      bridge: 0.3,
      bridgeW: 0.8,
      brow: 0.85,
      browY: -0.5,
      slope: 0.35,
      forehead: 0.5,
      corners: 1,
      smile: 1.4,
      open: 2.4,
      lipUpper: -0.4,
      lipLower: 1.1,
      fold: 1.3,
      bags: 0.3,
      hood: 0.4,
    },
    hair: {
      cut: 'combed',
      fade: { from: 90, to: -36, least: 1.2, bend: 2.3, behind: 6 },
      grey: { temples: 0.5, top: 0.008 },
      hairline: { square: 1, peak: 1.5, temples: 0 },
      beard: {
        parts: { drop: 20, soft: 30 },
        long: 76,
        full: 18,
        bend: 0.75,
        lift: 0.7,
        shape: {
          cheek: 7,
          cheeks: 0.42,
          begins: -58,
          jaw: 64,
          swell: 1.04,
          narrow: 0.92,
          round: 3.6,
          forward: 25,
          tuck: 0.6,
          deep: 84,
          dense: 1.3,
          wave: 3,
          dry: 1.1,
          strays: 1800,
          gleam: 0.45,
          cast: { colour: [0.09, 0.045, 0.02], share: 0.5 },
        },
      },
      moustache: { long: 36, wide: 0.86, sweep: 0, over: 13, full: 13, out: 5, gathers: 0.12, parted: 0, falls: 0.85, dense: 1.8 },
      beardColour: 0x2d2522,
      browColour: BLACK,
      brow: 1.8,
      browForm: { up: -2.2, arch: -2, tail: 5, apart: 4, long: 1, dense: 1.9 },
      length: 1,
      volume: 1.75,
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
  const him = createPerson({ ...person, ...words });
  if (!bare) wearGlasses(him, GLASSES);
  return him;
}
