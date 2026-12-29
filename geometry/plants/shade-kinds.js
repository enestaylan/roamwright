/**
 * What `geometry/plants/plant-shade.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * ```js
 * const { pick } = createDrifts({ drifts: SHADE_DRIFTS });
 * const kind = pick(null, 12, 40, 0.3); // what grows there, or null
 * ```
 *
 * @level whole
 * @need ferns, bracken, moss and fungi under trees, each where it grows
 * @module
 */

/**
 * The kinds, by name; metres and sRGB colours. The ferns' sizes and pairs of leaflets lie within the ranges C. A. Stace's New Flora of the
 * British Isles gives for male fern and bracken, the moss's within those of the British Bryological Society's field guide for cushion
 * mosses, the fungi's within R. Phillips' Mushrooms; all set down from memory, not from a copy at hand.
 * - `form`: `fern`, `bracken`, `moss` or `fungi`; `tall`: the height its light is reckoned by; `sway`: beside a blade of grass;
 *   `seenTo`: the last detail it is made out in;
 * - `fronds`, `frond`: a frond's length, `pairs` of leaflets on it, `leaflet` the longest as a share of it, `bare` the share of the
 *   stalk below the first, `croziers` still coiled; `old`: the share dead and brown;
 * - bracken's `blade`: its frond's length as a share of its height; `leaflets` along a branch.
 */
export const SHADE_PLANTS = Object.freeze({
  shieldFern: Object.freeze({
    form: 'fern',
    tall: 0.8,
    sway: 0.3,
    seenTo: 2,
    fronds: 11,
    frond: Object.freeze([0.55, 0.98]),
    pairs: 24,
    leaflet: 0.17,
    bare: 0.16,
    croziers: 3,
    old: 0.2,
    greens: Object.freeze([0x5d7d38, 0x6b8b41, 0x527033]),
    stalk: 0x7a6038,
    dead: 0x7a6248,
  }),
  bracken: Object.freeze({
    form: 'bracken',
    tall: 1.2,
    sway: 0.3,
    seenTo: 2,
    fronds: 5,
    spread: 0.5,
    high: Object.freeze([0.7, 1.35]),
    blade: 0.62,
    pairs: 10,
    leaflets: 8,
    old: 0.16,
    greens: Object.freeze([0x6f8c3f, 0x7d9447, 0x648038]),
    stalk: 0x8a7a44,
    dead: 0x84684a,
  }),
  /** Cushions of moss: `size` a cushion's radius, `tips` the leafy points on the largest, `fruiting` the share with capsules. */
  moss: Object.freeze({
    form: 'moss',
    tall: 0.06,
    sway: 0,
    seenTo: 1,
    cushions: 18,
    spread: 0.27,
    size: Object.freeze([0.035, 0.12]),
    tips: 170,
    fruiting: 0.3,
    greens: Object.freeze([0x525f2f, 0x43532a, 0x5e6732]),
    thread: 0x8a4a2c,
  }),
  /** Brown caps of the leaf mould: `cap` its radius, young and old. */
  brownCap: Object.freeze({
    form: 'fungi',
    tall: 0.12,
    sway: 0,
    seenTo: 1,
    count: 8,
    spread: 0.16,
    cap: Object.freeze([0.012, 0.045]),
    high: Object.freeze([0.03, 0.1]),
    caps: Object.freeze([0x7a573a, 0x8b6a48, 0x674631]),
    stem: 0xb8a684,
    gills: 0xb59a78,
  }),
  /** Pale caps of open turf, broader and lower. */
  paleCap: Object.freeze({
    form: 'fungi',
    tall: 0.1,
    sway: 0,
    seenTo: 1,
    count: 6,
    spread: 0.3,
    cap: Object.freeze([0.016, 0.05]),
    high: Object.freeze([0.03, 0.075]),
    caps: Object.freeze([0xbfb196, 0xb3a180, 0xcabda4]),
    stem: 0xbfb39c,
    gills: 0x9a7466,
  }),
});

/**
 * Where each grows under trees, for `createDrifts` (`geometry/plants/plant-herb.js`): a noise `seed`, the noise above which it grows, and the
 * most of the places (`createSetOut`) it takes there. Ferns stand in beds, moss creeps between them, fungi are few.
 */
export const SHADE_DRIFTS = Object.freeze({
  shieldFern: Object.freeze({ seed: 511, from: 0.42, share: 0.5 }),
  bracken: Object.freeze({ seed: 512, from: 0.5, share: 0.62 }),
  moss: Object.freeze({ seed: 513, from: 0.34, share: 0.5 }),
  brownCap: Object.freeze({ seed: 514, from: 0.46, share: 0.1 }),
  paleCap: Object.freeze({ seed: 515, from: 0.46, share: 0.08 }),
});
