/**
 * Whom the graduate stands with at each of his places: students of 19 to 24, and at two of them a professor; what they wear and hold, and where about him they stand.
 * @module
 */
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';

const WHITE = 0xd9d8d2,
  BLACK = 0x1c1d21,
  DENIM = 0x2f3d55,
  FADED = 0x5f7896;

/** Them by their names in the workers' list of people, in the words of `youngToday`. */
const WORDS = {
  curls: {
    ...{ seed: 31, faceSeed: 5203, age: 21, tall: 1.68, fem: true, hairStyle: 'wavy', hair: 0x2a1c14, skin: 0xd9ab8c, eye: 0x4a2f1a },
    traits: { lips: 1.1, corners: 0.4 },
    hairline: { phase: 2.1 },
    wears: [shoes('sneaker', WHITE), wear('jeans', FADED, { knee: 1.12, ankle: 1.2 }), wear('jersey', 0x7d2f34)],
  },
  tee: {
    ...{ seed: 12, faceSeed: 911, age: 20, tall: 1.81, hairStyle: 'fade', hair: 0x1f1712, stubble: 0.4, skin: 0xcf9f7e, eye: 0x33210f },
    traits: { full: 0.6, corners: 0.3 },
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', 0x25272c)],
  },
  shirt: {
    ...{ seed: 47, faceSeed: 3307, age: 23, tall: 1.71, fem: true, hairStyle: 'lob', hair: 0x3d2817, skin: 0xe3b899, eye: 0x5a4426 },
    traits: { noseL: 1.02, corners: 0.3 },
    hairline: { peak: -5, lean: -0.04 },
    wears: [shoes('sneaker', BLACK), wear('jeans', 0x25272c, { knee: 0.92, ankle: 0.86 }), wear('buttoned shirt', 0x9fb6cf, { hem: 0.86 })],
  },
  pack: {
    ...{ seed: 58, faceSeed: 7121, age: 22, tall: 1.77, hairStyle: 'wavy', hair: 0x3a2618, stubble: 1, skin: 0xd6a686, eye: 0x4d3a20 },
    traits: { full: 0.7, corners: 0.3, hollow: 0 },
    wears: [shoes('sneaker', 0x7d8084), wear('jeans', FADED), wear('crew tee', 0xd5d2c6), wear('backpack', 0x2b3345)],
  },
  tail: {
    ...{ seed: 63, faceSeed: 1499, age: 19, tall: 1.63, fem: true, hairStyle: 'ponytail', hair: 0x54361f, skin: 0xe6bfa3, eye: 0x3f4a2e },
    traits: { full: 1.2, eye: 1.07, corners: 0.4 },
    hairline: { peak: -10, temples: -13, phase: 4 },
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', 0xe3dccb, { hem: 0.94 })],
  },
  jersey: {
    ...{ seed: 74, faceSeed: 6043, age: 24, tall: 1.84, hairStyle: 'combed', beard: 'short', hair: 0x1d1510, skin: 0xc99672, eye: 0x2e1c0e },
    traits: { full: 0.5, corners: 0.25 },
    wears: [shoes('sneaker', BLACK), wear('trousers', 0x9a8b6e), wear('jersey', 0x3f5547)],
  },
  cardigan: {
    ...{ seed: 85, faceSeed: 2741, age: 22, tall: 1.66, fem: true, hairStyle: 'half up', hair: 0x2c1a12, skin: 0xdcae90, eye: 0x3a2414 },
    traits: { cheek: 1.4, corners: 0.35 },
    hairline: { temples: -12, phase: 5.2 },
    wears: [shoes('flat', BLACK), wear('trousers', 0x2b2d33), wear('crew tee', WHITE, { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }), wear('jacket', 0x6f7b64, { hem: 0.8 })],
  },
  hood: {
    ...{ seed: 96, faceSeed: 8117, age: 20, tall: 1.75, hairStyle: 'curls', hair: 0x261a12, stubble: 0.6, skin: 0xd2a07c, eye: 0x3b2612 },
    traits: { full: 0.8, corners: 0.3, hollow: 0 },
    wears: [shoes('sneaker', WHITE), wear('jeans', 0x25272c), wear('hoodie', 0x46566e)],
  },
}; // prettier-ignore

/** The professors who stand with them at times, in the words of `createPerson`, and the glasses they wear. */
const PROFESSORS = {
  'professor of economics': {
    ...{ seed: 118, faceSeed: 4409, age: 56, size: 1.77 / 1.8, hairStyle: 'receding', beard: 'short', hair: 0x8f8b86, skin: 0xd3a283, eye: 0x4a3420 },
    ...{ grip: true, leftGrip: true, belly: 0.012 },
    wears: [shoes('oxford', 0x4a3222), wear('buttoned shirt', 0x9fb2c8, { hem: 0.97 }), wear('trousers', 0x7d7058), wear('blazer', 0x2a3140)],
  },
  'professor of engineering': {
    ...{ seed: 131, faceSeed: 2213, age: 49, size: 1.67 / 1.8, fem: true, waist: 0.013, hairStyle: 'lob', hair: 0x5d4f45, skin: 0xdfb294, eye: 0x4f3b26 },
    ...{ grip: true, leftGrip: true, features: { spread: 0.55 } },
    wears: [shoes('loafer', BLACK), wear('trousers', 0x3a3d45), wear('crew tee', WHITE, { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }), wear('blazer', 0x574b43)],
  },
}; // prettier-ignore
const GLASSES = { frame: 0x1a1714, tint: 0xf4f4f0, tintAbove: 0xf0f0ec };

const people = todaysPeople();

/** Them for `personJobs`. */
export const company = Object.fromEntries([
  ...Object.entries(WORDS).map(([name, words]) => [name, { person: youngToday(words), people }]),
  ...Object.entries(PROFESSORS).map(([name, person]) => [name, { person, people }]),
]);

const one = (name, at, own) => ({
  name,
  make(bodies) {
    const made = createPerson(company[name].person, { ...people, bodies, material: sewnClothes() });
    if (PROFESSORS[name]) wearGlasses(made, GLASSES);
    return made;
  },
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

/** Who stands with him, by the names of his `spots`: metres to his left and ahead of him. Those by the statue leave the side open from which one comes, so that he is seen whole. */
export const COMPANY = {
  'statue-man': {
    talk: { seed: 0.37 },
    with: [
      one('curls', [1.04, 0.3], { holds: { right: 'cup' }, rests: ['hang', 'pocket', 'hang'], tells: 1.2, smiles: 0.45 }),
      one('tee', [-1.02, 0.4], { rests: ['hang', 'pocket', 'folded', 'belt'], smiles: 0.3 }),
      one('tail', [0.56, 1.24], { holds: { left: 'telephone' }, rests: ['hang', 'belt'], smiles: 0.5 }),
    ],
  },
  'man-economics': {
    talk: { seed: 0.62 },
    with: [
      one('shirt', [-0.9, 0.72], { holds: { left: ['cup', { sleeve: { color: 0x2f5a46 } }] }, rests: ['hang', 'belt'], smiles: 0.4 }),
      one('pack', [0.94, 0.58], { holds: { right: 'strap' }, rests: ['hang', 'pocket'], smiles: 0.3 }),
      one('professor of economics', [0.1, 1.4], { rests: ['behind', 'pocket', 'folded'], says: 1.3, stands: { steps: 0.6 }, smiles: 0.35 }),
    ],
  },
  'man-rectorate': {
    talk: { seed: 0.81 },
    with: [
      one('jersey', [1.02, 0.36], { holds: { right: 'cup' }, rests: ['hang', 'pocket'], tells: 0.8, smiles: 0.25 }),
      one('cardigan', [0.64, 1.27], { rests: ['hang', 'folded', 'before'], tells: 1.2, smiles: 0.45 }),
      one('professor of engineering', [-0.32, 1.46], { rests: ['before', 'folded', 'hang'], says: 1.2, smiles: 0.4 }),
      one('hood', [-1.02, 0.62], { holds: { left: 'telephone' }, rests: ['hang', 'pocket'], smiles: 0.4 }),
    ],
  },
};
