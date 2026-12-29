/**
 * The kinds of canine, as numbers on one skeleton (canine-body.js), and the colours of a coat. A look names its breed (`breed`);
 * everything a breed sets, a look may set again for one animal (a lean one, a heavy one). Lengths are in withers heights. leg: the
 * elbow's height (the rest is chest); depth, girth: the ribcage; tuck: how far the belly is drawn up; bone: the limbs' thickness;
 * long: the body's length; neck: [length, thickness, carriage, 0 level to 1 upright]; head: its size; muzzle: its length; stop: the
 * step from brow to muzzle; skull: its breadth; jowl: hanging lips; ear: its shape, a row of CANINE_EARS (canine-ears.js); tail:
 * [length, carriage, brush]; fur: the coat's length; ruff: the mane round the neck; fang: the canines; hock: the hock's height against
 * the elbow's; hump: the shoulders raised over the withers; croup: the hips raised over a dog's (a cat's back rises to its rump).
 * Colours: saddle (a darker back), pale (a lighter belly, throat and inner leg), mask (a dark muzzle), socks (dark feet), mottle
 * (blotches of the second colour), white (how far white may spread over it from the feet, the breast, the blaze and the tail's tip, 0
 * to 1: a beast has a share of that by its own colour and height), agouti (banded guard hairs and wolf markings), cheeks (how white a
 * wild one's lips, cheeks, brows and throat are), grizzle (a muzzle
 * flecked with grey), mange (bare patches), scars, withered (0 to 1: one long dead whose body still goes: the flesh gone from under its hide, the
 * hide split over sinew and bone, the sockets of its eyes empty).
 *
 * @level part
 * @module
 */

import { CANINE_EARS } from './canine-ears.js';
import { NO_ANIMAL_OPTIONS, numbersOf } from './animal-options.js';

/** The numbers every canine starts from, which a breed and then a look set again (see above). */
export const CANINE_BASE = {
  leg: 0.53,
  depth: 1,
  girth: 0.95,
  tuck: 1,
  bone: 1,
  long: 1,
  neck: [1, 1, 0.45],
  head: 1,
  muzzle: 0.9,
  stop: 0.95,
  skull: 1,
  jowl: 0.15,
  orb: 1.1, // how big its eyes are for its head, a wolf's being 1: the smaller the beast, the bigger
  slant: 0.24, // how far their outer corners are raised, radians
  blunt: 1, // how deep and broad the muzzle stays out to the nose; 0 is a fox's point
  ear: CANINE_EARS.wolf,
  tail: [1.38, 0.08, 1.3],
  fur: 1,
  ruff: 1,
  fang: 1,
  hock: 0.47,
  hump: 0,
  croup: 0,
  paw: 1,
  saddle: 0.55,
  pale: 0.6,
  mask: 0,
  socks: 0,
  mottle: 0,
  white: 0,
  agouti: 0,
  cheeks: 0,
  grizzle: 0,
  mange: 0,
  scars: 0,
  withered: 0,
  leer: 0, // a snarl it always wears
  tilt: 0, // and a head carried askew
  kin: 'canine', // whose body it has (geometry/animals/beast-kin.js): 'cat', 'bear', 'rat' and 'ape' go on the same skeleton
  great: 0, // of a cat: from a house cat's build (0) to a tiger's (1)
  gaunt: 0, // of an ape: how far it is starved to its bones
  flesh: undefined, // of an ape: its bare skin, linear [r, g, b], where that is not a common one's
  darkEye: false, // whether the whites of its eyes are dark
  wings: 0, // whether it has a bat's wings folded on its back
  points: 0, // and how far its ears are drawn out to a point
  earTag: null, // the colour, 0xrrggbb, of the plate a town's vet has put through its right ear
  patched: 0, // how much of a cat's coat is white below
  ease: 0, // how much of a house dog it is: one scratches, stretches and yawns when it is left alone, and wags its tail at who comes
};
const HOUSE_CAT = {
  kin: 'cat',
  leg: 0.5,
  girth: 1,
  tuck: 0.5,
  bone: 1.55,
  long: 1.12,
  neck: [1, 1, 0.35],
  tail: [1.18, 0.3, 1],
  fur: 0.6,
  ruff: 0.2,
  hock: 0.325,
  paw: 1,
  saddle: 0.35,
  pale: 0.5,
  mottle: 0.75,
  ease: 1,
};
/** The breeds the kit knows, by name: `wolf`, `jackal`, `arcticFox`, `redFox`, `mastiff`, `lapdog`,
 * `hound` (a scent hound), `streetDog`, `cat`, `plainCat`, `patchedCat`,
 * `panther`, `tiger`, `lioness`, `terrier`, `rat` and `bear`; and `canine`, which is `CANINE_BASE` as it stands. A world tells its
 * own with `defineKind('creature', …)`, each `like` one of these and with any of `CANINE_BASE`'s keys. */
export const CANINE_BREEDS = {
  canine: {},
  // a desert wolf: long in the leg, narrow, deep in the chest, a brush of a tail
  wolf: {
    agouti: 1,
    cheeks: 0.75,
    saddle: 0.9,
    pale: 0.85,
    grizzle: 0.2,
    skull: 1.12,
    orb: 1,
    slant: 0.46,
    muzzle: 0.84,
    blunt: 1.3,
    stop: 1,
    paw: 1.12,
    ruff: 1.05,
    head: 1.1,
  },
  // A scent hound carries a square muzzle on a long neck, with low hanging ears and a high, fine tail.
  hound: {
    ease: 1,
    depth: 1.1,
    girth: 1.04,
    bone: 1.07,
    neck: [1.1, 1.06, 0.48],
    muzzle: 0.96,
    stop: 1.25,
    skull: 1.06,
    jowl: 0.68,
    ear: CANINE_EARS.hound,
    tail: [1.06, 0.58, 0.43],
    fur: 0.25,
    ruff: 0.22,
    saddle: 0.9,
    pale: 0.82,
  },
  // a jackal-like beast: slighter, big upright ears, a pointed muzzle
  jackal: {
    blunt: 0.1,
    leg: 0.57,
    depth: 0.88,
    girth: 0.82,
    tuck: 1.1,
    bone: 0.82,
    neck: [1, 0.85, 0.5],
    head: 0.94,
    muzzle: 1.1,
    stop: 0.65,
    skull: 0.9,
    orb: 1.12,
    slant: 0.42,
    jowl: 0,
    ear: CANINE_EARS.jackal,
    tail: [1.12, 0.05, 1.25],
    fur: 0.7,
    ruff: 0.5,
    agouti: 0.65,
    cheeks: 0.6,
    saddle: 0.8,
    pale: 0.8,
  },
  // an arctic fox: low and long on short legs under a deep coat, a heavy brush carried low, small rounded ears and a short
  // muzzle; its coat one colour (white in winter, grey-brown in summer) with little saddle or pale belly
  arcticFox: {
    blunt: 0,
    leg: 0.46,
    depth: 0.92,
    girth: 0.92,
    tuck: 0.8,
    bone: 0.72,
    long: 1.1,
    neck: [0.85, 1.1, 0.5],
    head: 1.02,
    muzzle: 0.82,
    stop: 0.75,
    skull: 0.95,
    orb: 1.16,
    slant: 0.5,
    jowl: 0,
    ear: { ...CANINE_EARS.wolf, width: 0.1, height: 0.094, cup: 0.3, tip: 1, fur: 1 },
    tail: [1.46, 0.12, 1.6],
    fur: 1.35,
    ruff: 1.3,
    fang: 0.6,
    paw: 0.95,
    saddle: 0.15,
    pale: 0.3,
  },
  // a red fox: fine-boned, a narrow pointed muzzle, tall ears black behind, black feet, white lips and throat and a deep brush
  redFox: {
    blunt: -0.9,
    leg: 0.52,
    depth: 0.88,
    girth: 0.82,
    tuck: 1,
    bone: 0.7,
    long: 1.08,
    neck: [0.95, 0.95, 0.5],
    muzzle: 0.94,
    stop: 0.62,
    skull: 0.92,
    orb: 1.12,
    slant: 0.5,
    jowl: 0,
    ear: CANINE_EARS.redFox,
    tail: [1.5, 0.1, 1.6],
    fur: 1,
    ruff: 0.8,
    fang: 0.6,
    paw: 0.95,
    saddle: 0.1,
    pale: 0.9,
    cheeks: 1,
    socks: 0.9,
  },
  // a herding dog of the cattle plains: huge and muscular, broad in the skull, mottled and tawny
  mastiff: {
    ease: 1,
    leg: 0.5,
    depth: 1.08,
    girth: 1.25,
    tuck: 0.6,
    bone: 1.3,
    neck: [0.85, 1.35, 0.45],
    head: 1.22,
    muzzle: 0.8,
    stop: 1.5,
    skull: 1.3,
    orb: 0.88,
    jowl: 1,
    ear: CANINE_EARS.mastiff,
    tail: [0.9, 0.3, 0.55],
    fur: 0.55,
    ruff: 0.5,
    fang: 1.2,
    paw: 1.15,
    saddle: 0.3,
    pale: 0.35,
    mask: 0.8,
    mottle: 0.6,
    scars: 3,
  },
  // a lapdog: soft shaggy coat, short muzzle, hanging ears, curved tail over the back
  lapdog: {
    blunt: 0.2,
    ease: 1,
    leg: 0.4,
    depth: 0.9,
    girth: 1.15,
    tuck: 0.3,
    bone: 1.05,
    long: 1.02,
    neck: [0.7, 1.15, 0.6],
    head: 1.4,
    muzzle: 0.38,
    stop: 1.9,
    skull: 1.2,
    jowl: 0.45,
    ear: CANINE_EARS.lapdog,
    tail: [0.75, 0.85, 0.55],
    fur: 1.35,
    ruff: 0.75,
    fang: 0.55,
    saddle: 0.15,
    pale: 0.3,
    mask: 0.45,
    mange: 0.15,
  },
  // a street cur: rangy, short in the coat, a tail carried in a curve
  streetDog: {
    white: 0.7,
    blunt: 0.6,
    ease: 1,
    leg: 0.56,
    girth: 0.9,
    bone: 0.9,
    ear: { ...CANINE_EARS.streetDog, size: 0.88 },
    tail: [1.1, 0.43, 0.59],
    fur: 0.45,
    ruff: 0.3,
    stop: 1.08,
    mask: 0.88,
    saddle: 0.62,
    pale: 0.75,
    mottle: 0.4,
    mange: 0.25,
  },
  // a house cat: a shallow chest on fine legs, the back long and level, a short neck and a round head; its numbers are against its own build
  // (geometry/animals/feline-anatomy.js), of which 1 is the measured cat
  cat: HOUSE_CAT,
  // a cat of one colour, sleek, with no more than a ghost of its stripes
  plainCat: {
    ...HOUSE_CAT,
    fur: 0.5,
    saddle: 0.15,
    pale: 0.12,
    mottle: 0.06,
  },
  // and one with white on it: the muzzle, the throat, the breast, the belly and the paws, and a blaze between the eyes
  patchedCat: {
    ...HOUSE_CAT,
    patched: 1,
  },
  // a leopard as black as it is born: long and low, lighter in the head and the forearm than a tiger, its marks hardly seen in its coat
  panther: {
    kin: 'cat',
    great: 0.8,
    muzzle: 0.96,
    skull: 1.02,
    stop: 0.9,
    leg: 0.48,
    girth: 0.98,
    tuck: 0.55,
    bone: 2,
    long: 1.24,
    neck: [1, 1.05, 0.35],
    tail: [1.15, 0.3, 1],
    fur: 0.5,
    ruff: 0.15,
    hock: 0.31,
    paw: 1,
    saddle: 0.1,
    pale: 0,
    mottle: 0.15,
  },
  // a tiger: the same build grown great, heavy in the shoulder and the forearm, long in the muzzle, white below with a ruff at the cheeks
  tiger: {
    kin: 'cat',
    great: 1,
    muzzle: 1,
    skull: 1,
    stop: 1,
    leg: 0.49,
    girth: 1.05,
    tuck: 0.5,
    bone: 2.25,
    long: 1.26,
    neck: [1, 1.12, 0.35],
    tail: [1.0, 0.3, 1],
    fur: 0.65,
    ruff: 0.7,
    hock: 0.31,
    paw: 1,
    saddle: 0.1,
    pale: 0.95,
    mottle: 0.95,
  },
  // a lioness: a tiger's build with less of a ruff and no marks, the muzzle longer, the forehead flatter and the face straighter from brow to nose
  lioness: {
    kin: 'cat',
    great: 1,
    muzzle: 1.13,
    skull: 0.94,
    stop: 0.45,
    leg: 0.5,
    girth: 1,
    tuck: 0.6,
    bone: 2.1,
    long: 1.22,
    neck: [1, 1.05, 0.35],
    tail: [1.0, 0.3, 1],
    fur: 0.5,
    ruff: 0.15,
    hock: 0.31,
    paw: 1,
    saddle: 0.1,
    pale: 0.55,
    mottle: 0,
  },
  // a ratter: small, wiry, quick, a docked tail held up
  terrier: {
    blunt: 0.4,
    ease: 1,
    leg: 0.5,
    girth: 1,
    bone: 1,
    neck: [0.9, 1.05, 0.6],
    head: 1.15,
    muzzle: 0.9,
    stop: 1.2,
    ear: CANINE_EARS.terrier,
    tail: [0.4, 0.9, 0.3],
    fur: 0.9,
    ruff: 0.6,
    saddle: 0.5,
    pale: 0.5,
    mottle: 0.3,
  },
  // a brown rat, low and pear-shaped: its numbers are against its own build (geometry/animals/murine-anatomy.js), whose height is that of its arched back
  rat: {
    kin: 'rat',
    girth: 1,
    bone: 1,
    long: 1,
    neck: [1, 1, 0.2],
    tail: [1, 0, 1],
    fur: 0.75,
    paw: 1,
    saddle: 0.45,
    pale: 0.6,
    agouti: 0.7,
  },
  // a chimpanzee: its numbers are against its own build (geometry/animals/primate-anatomy.js)
  ape: {
    kin: 'ape',
    girth: 1,
    long: 1,
    neck: [1, 1, 0.3],
    tail: [0, 0, 1],
    great: 1,
    fur: 1,
    ruff: 0.4,
    hump: 0.01,
    saddle: 0.2,
    pale: 0,
    socks: 0,
  },
  // a brown bear: its numbers are against its own build (geometry/animals/ursine-anatomy.js), a hump over the shoulders and a heavy coat
  bear: {
    kin: 'bear',
    leg: 0.45,
    girth: 1,
    bone: 1,
    long: 1.12,
    neck: [1, 1, 0.2],
    tail: [0.1, 0, 1],
    fur: 1.15,
    ruff: 0.8,
    paw: 1,
    hump: 0.02,
    saddle: 0.3,
    pale: 0.15,
    mask: -0.45,
    socks: 0.55,
    agouti: 0.5,
  },
  // a wild boar, against its own build (geometry/animals/swine-anatomy.js); `ruff` is the mane along its back
  boar: {
    kin: 'swine',
    leg: 0.5,
    girth: 1,
    bone: 1,
    long: 1,
    neck: [1, 1, 0.2],
    tail: [1, 0, 1],
    fur: 1,
    ruff: 1,
    paw: 1,
    hump: 0.02,
    saddle: 0.35,
    pale: 0.1,
    mask: 0.3,
    socks: 0.9,
    agouti: -0.7,
  },
};

/**
 * The numbers of one animal: its breed's (`numbersOf`; for a name nobody knows the world's `canineFallback`, or a street dog's), with
 * whatever its look sets for itself.
 *
 * @param {{ breed?: string | object }} L Its look: a breed and any of `CANINE_BASE`'s keys.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @returns {object} The numbers, a new object.
 */
function breedOf(L, options = NO_ANIMAL_OPTIONS) {
  const p = { ...CANINE_BASE, ...numbersOf(L.breed, CANINE_BREEDS, options, options.canineFallback ?? 'streetDog') };
  for (const key in CANINE_BASE) if (L[key] !== undefined) p[key] = L[key];
  return p;
}

export { breedOf };
