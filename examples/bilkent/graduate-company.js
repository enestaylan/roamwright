/**
 * The students the graduate stands with at each of his places: who they are, what they wear and hold, and where about him they stand. All are between 19 and 24.
 * @module
 */
import { HAIR_TODAY } from 'roamwright/geometry/people/hair-today.js';
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';

const WHITE = 0xd9d8d2,
  BLACK = 0x1c1d21,
  DENIM = 0x2f3d55,
  FADED = 0x5f7896,
  people = { kinds: todaysGarments(), kit: { hairCuts: HAIR_TODAY, profile: true, softHairline: true } }, // what they are dressed and their hair is cut by
  HANDS = { grip: true, leftGrip: true },
  // young faces: soft at the cheek, clear skin, and the hair growing low at the brow
  FRESH = { eyeWhites: 0.8, weather: 0.05 },
  LOW = { peak: -8, temples: -10 },
  hers = (traits, hairline) => ({
    ...{ ...FRESH, lipRed: -0.1 },
    traits: { full: 0.9, hollow: 0, neckW: 0.88, chin: 0.6, jaw: 0.3, fold: 0.3, noseW: 0.84, ...traits },
    hair: { hairline: { ...LOW, lean: 0.03, phase: 1, ...hairline } },
  }),
  SHE = { fem: true, waist: 0.013, features: { spread: 0.55 }, ...HANDS },
  size = metres => metres / 1.8;

/** Them by their names in the workers' list of people, in the words of `createPerson`. */
const WORDS = {
  curls: {
    ...{ seed: 31, faceSeed: 5203, age: 21, size: size(1.68), ...SHE, hairStyle: 'wavy', hair: 0x2a1c14, skin: 0xd9ab8c, eye: 0x4a2f1a },
    person: hers({ lips: 1.1, corners: 0.4 }, { phase: 2.1 }),
    wears: [shoes('sneaker', WHITE), wear('jeans', FADED, { knee: 1.12, ankle: 1.2 }), wear('jersey', 0x7d2f34)],
  },
  tee: {
    ...{ seed: 12, faceSeed: 911, age: 20, size: size(1.81), ...HANDS, hairStyle: 'fade', hair: 0x1f1712, stubble: 0.4, skin: 0xcf9f7e, eye: 0x33210f },
    person: { ...FRESH, traits: { full: 0.6, corners: 0.3 } },
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', 0x25272c)],
  },
  shirt: {
    ...{ seed: 47, faceSeed: 3307, age: 23, size: size(1.71), ...SHE, hairStyle: 'lob', hair: 0x3d2817, skin: 0xe3b899, eye: 0x5a4426 },
    person: hers({ noseL: 1.02, corners: 0.3 }, { peak: -5, lean: -0.04 }),
    wears: [shoes('sneaker', BLACK), wear('jeans', 0x25272c, { knee: 0.92, ankle: 0.86 }), wear('buttoned shirt', 0x9fb6cf, { hem: 0.86 })],
  },
  pack: {
    ...{ seed: 58, faceSeed: 7121, age: 22, size: size(1.77), ...HANDS, hairStyle: 'wavy', hair: 0x3a2618, stubble: 1, skin: 0xd6a686, eye: 0x4d3a20 },
    person: { ...FRESH, traits: { full: 0.7, corners: 0.3, hollow: 0 } },
    wears: [shoes('sneaker', 0x7d8084), wear('jeans', FADED), wear('crew tee', 0xd5d2c6), wear('backpack', 0x2b3345)],
  },
  tail: {
    ...{ seed: 63, faceSeed: 1499, age: 19, size: size(1.63), ...SHE, hairStyle: 'ponytail', hair: 0x54361f, skin: 0xe6bfa3, eye: 0x3f4a2e },
    person: hers({ full: 1.2, eye: 1.07, corners: 0.4 }, { peak: -10, temples: -13, phase: 4 }),
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', 0xe3dccb, { hem: 0.94 })],
  },
  jersey: {
    ...{ seed: 74, faceSeed: 6043, age: 24, size: size(1.84), ...HANDS, hairStyle: 'combed', beard: 'short', hair: 0x1d1510, skin: 0xc99672, eye: 0x2e1c0e },
    person: { ...FRESH, traits: { full: 0.5, corners: 0.25 } },
    wears: [shoes('sneaker', BLACK), wear('trousers', 0x9a8b6e), wear('jersey', 0x3f5547)],
  },
  cardigan: {
    ...{ seed: 85, faceSeed: 2741, age: 22, size: size(1.66), ...SHE, hairStyle: 'half up', hair: 0x2c1a12, skin: 0xdcae90, eye: 0x3a2414 },
    person: hers({ cheek: 1.4, corners: 0.35 }, { temples: -12, phase: 5.2 }),
    wears: [shoes('flat', BLACK), wear('trousers', 0x2b2d33), wear('crew tee', WHITE, { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }), wear('jacket', 0x6f7b64, { hem: 0.8 })],
  },
  hood: {
    ...{ seed: 96, faceSeed: 8117, age: 20, size: size(1.75), ...HANDS, hairStyle: 'curls', hair: 0x261a12, stubble: 0.6, skin: 0xd2a07c, eye: 0x3b2612 },
    person: { ...FRESH, traits: { full: 0.8, corners: 0.3, hollow: 0 } },
    wears: [shoes('sneaker', WHITE), wear('jeans', 0x25272c), wear('hoodie', 0x46566e)],
  },
}; // prettier-ignore

/** Them for `personJobs`. */
export const students = Object.fromEntries(Object.entries(WORDS).map(([name, person]) => [name, { person, people }]));

const student = (name, at, own) => ({
  name,
  make: bodies => createPerson(WORDS[name], { ...people, bodies, material: sewnClothes() }),
  at,
  ...own,
});

/** What he does himself there: a coffee in his right hand, the other free to talk with, and his watch on it. */
export const HIMSELF = {
  holds: { right: ['cup', { sleeve: { color: 0x8a5a36 } }] },
  hang: [
    [0.13, 0.05, 0.23, -0.3, 0.03, 0, 0],
    [0.05, 0.05, 0.23, -0.36, 0.05, 0, 0],
  ],
  ...{ rests: ['hang'], watch: 'left', says: 1.6, tells: 1.1, smiles: 0.62 },
  stands: { rests: 1.35, feet: { ahead: 0.07, apart: 0.008, out: 0.2 }, steps: 0.8 },
};

/** Who stands with him, by the names of his `spots`: metres to his left and ahead of him. Those by the statue leave the side open from which one comes. */
export const COMPANY = {
  'statue-man': {
    talk: { seed: 0.37 },
    with: [
      student('curls', [0.98, 0.5], { holds: { right: 'cup' }, rests: ['hang', 'pocket', 'hang'], tells: 1.2, smiles: 0.45 }),
      student('tee', [-1.0, 0.42], { rests: ['hang', 'pocket', 'folded', 'belt'], smiles: 0.3 }),
      student('tail', [-0.62, 1.2], { holds: { left: 'telephone' }, rests: ['hang', 'belt'], smiles: 0.5 }),
    ],
  },
  'man-economics': {
    talk: { seed: 0.62 },
    with: [
      student('shirt', [-0.68, 0.98], { holds: { left: ['cup', { sleeve: { color: 0x2f5a46 } }] }, rests: ['hang', 'belt'], smiles: 0.4 }),
      student('pack', [0.72, 0.94], { holds: { right: 'strap' }, rests: ['hang', 'pocket'], smiles: 0.3 }),
    ],
  },
  'man-rectorate': {
    talk: { seed: 0.81 },
    with: [
      student('jersey', [0.92, 0.62], { holds: { right: 'cup' }, rests: ['hang', 'pocket'], tells: 0.8, smiles: 0.25 }),
      student('cardigan', [0.16, 1.32], { rests: ['hang', 'folded', 'before'], tells: 1.2, smiles: 0.45 }),
      student('hood', [-0.86, 0.78], { holds: { left: 'telephone' }, rests: ['hang', 'pocket'], smiles: 0.4 }),
    ],
  },
};
