/**
 * Street and park trees and the register of species and forms grown by name with `growKind`.
 * Each stream keeps the same seed independent of which other kinds a world grows.
 *
 * ```js
 * import { TREE_KINDS } from 'roamwright/geometry/plants/tree-kinds.js';
 *
 * const forms = TREE_KINDS.blueSpruce.forms.length; // how many forms to choose among in growKind('blueSpruce', { form })
 * ```
 *
 * @level whole
 * @need the names of street and park trees and the forms of each
 * @module
 */
import { CHESTNUT, JUNIPER, LIME, LIME_FORMS, PLUM, POPLAR, POPLAR_FORMS, SILVER_POPLAR, SILVER_POPLAR_FORMS } from './avenue-trees.js';
import { BARKS } from './bark-atlas.js';
import { STREET_TREES } from './street-tree-kinds.js';
import { BIRCH, CEDAR, CEDAR_FORMS, CYPRESS, OAK, OAK_FORMS, PINE, SPRUCE, SPRUCE_FORMS, WILLOW } from './tree-species.js';

/** A maple of streets and lawns: a straight bole and a close egg of a crown, fresh green, its boughs seen where it opens. */
export const MAPLE = Object.freeze({
  bole: { height: 4.6, clear: 2.0, lean: 0.15, wander: 0.06 },
  crown: { foot: 2.3, top: 8.6, reach: 2.7, lobes: 20, size: [0.9, 1.4], flat: 0.9, profile: [0.78, 1.05, 1.02, 0.78, 0.25], light: 2500 },
  shoots: { step: 0.22, sight: 3, reached: 0.26, inertia: 0.78, rise: 0.12, wander: 0.26, sag: 0.008, most: 3600 },
  wood: { girth: 0.17, exponent: 2.1, roots: 0, flare: 0.45, colour: 0x857a6c, bark: BARKS.ridged, moss: 0.15, stubs: 1 },
  leaf: {
    ...{ tile: 'broad', card: 0.55, each: 4, along: 2, spread: 0.85, level: 0.2, hang: 0.12, thick: 0.1, shade: 0.55 },
    greens: [0x5a7432, 0x557030, 0x607a37, 0x526d2f, 0x5d7734],
  },
  far: { tile: 'broadBough', card: 1.25, each: 2, cell: 0.8 },
});
/** A maple's forms: the common one; young and slender; older, broad and round. */
export const MAPLE_FORMS = Object.freeze([
  {},
  {
    bole: { ...MAPLE.bole, height: 4.2, clear: 1.7 },
    crown: { ...MAPLE.crown, foot: 1.9, top: 6.9, reach: 1.75, lobes: 13, size: [0.75, 1.1], light: 1500 },
    wood: { ...MAPLE.wood, girth: 0.09 },
  },
  {
    bole: { ...MAPLE.bole, height: 4.4, clear: 2.2, lean: 0.35 },
    crown: {
      ...MAPLE.crown,
      foot: 2.5,
      top: 9.4,
      reach: 3.6,
      lobes: 23,
      size: [1.1, 1.6],
      profile: [0.9, 1.08, 1.02, 0.8, 0.3],
      light: 2000,
    },
    wood: { ...MAPLE.wood, girth: 0.25 },
  },
]);

/** An ash: tall and open, its boughs climbing, with light sprays of narrow leaflets and much sky between. */
export const ASH = Object.freeze({
  bole: { height: 6.2, clear: 2.8, lean: 0.3, wander: 0.1 },
  crown: { foot: 3.2, top: 10.8, reach: 3.0, lobes: 15, size: [0.95, 1.5], flat: 0.85, profile: [0.7, 1.0, 1.05, 0.8, 0.3], light: 1900 },
  shoots: { step: 0.24, sight: 3.2, reached: 0.28, inertia: 0.82, rise: 0.16, wander: 0.24, sag: 0.012, most: 3000 },
  wood: { girth: 0.2, exponent: 2.05, roots: 0, flare: 0.45, colour: 0x8f8778, bark: BARKS.ridged, moss: 0.2, stubs: 2 },
  leaf: {
    ...{ tile: 'narrow', card: 0.6, each: 3, along: 2, spread: 0.9, level: 0.15, hang: 0.25, thick: 0.08, shade: 0.6 },
    greens: [0x697a3f, 0x62743b, 0x6e7e43, 0x5e7038, 0x6b7c41],
  },
  far: { tile: 'narrowBough', card: 1.35, each: 2, cell: 0.9 },
});
/** An ash's forms: the common one; a young one; a tall one that leans. */
export const ASH_FORMS = Object.freeze([
  {},
  {
    bole: { ...ASH.bole, height: 4.6, clear: 2.0 },
    crown: { ...ASH.crown, foot: 2.3, top: 7.4, reach: 2.0, lobes: 11, light: 1300 },
    wood: { ...ASH.wood, girth: 0.1 },
  },
  { bole: { ...ASH.bole, height: 7.4, clear: 3.4, lean: 0.7 }, crown: { ...ASH.crown, foot: 3.9, top: 12.8, reach: 2.8 } },
]);

// The narrow crown follows the stem far above the first fork. The older tree divides into three upright leaders.
const WHITE_POPLAR = {
  bole: { height: 12.9, clear: 3.4, lean: 1.14, wander: 0.16 },
  crown: {
    foot: 5.1,
    top: 14.3,
    reach: 1.34,
    lobes: 26,
    size: [0.83, 1.26],
    flat: 1.48,
    profile: [0.69, 1, 0.95, 0.82, 0.23],
    light: 2800,
  },
  shoots: { step: 0.26, sight: 3.5, reached: 0.31, inertia: 0.72, rise: 0.38, wander: 0.21, sag: 0.005, most: 2900 },
  wood: { ...MAPLE.wood, girth: 0.155, colour: 0xd3cfc4, bark: BARKS.papery, moss: 0.03, stubs: 3 },
  leaf: { ...MAPLE.leaf, card: 0.54, spread: 0.62, hang: 0.17, shade: 0.72, greens: [0x637a43, 0x718c50, 0x657d49, 0x738853, 0x5e733e] },
  far: { ...MAPLE.far, cell: 0.78 },
};
// A nursery tree has been cleared of low branches. Its straight lower stem still fits inside a stake tie.
const YOUNG_POPLAR = {
  bole: { height: 4.1, clear: 1.95, lean: 0.085, wander: 0.007 },
  crown: { ...WHITE_POPLAR.crown, foot: 2.55, top: 4.65, reach: 0.48, lobes: 13, size: [0.27, 0.44], flat: 1.16, light: 610 },
  shoots: { ...WHITE_POPLAR.shoots, step: 0.13, sight: 1.2, reached: 0.16, most: 660 },
  wood: { ...WHITE_POPLAR.wood, girth: 0.033, stubs: 0 },
  leaf: { ...WHITE_POPLAR.leaf, card: 0.31, each: 3, shade: 0.56 },
  far: { ...WHITE_POPLAR.far, card: 0.59, cell: 0.4 },
};
const WHITE_POPLAR_FORMS = [
  {},
  {
    bole: { ...WHITE_POPLAR.bole, height: 3.4, lean: 0.48, clear: 2.9, fork: { count: 3, length: 5.7, pitch: 1.39 } },
    crown: { ...WHITE_POPLAR.crown, foot: 5.45, top: 14.8, reach: 1.72 },
    wood: { ...WHITE_POPLAR.wood, girth: 0.21 },
  },
];

/** A black pine of a park or a planted wood: a dense cone on a short bare stem, dull green, its long needles in plumes that turn up to the light at every bough's end. */
export const BLACK_PINE = Object.freeze({
  bole: { height: 9.5, clear: 1.5, lean: 0.35, wander: 0.1 },
  crown: { foot: 1.6, top: 10.4, reach: 2.4, lobes: 34, size: [0.8, 1.2], flat: 1.1, profile: [0.95, 1.0, 0.84, 0.6, 0.24], light: 1500 },
  shoots: { step: 0.3, sight: 3.2, reached: 0.36, inertia: 0.72, rise: 0.24, wander: 0.3, sag: 0.006, most: 2300 },
  wood: { ...PINE.wood, roots: 0, girth: 0.21, colour: 0x7c6f63, moss: 0.05 },
  leaf: {
    ...{ tile: 'needle', card: 0.96, each: 3, along: 2, spread: 0.6, level: 0, hang: -0.5, thick: 0.1, shade: 0.42 },
    greens: [0x5f7240, 0x586b3b, 0x677a45, 0x526537, 0x627540],
  },
  far: { tile: 'needleBough', card: 1.55, each: 3, cell: 0.7, hang: -0.45 },
});
/** A black pine's forms: the common one; an older one, taller and broad to its blunt top; a young cone, clad nearly to the ground. */
export const BLACK_PINE_FORMS = Object.freeze([
  {},
  {
    bole: { ...BLACK_PINE.bole, height: 11, clear: 2.3, lean: 0.6 },
    crown: {
      ...BLACK_PINE.crown,
      foot: 2.6,
      top: 12.2,
      reach: 3.1,
      lobes: 38,
      size: [0.95, 1.4],
      flat: 0.9,
      profile: [0.8, 1.0, 0.95, 0.76, 0.42],
      light: 1550,
    },
    shoots: { ...BLACK_PINE.shoots, step: 0.38, reached: 0.46 },
    wood: { ...BLACK_PINE.wood, girth: 0.28 },
    leaf: { ...BLACK_PINE.leaf, card: 1.08 },
    far: { ...BLACK_PINE.far, cell: 0.85, card: 1.75 },
  },
  {
    bole: { ...BLACK_PINE.bole, height: 5.6, clear: 0.7 },
    crown: {
      ...BLACK_PINE.crown,
      foot: 0.8,
      top: 6.4,
      reach: 1.7,
      lobes: 22,
      size: [0.6, 0.95],
      profile: [1.0, 0.95, 0.74, 0.48, 0.14],
      light: 1000,
    },
    wood: { ...BLACK_PINE.wood, girth: 0.11 },
    leaf: { ...BLACK_PINE.leaf, card: 0.76 },
    far: { ...BLACK_PINE.far, card: 1.3 },
  },
]);

// A spreading juniper, with sprays that turn up at the ends of low, nearly horizontal limbs.
const CREEPING_JUNIPER = {
  bole: { height: 0.33, clear: 0.08, lean: 0.095, wander: 0.025 },
  crown: { foot: 0.35, top: 0.85, reach: 0.9, lobes: 11, size: [0.38, 0.57], flat: 0.61, profile: [1, 0.94, 0.68, 0.2], light: 360 },
  shoots: { step: 0.145, sight: 1.6, reached: 0.18, inertia: 0.68, rise: 0.055, wander: 0.35, sag: 0.005, most: 370 },
  wood: { ...BLACK_PINE.wood, girth: 0.065, stubs: 0 },
  leaf: {
    ...{ tile: 'needle', card: 0.35, each: 3, along: 2, spread: 0.95, level: 0.05, hang: -0.3, thick: 0.1, shade: 0.75 },
    greens: [0x576c39, 0x586f3a, 0x486032, 0x5f753d, 0x516636],
  },
  far: { tile: 'needle', card: 0.62, each: 4, cell: 0.37, hang: -0.25 },
};

/** The blue spruce of lawns and squares: a close cone down to the grass, its needles bloomed over with silver blue. */
export const BLUE_SPRUCE = Object.freeze({
  ...SPRUCE,
  bole: { ...SPRUCE.bole, height: 9.6, clear: 0.5 },
  whorls: {
    ...SPRUCE.whorls,
    foot: 0.55,
    reach: 2.45,
    droop: 0.22,
    lift: 0.36,
    hang: 0.18,
    apart: 0.42,
    profile: [1, 0.98, 0.84, 0.64, 0.44, 0.24, 0.05],
  },
  leaf: { ...SPRUCE.leaf, shade: 0.55, greens: [0x74857a, 0x6a7c70, 0x808f83, 0x61746a, 0x7a8b7e] },
});
/** A blue spruce's forms: the common one; young and close; tall and thinning with age. */
export const BLUE_SPRUCE_FORMS = Object.freeze([
  {},
  {
    bole: { ...BLUE_SPRUCE.bole, height: 5.6, clear: 0.3 },
    whorls: { ...BLUE_SPRUCE.whorls, foot: 0.35, reach: 1.75, apart: 0.36 },
    wood: { ...SPRUCE.wood, girth: 0.11 },
  },
  {
    bole: { ...BLUE_SPRUCE.bole, height: 12.2, clear: 1.3 },
    whorls: { ...BLUE_SPRUCE.whorls, foot: 1.4, reach: 2.7, gaps: 0.16, droop: 0.42, hang: 0.4 },
    leaf: { ...BLUE_SPRUCE.leaf, greens: [0x60796d, 0x577164, 0x6a8276, 0x50695d, 0x637c70] },
  },
]);

/**
 * Every kind by its name, with its forms: what `growKind` grows, here or on a worker.
 *
 * @type {Object<string, { species: object, forms: readonly object[], stream: number }>}
 */
export const TREE_KINDS = Object.freeze({
  youngPoplar: { species: YOUNG_POPLAR, forms: [{}], stream: 557 },
  whitePoplar: { species: WHITE_POPLAR, forms: WHITE_POPLAR_FORMS, stream: 467 },
  creepingJuniper: { species: CREEPING_JUNIPER, forms: [{}], stream: 547 },
  maple: { species: MAPLE, forms: MAPLE_FORMS, stream: 443 },
  ash: { species: ASH, forms: ASH_FORMS, stream: 449 },
  blackPine: { species: BLACK_PINE, forms: BLACK_PINE_FORMS, stream: 457 },
  blueSpruce: { species: BLUE_SPRUCE, forms: BLUE_SPRUCE_FORMS, stream: 461 },
  oak: { species: OAK, forms: OAK_FORMS, stream: 463 },
  spruce: { species: SPRUCE, forms: SPRUCE_FORMS, stream: 977 },
  cedar: { species: CEDAR, forms: CEDAR_FORMS, stream: 377 },
  pine: { species: PINE, forms: [{}], stream: 431 },
  willow: { species: WILLOW, forms: [{}], stream: 421 },
  cypress: { species: CYPRESS, forms: [{}], stream: 419 },
  birch: { species: BIRCH, forms: [{}], stream: 433 },
  poplar: { species: POPLAR, forms: POPLAR_FORMS, stream: 479 },
  silverPoplar: { species: SILVER_POPLAR, forms: SILVER_POPLAR_FORMS, stream: 487 },
  lime: { species: LIME, forms: LIME_FORMS, stream: 491 },
  chestnut: { species: CHESTNUT, forms: [{}], stream: 499 },
  plum: { species: PLUM, forms: [{}], stream: 503 },
  juniper: { species: JUNIPER, forms: [{}], stream: 509 },
  plane: { ...STREET_TREES.plane, stream: 521 },
  locust: { ...STREET_TREES.locust, stream: 523 },
  heaven: { ...STREET_TREES.heaven, stream: 541 },
});
