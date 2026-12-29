/**
 * The trees set out along roads, avenues and the belts beside them, as numbers `growTree` takes: the Lombardy poplar, the silver poplar, the lime, the horse chestnut, the wild plum
 * and the upright juniper. `growKind` (plant-trees.js) grows each by its name, here or on a worker. Worker-safe.
 *
 * ```js
 * import { growKind } from 'roamwright/geometry/plants/plant-trees.js';
 * import { LIME } from 'roamwright/geometry/plants/avenue-trees.js';
 *
 * const { near, far } = growKind('poplar', { form: 0, seed: 3 }); // a tall green column
 * const heavy = { ...LIME, crown: { ...LIME.crown, reach: 4 } }; // one's own, for `growTree`
 * ```
 *
 * @level whole
 * @need poplars, limes, chestnuts and plum trees along a road, a drive or a field's edge
 * @module
 */
import { BARKS } from './bark-atlas.js';
import { BIRCH, CYPRESS, FRUIT_TREE } from './tree-species.js';

const LEAF = { each: 3, along: 3, spread: 0.6, level: 0.15, hang: 0.12, thick: 0.1, shade: 0.45 };

/** A Lombardy poplar: a column fifteen metres high, all its boughs going up beside the bole, green nearly to the ground. */
export const POPLAR = Object.freeze({
  bole: { height: 13.2, clear: 0.9, lean: 0.35, wander: 0.08 },
  crown: {
    foot: 1.7,
    top: 15.4,
    reach: 1.05,
    lobes: 22,
    size: [0.6, 1.0],
    flat: 1.5,
    profile: [0.7, 1, 1.1, 1.05, 0.85, 0.55, 0.15],
    light: 2300,
  },
  shoots: { step: 0.26, sight: 3, reached: 0.3, inertia: 0.8, rise: 0.5, wander: 0.18, sag: 0, most: 3000 },
  wood: {
    ...{
      girth: 0.24,
      exponent: 2.2,
      roots: 5,
      flare: 0.6,
      colour: 0x8b8577,
      bark: BARKS.furrowed,
      moss: 0.12,
      stubs: 2,
      round: 10,
      least: 0.009,
    },
  },
  leaf: { ...LEAF, tile: 'round', card: 0.52, greens: [0x5b7434, 0x67803b, 0x4f682f, 0x738a43, 0x5f7a3a] },
  far: { tile: 'roundBough', card: 1.15, each: 2, cell: 0.75 },
});
/** Its forms: the common one; a young one; an old one, open below and ragged at its head. */
export const POPLAR_FORMS = Object.freeze([
  {},
  {
    bole: { ...POPLAR.bole, height: 8.6, clear: 0.7 },
    crown: { ...POPLAR.crown, foot: 1.2, top: 10.2, reach: 0.8, lobes: 15, light: 1500 },
    wood: { ...POPLAR.wood, girth: 0.13 },
  },
  {
    bole: { ...POPLAR.bole, height: 15, clear: 2.6, lean: 0.8 },
    crown: {
      ...POPLAR.crown,
      foot: 3.4,
      top: 17.6,
      reach: 1.5,
      lobes: 21,
      size: [0.7, 1.2],
      profile: [0.6, 1.1, 0.8, 1.15, 0.7, 0.8, 0.2],
    },
    wood: { ...POPLAR.wood, girth: 0.32, stubs: 6 },
  },
]);

/** A silver poplar: tall and loose on a pale, dark-scarred stem that forks low, its leaves grey-green and never still. */
export const SILVER_POPLAR = Object.freeze({
  bole: { height: 10.6, clear: 3.2, lean: 0.9, wander: 0.16 },
  crown: {
    foot: 3.9,
    top: 13.6,
    reach: 2.5,
    lobes: 17,
    size: [0.85, 1.4],
    flat: 1.05,
    profile: [0.55, 0.9, 1.1, 1, 0.75, 0.3],
    light: 2300,
  },
  shoots: { step: 0.26, sight: 3.2, reached: 0.3, inertia: 0.82, rise: 0.3, wander: 0.24, sag: 0.008, most: 3000 },
  wood: { ...BIRCH.wood, girth: 0.22, colour: 0xc6c1b0, dark: 0x4a4238, round: 11 },
  leaf: { ...LEAF, tile: 'round', card: 0.54, greens: [0x74854f, 0x82925c, 0x687a45, 0x8f9c6a, 0x71844c] },
  far: { tile: 'roundBough', card: 1.3, each: 2, cell: 0.85 },
});
/** Its forms: the common one; a slender one of a crowded belt. */
export const SILVER_POPLAR_FORMS = Object.freeze([
  {},
  {
    bole: { ...SILVER_POPLAR.bole, height: 9, clear: 4 },
    crown: { ...SILVER_POPLAR.crown, foot: 4.4, top: 11.4, reach: 1.7, lobes: 12, light: 1500 },
    wood: { ...SILVER_POPLAR.wood, girth: 0.14 },
  },
]);

/** A lime of a street: a close egg of fresh green on a short straight bole, its lowest boughs hanging. */
export const LIME = Object.freeze({
  bole: { height: 6.4, clear: 2.3, lean: 0.2, wander: 0.07 },
  crown: {
    foot: 2.5,
    top: 9.6,
    reach: 2.5,
    lobes: 20,
    size: [0.85, 1.35],
    flat: 1,
    profile: [0.9, 1.1, 1.02, 0.8, 0.5, 0.15],
    light: 2500,
  },
  shoots: { step: 0.22, sight: 3, reached: 0.26, inertia: 0.78, rise: 0.16, wander: 0.24, sag: 0.014, most: 3400 },
  wood: {
    ...{
      girth: 0.17,
      exponent: 2.1,
      roots: 4,
      flare: 0.5,
      colour: 0x776e60,
      bark: BARKS.ridged,
      moss: 0.12,
      stubs: 1,
      round: 10,
      least: 0.009,
    },
  },
  leaf: { ...LEAF, tile: 'round', card: 0.6, hang: 0.24, greens: [0x5f7a36, 0x6c863d, 0x526c2f, 0x7a9246, 0x64803a] },
  far: { tile: 'roundBough', card: 1.25, each: 2, cell: 0.8 },
});
/** Its forms: the common one; a young one, still tied to its stake not long ago. */
export const LIME_FORMS = Object.freeze([
  {},
  {
    bole: { ...LIME.bole, height: 4.4, clear: 1.9 },
    crown: { ...LIME.crown, foot: 2.1, top: 6.4, reach: 1.6, lobes: 12, size: [0.65, 1], light: 1400 },
    wood: { ...LIME.wood, girth: 0.09, roots: 0 },
  },
]);

/** A horse chestnut: a broad dark dome down to a man's height, its big leaves in fans, browned at their rims by late summer. */
export const CHESTNUT = Object.freeze({
  bole: { height: 5.8, clear: 2, lean: 0.25, wander: 0.08 },
  crown: { foot: 2.2, top: 9.8, reach: 3.3, lobes: 21, size: [1.1, 1.6], flat: 0.9, profile: [0.95, 1.08, 1, 0.82, 0.5], light: 2500 },
  shoots: { step: 0.25, sight: 3.2, reached: 0.3, inertia: 0.8, rise: 0.1, wander: 0.24, sag: 0.016, most: 3200 },
  wood: {
    ...{
      girth: 0.23,
      exponent: 2.1,
      roots: 5,
      flare: 0.6,
      colour: 0x6f665a,
      bark: BARKS.scaled,
      moss: 0.15,
      stubs: 1,
      round: 11,
      least: 0.01,
    },
  },
  leaf: { ...LEAF, tile: 'broad', card: 0.74, hang: 0.3, shade: 0.55, greens: [0x43602c, 0x4d6b31, 0x3b5628, 0x5a7336, 0x6d6c35] },
  far: { tile: 'broadBough', card: 1.45, each: 2, cell: 0.95 },
});

/** A wild plum of a road's edge: low, many-stemmed, as broad as it is high. */
export const PLUM = Object.freeze({
  ...FRUIT_TREE,
  bole: { height: 1.5, clear: 0.9, lean: 0.3, wander: 0.1, fork: { count: 5, length: 1.2, pitch: 0.7 } },
  crown: { ...FRUIT_TREE.crown, foot: 1.9, top: 5.2, reach: 1.9, lobes: 16, size: [0.7, 1.1], light: 1900 },
  leaf: { ...FRUIT_TREE.leaf, greens: [0x647c39, 0x708842, 0x586f32, 0x7f944c, 0x6a7f3c] },
});

/** An upright juniper: a cypress not half as high, blue-green, its flame loose and its foot on the ground. */
export const JUNIPER = Object.freeze({
  ...CYPRESS,
  bole: { ...CYPRESS.bole, height: 4.2, clear: 0.25, lean: 0.2 },
  leaf: { ...CYPRESS.leaf, greens: [0x5d7560, 0x546c58, 0x68806a, 0x4c6450, 0x627a62] },
});
