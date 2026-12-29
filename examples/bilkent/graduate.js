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
  lens: [0.0525, 0.0382],
  bridge: 0.0135,
  square: 0.4,
  nasal: 0.12,
  flat: 0.52,
  taper: 0.12,
  raise: 0.03,
  rim: 0.0026,
  heavy: 1.1,
  high: 0.4,
  bar: 0.0072,
  arm: 0.007,
  drop: 0.0062,
  frame: 0x0b0a0a,
  inlay: 0xd6d9dc,
  tint: 0xccb9a3,
  tintAbove: 0xb5a390,
  mirror: 0.04,
};

/** The words `createPerson` makes him of. @type {object} */
export const person = {
  seed: 7,
  age: 37,
  size: 1.965 / 1.8,
  build: 1.06,
  skin: 0xdba587,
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
    nose: 48,
    noseOut: 21,
    noseLong: 49,
    lipLong: 15.5,
    chinLong: 53,
    mouth: 74,
    lid: 5.3,
    eye: 31,
    slant: 3.5,
  },
  features: { spread: 0 },
  proportions: {
    heads: 7.8,
    neck: 1.14,
    neckLong: 0.95,
    slope: 1.1,
    square: 1.25,
    shoulders: 1.09,
    chest: 1.05,
    depth: 0.98,
    waist: 1.04,
    hips: 0.98,
    arms: 1.03,
    legs: 1.06,
    hands: 0.98,
    muscle: 0.35,
  },
  wears: [
    { cut: 'shoes', colour: 0x1c1d20, kind: 'runner' },
    {
      cut: 'trousers',
      colour: 0x232326,
      wide: 1.08,
      knee: 0.94,
      ankle: 0.94,
      breaks: 1,
      heel: 0.084,
      worn: 0,
      folds: 0,
      stiff: 0.6,
      taut: 0.3,
    },
    {
      cut: 'buttoned shirt',
      colour: 0xe9ebee,
      hem: 0.88,
      curved: 0.05,
      lined: 0.3,
      pocket: true,
      cuffs: true,
      collar: { close: 0.006, belly: 0.0012, sharp: 1, point: 0.068, spread: 0.3 },
      deep: 0.016,
      ironed: true,
      folds: 0.5,
      stiff: 0.55,
      wide: 1.06,
      hips: 1.07,
      flanks: 0.05,
      lean: 0.1,
      arms: 1.2,
      mouth: 1.22,
      sleeve: 0.6,
      button: 0xdcdcd2,
      crisp: 0.9,
      lap: 0.016,
      armhole: 0.78,
      open: [
        [1.47, 0.037],
        [1.335, 0.002],
        [1.325, -0.01],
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
    noseHollow: 1,
    weather: 0.12,
    oil: 0.6,
    warmth: 0.7,
    tired: 0.35,
    traits: {
      full: 0.95,
      fat: 0.06,
      hollow: 0,
      cheek: 2.5,
      noseBase: 1.6,
      noseTip: -1,
      bridge: 1.1,
      bridgeW: 0.8,
      brow: 0.5,
      browY: 0.1,
      browIn: -0.2,
      lidLow: 2.3,
      slope: 0.35,
      forehead: 0.5,
      corners: 0.9,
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
      fade: { from: 98, to: -6, least: 1, sides: 8, bend: 1.6, over: 6, behind: 46, topBehind: 4 },
      grey: 0,
      hairline: { square: 1, edge: 9, peak: -6, temples: -4 },
      beard: {
        parts: { drop: 15, soft: 24, sag: 1, even: 1, tuft: 26, burns: 0.95 },
        long: 98,
        full: 14,
        bend: 0.75,
        lift: 0.6,
        shape: {
          cheek: 10,
          begins: -40,
          jaw: 38,
          swell: 1.95,
          narrow: 1,
          round: 2.7,
          forward: 20,
          tuck: 0.6,
          deep: 78,
          dense: 1.5,
          wave: 1.7,
          dry: 0.32,
          soft: 0.1,
          trimmed: 0.85,
          close: 1.2,
          behind: [0.98, 30],
          strays: 70,
          gleam: 0,
          bands: 0.8,
        },
      },
      moustache: {
        long: 66,
        wide: 1.4,
        sweep: -14,
        tips: 11,
        over: 9.5,
        covers: 15.5,
        full: 10,
        out: 3,
        parted: 0,
        gathers: 0.86,
        falls: 0.3,
        dense: 6,
      },
      beardColour: 0x2a2829,
      moustacheColour: 0x2c2a2b,
      browColour: BLACK,
      brow: 3,
      browForm: { up: 0.8, arch: 2.2, tail: 4.6, apart: 2, long: 2, dense: 3.4, thins: 0.35 },
      length: 0.95,
      volume: 1,
      quiff: 9,
      ribbon: 4,
      through: 1.9,
      recede: 0,
    },
  },
};

/** What his clothes are cut by. */
export const people = { kinds: todaysGarments() };

// What he does with his hands while he stands: both hang close and loose, now the one and now the other a little forward, and at times
// the right comes up in front of the pocket, with room for his shoulders to turn toward a visitor.
const LEFT = [0.13, 0.05, 0.23, -0.3, 0.03, 0, 0],
  RIGHT = [0, 0.04, 0.22, -0.38, 0.05, 0, -0.03],
  AT_EASE = [
    [LEFT, RIGHT],
    [RIGHT, LEFT],
    [LEFT, [0.41, -0.51, 0.45, -1.2, 0.58, 0.63, -0.02]],
  ];

/**
 * Makes him, with what he wears.
 * @param {object} [words] More words for `createPerson`, laid over his own; `bare` leaves out what he wears on his head and hands.
 * @param {object} [options] More options for `createPerson`: his `bodies`, where a worker has built them.
 * @returns {import('roamwright/rendering/people/person.js').Person} He stands on the origin and faces +z.
 */
export function createGraduate({ bare = false, ...words } = {}, options = {}) {
  const him = createPerson({ ...person, ...words }, { ...people, material: sewnClothes(), ...options });
  him.move('stand', { habits: AT_EASE, rests: 1.45, feet: { ahead: 0.07, apart: 0.008, out: 0.2 } });
  if (!bare) wearGlasses(him, GLASSES);
  return him;
}
