/**
 * What `geometry/plants/plant-wall-cover.js` grows over a wall, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * ```js
 * const { leaf } = WALL_COVERS.ivyThick; // [length, half its breadth], metres
 * ```
 *
 * @level whole
 * @need ivy or Virginia creeper thick over a wall, thin at its rim, or bare stems on one
 * @module
 */

const IVY = Object.freeze({
    leaf: Object.freeze([0.115, 0.06]),
    notch: 0.4,
    greens: Object.freeze([0x4a4f30, 0x40452b, 0x555b36, 0x5f673b, 0x4d5131]), // of this year, last year and older
    young: Object.freeze([0x7a8248, 0x878f52]),
    wood: Object.freeze([0x6f6252, 0x8a7c69]),
  }),
  CREEPER = Object.freeze({
    leaf: Object.freeze([0.135, 0.07]),
    notch: 0.24,
    greens: Object.freeze([0x636d35, 0x6d783c, 0x596230, 0x788444, 0x667036]),
    young: Object.freeze([0x8e9a4c, 0x99a454, 0x9ea45e]),
    wood: Object.freeze([0x76685a, 0x91806c]),
  });

/**
 * The kinds, by name; metres and sRGB colours. The leaves of ivy and of Virginia creeper as in C. A. Stace's New Flora of the British Isles, set down from memory; how thick
 * they stand is an estimate from photographs of old walls.
 * - `side`: of the patch, which is about square; `out`: [how near the wall its innermost leaves hang, how far its outermost];
 * - `inside`: how far out its dark inside lies, 0 for one through whose leaves the wall shows; `sprays`: patches of leaves, of a radius within `size`;
 * - `loose`: leaves drawn one by one over them close by; `shoots`: long young ones that stand off it; `stems`: up the wall, `girth` half their breadth;
 * - `leaf`: [length, half its breadth]; `notch`: how deep it is cut into its points; `greens`, `young`: at the ends of its shoots; `wood`: old and young.
 */
export const WALL_COVERS = Object.freeze({
  ivyThick: Object.freeze({
    ...IVY,
    ...{ side: 1.5, inside: 0.07, sprays: 30, loose: 100, shoots: 7, stems: 2, girth: 0.012 },
    out: Object.freeze([0.08, 0.3]),
    size: Object.freeze([0.2, 0.36]),
  }),
  ivyThin: Object.freeze({
    ...IVY,
    ...{ side: 1.5, inside: 0, sprays: 17, loose: 80, shoots: 4, stems: 5, girth: 0.009 },
    out: Object.freeze([0.025, 0.12]),
    size: Object.freeze([0.14, 0.26]),
  }),
  creeperThick: Object.freeze({
    ...CREEPER,
    ...{ side: 1.6, inside: 0.07, sprays: 28, loose: 90, shoots: 10, stems: 2, girth: 0.012 },
    out: Object.freeze([0.08, 0.36]),
    size: Object.freeze([0.24, 0.4]),
  }),
  creeperThin: Object.freeze({
    ...CREEPER,
    ...{ side: 1.6, inside: 0, sprays: 15, loose: 70, shoots: 7, stems: 5, girth: 0.008 },
    out: Object.freeze([0.025, 0.14]),
    size: Object.freeze([0.16, 0.28]),
  }),
  /** Where either has died back or not leafed yet: grey stems and their branches, with a leaf here and there. */
  bareStems: Object.freeze({
    ...IVY,
    ...{ side: 1.6, inside: 0, sprays: 0, loose: 12, shoots: 0, stems: 11, girth: 0.013 },
    out: Object.freeze([0.02, 0.05]),
    size: Object.freeze([0.14, 0.2]),
  }),
});
