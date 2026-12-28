/**
 * The graduate who stands beside the statue in the square: his measures, his hair and beard, and what he wears, for the engine's people.
 * @module
 */

import { createPerson } from 'roamwright/rendering/people/person.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';

const BLACK = 0x1c1715;

/** His glasses, in metres. */
const GLASSES = {
  lens: [0.052, 0.0372],
  bridge: 0.0105,
  square: 0.42,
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
  tint: 0x8c4a19,
  tintAbove: 0x33201a,
  mirror: 0.06,
};

/** The words `createPerson` makes him of. */
export const person = {
  seed: 7,
  age: 37,
  size: 1.9 / 1.8,
  build: 1.24,
  belly: 0.35,
  skin: 0xd6a47c,
  hair: BLACK,
  eye: 0x3d2513,
  measures: {
    height: 240,
    cheekbones: 153,
    skull: 167,
    skullLong: 205,
    forehead: 131,
    jaw: 149,
    flank: 134,
    pupils: 67,
    root: 17.5,
    nose: 41.5,
    noseOut: 18,
    noseLong: 49,
    lipLong: 10.5,
    chinLong: 50,
    mouth: 67,
    lid: 4.7,
    eye: 31.5,
    slant: 3.5,
  },
  features: { spread: 0 },
  proportions: {
    heads: 7.93,
    neck: 1.3,
    neckLong: 0.9,
    slope: 1,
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
    warmth: 0.6,
    tired: 0.35,
    traits: {
      full: 0.45,
      fat: 0.16,
      hollow: 0,
      cheek: 1.0,
      neckW: 1.12,
      noseBase: 0.7,
      noseTip: -1.0,
      bridge: 0.8,
      bridgeW: 0.2,
      brow: 0.8,
      browY: -0.5,
      slope: 0.35,
      forehead: 0.5,
      corners: 1,
      smile: 3.6,
      open: 0.4,
      lipUpper: -0.4,
      lipLower: 0.4,
      fold: 1.6,
      bags: 0.4,
      hood: 0.35,
    },
    hair: {
      cut: 'combed',
      combed: 'left',
      whole: true,
      fade: { from: 98, to: -4, least: 1, sides: 7, bend: 1.2, behind: 26 },
      grey: { temples: 0.012, top: 0.003 },
      hairline: { square: 1, peak: 1.5, temples: 0 },
      beard: {
        parts: { drop: 5, soft: 40, tuft: 9 },
        long: 125,
        full: 18,
        bend: 0.75,
        lift: 0.7,
        shape: {
          cheek: 9,
          cheeks: 0.5,
          begins: -50,
          jaw: 17,
          swell: 1.3,
          narrow: 0.8,
          round: 3.6,
          forward: 30,
          tuck: 0.3,
          deep: 74,
          dense: 1.9,
          wave: 1.7,
          dry: 0.8,
          fluff: 24,
          strays: 3600,
          gleam: 0.55,
          cast: { colour: [0.09, 0.045, 0.02], share: 0.12 },
        },
      },
      moustache: {
        long: 38,
        wide: 1,
        sweep: -5,
        over: 11,
        full: 9,
        out: 4,
        gathers: 0.12,
        parted: 0.3,
        falls: 0.85,
        wisps: 0.1,
        dense: 1.9,
      },
      beardColour: 0x2a2422,
      browColour: BLACK,
      brow: 2.3,
      browForm: { up: -4.4, arch: 4.2, tail: -0.5, apart: 5, long: 1.5, dense: 2 },
      length: 1,
      volume: 1.25,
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
