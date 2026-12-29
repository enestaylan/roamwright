/**
 * The kit's tree species as numbers: how each kind's bole, crown, shoots, wood and leaves grow (tree-grow.js). A caller may pass its
 * own. Metres throughout. Where a number was measured its source stands beside it; the others are estimates from photographs of
 * standing trees. Worker-safe.
 *
 * @level whole
 * @module
 */

import { BARKS } from './bark-atlas.js';

/**
 * An open-grown oak: a short stout bole parting into great winding limbs, and a broad dome of many lobes.
 * The pipe rule's exponent lies near 2 (Eloy, "Leonardo's rule, self-similarity and wind-induced stresses in trees", 2011).
 */
export const OAK = Object.freeze({
  bole: { height: 2.5, clear: 1.9, lean: 0.35, wander: 0.09 },
  crown: { foot: 2.7, top: 6.9, reach: 2.75, lobes: 19, size: [1.0, 1.5], flat: 0.78, profile: [0.95, 1.08, 1.0, 0.72, 0.12], light: 2900 },
  shoots: { step: 0.21, sight: 3, reached: 0.25, inertia: 0.75, rise: 0.06, wander: 0.32, sag: 0.014, most: 4200 },
  wood: { girth: 0.36, exponent: 2.05, roots: 6, flare: 0.8, colour: 0x8a7a66, bark: BARKS.furrowed, moss: 0.55, stubs: 2 },
  leaf: {
    tile: 'oak',
    card: 0.6,
    each: 3,
    along: 2,
    spread: 0.8,
    level: 0.12,
    hang: 0.08,
    thick: 0.1,
    shade: 0.5,
    greens: [0x3f5a2a, 0x3a5426, 0x48622f, 0x365024, 0x425c2e],
  },
  far: { tile: 'oakBough', card: 1.35, each: 2, cell: 0.85 },
});
/** An oak's forms: open-grown and broad; taller and looser, its bole bare further up; low and round. */
export const OAK_FORMS = Object.freeze([
  {},
  {
    bole: { ...OAK.bole, height: 3.5, clear: 2.9 },
    crown: { ...OAK.crown, foot: 3.6, top: 7.8, reach: 2.4, lobes: 18, profile: [0.8, 1.05, 0.95, 0.7, 0.15] },
  },
  {
    bole: { ...OAK.bole, height: 2.2, clear: 1.7, lean: 0.55 },
    crown: { ...OAK.crown, foot: 2.2, top: 5.9, reach: 2.95, lobes: 19, profile: [1.05, 1.1, 0.95, 0.65, 0.12] },
  },
]);

/**
 * A spruce of a northern wood: one leader, whorls of drooping boughs whose side shoots hang, a spire with layers of shade
 * between them. Limb angles after measurements of young Norway spruce: 40 to 70 degrees off the stem, lower ones falling.
 */
export const SPRUCE = Object.freeze({
  bole: { height: 10.3, clear: 0.9, lean: 0.12, wander: 0.05 },
  whorls: {
    foot: 1.0,
    apart: 0.46,
    limbs: [6, 4],
    reach: 2.75,
    profile: [0.92, 1, 0.86, 0.68, 0.48, 0.28, 0.05],
    pitch: [-0.08, 0.75],
    droop: 0.5,
    lift: 0.3,
    sides: 0.5,
    shoot: 0.42,
    hang: 0.5,
    gaps: 0.06,
  },
  shoots: { step: 0.25 },
  wood: {
    girth: 0.2,
    exponent: 2.2,
    roots: 5,
    flare: 0.5,
    colour: 0x6b5546,
    bark: BARKS.scaled,
    moss: 0.5,
    stubs: 4,
    round: 10,
    least: 0.013,
    farLeast: 0.05,
  },
  leaf: {
    tile: 'needleBough',
    card: 0.74,
    each: 2,
    along: 2,
    spread: 0.55,
    level: 0.25,
    hang: 0.35,
    thick: 0.09,
    young: 3.2,
    shade: 0.42,
    greens: [0x3a5237, 0x3f573a, 0x364d35, 0x445c3d, 0x394f38],
  },
  far: { tile: 'needleBough', card: 1.95, each: 1, cell: [0.78, 0.5], level: 0.1, hang: 0.4 },
});
/** A spruce's forms: the middle one, a slender spire, a low broad fir. */
export const SPRUCE_FORMS = Object.freeze([
  {},
  {
    bole: { ...SPRUCE.bole, height: 11.4 },
    whorls: { ...SPRUCE.whorls, reach: 2.2, droop: 0.62, hang: 0.62, profile: [0.9, 1, 0.9, 0.74, 0.56, 0.38, 0.12] },
  },
  {
    bole: { ...SPRUCE.bole, height: 8.9 },
    whorls: { ...SPRUCE.whorls, reach: 3.05, droop: 0.32, hang: 0.3, profile: [0.95, 1, 0.88, 0.7, 0.5, 0.3, 0.1] },
    leaf: { ...SPRUCE.leaf, greens: [0x3d583a, 0x43603f, 0x3a5337, 0x476643, 0x3e593b] },
  },
]);

/**
 * An old cedar of dry uplands: a stout bole that forks high, great limbs reaching out nearly level, and on them flat dense
 * shelves of needles with sky between one and the next.
 */
export const CEDAR = Object.freeze({
  bole: { height: 8.6, clear: 2.7, lean: 0.7, wander: 0.22 },
  crown: { foot: 3.5, top: 11.2, reach: 4.9, lobes: 20, size: [1.7, 2.6], flat: 0.24, profile: [0.95, 1.06, 0.92, 0.72, 0.3], light: 3100 },
  shoots: { step: 0.3, sight: 4.2, reached: 0.36, inertia: 0.8, rise: 0.0, wander: 0.24, sag: 0.012, most: 3800 },
  wood: { girth: 0.56, exponent: 2.05, roots: 7, flare: 0.7, colour: 0x7d6c5c, bark: BARKS.ridged, moss: 0.25, stubs: 5, least: 0.012 },
  leaf: {
    tile: 'cedar',
    card: 0.85,
    each: 2,
    along: 2,
    spread: 0.8,
    level: 0.6,
    hang: 0.02,
    thick: 0.08,
    shade: 0.45,
    greens: [0x435e49, 0x4a674d, 0x3e5844, 0x507055, 0x456149],
  },
  far: { tile: 'cedarBough', card: 1.9, each: 2, cell: 1.35, level: 0.7 },
});
/** A cedar's forms: broad and many-shelved; forking lower with a flat head; taller and looser. */
export const CEDAR_FORMS = Object.freeze([
  {},
  {
    bole: { ...CEDAR.bole, height: 6.2, clear: 2.4, lean: 1.1 },
    crown: { ...CEDAR.crown, reach: 5.3, profile: [0.8, 1.05, 1.02, 0.95, 0.5] },
  },
  { crown: { ...CEDAR.crown, foot: 4.4, top: 11.8, reach: 4.6, lobes: 16, profile: [1.05, 0.9, 1.0, 0.7, 0.25] } },
]);

/** An acacia of parks and warm plains: a short bole, limbs climbing at a slant like an umbrella's ribs, one thin flat crown. */
export const ACACIA = Object.freeze({
  bole: { height: 2.1, clear: 1.7, lean: 0.4, wander: 0.08, fork: { count: 4, length: 3.2, pitch: 0.95 } },
  crown: { foot: 6.3, top: 7.7, reach: 4.3, lobes: 17, size: [1.3, 2.0], flat: 0.3, profile: [1.08, 0.95, 0.55, 0.12], light: 2700 },
  shoots: { step: 0.27, sight: 8, reached: 0.32, inertia: 0.85, rise: 0.02, wander: 0.3, sag: 0.008, most: 3600 },
  wood: { girth: 0.34, exponent: 2.1, roots: 5, flare: 0.6, colour: 0x83705a, bark: BARKS.furrowed, moss: 0.05, stubs: 1, least: 0.01 },
  leaf: {
    tile: 'feather',
    card: 0.62,
    each: 3,
    along: 2,
    spread: 0.85,
    level: 0.55,
    hang: 0,
    thick: 0.1,
    shade: 0.55,
    greens: [0x596a38, 0x51612f, 0x63743f, 0x4c5b30, 0x5d6b3b],
  },
  far: { tile: 'featherBough', card: 1.5, each: 2, cell: 0.95 },
});
/** An acacia's forms: the umbrella; wider and lower with fewer limbs; two tiers, the upper set in. */
export const ACACIA_FORMS = Object.freeze([
  {},
  {
    bole: { ...ACACIA.bole, fork: { count: 3, length: 3.4, pitch: 0.85 } },
    crown: { ...ACACIA.crown, foot: 6.5, top: 7.6, reach: 4.9, lobes: 16 },
  },
  { crown: { ...ACACIA.crown, foot: 5.4, top: 7.7, reach: 4.0, lobes: 18, profile: [1.1, 0.7, 0.85, 0.3] } },
]);

/** A thorn tree of open ground: a short crooked bole parting low, wiry limbs, a wide uneven crown of tiny leaves. */
export const THORN = Object.freeze({
  bole: { height: 1.0, clear: 0.7, lean: 0.35, wander: 0.14, fork: { count: 3, length: 0.8, pitch: 0.9 } },
  crown: { foot: 2.3, top: 4.1, reach: 1.7, lobes: 14, size: [0.6, 1.0], flat: 0.55, profile: [0.9, 1.1, 0.8, 0.25], light: 1700 },
  shoots: { step: 0.17, sight: 3, reached: 0.22, inertia: 0.6, rise: 0.02, wander: 0.45, sag: 0.02, most: 2600 },
  wood: {
    girth: 0.2,
    exponent: 2.15,
    roots: 4,
    flare: 0.5,
    colour: 0x7f6b54,
    bark: BARKS.fibrous,
    moss: 0.1,
    stubs: 2,
    round: 12,
    least: 0.007,
  },
  leaf: {
    tile: 'feather',
    card: 0.4,
    each: 3,
    along: 2,
    spread: 0.9,
    level: 0.15,
    hang: 0.05,
    thick: 0.11,
    shade: 0.55,
    greens: [0x5f693d, 0x687244, 0x565f38, 0x6d764a, 0x5a6640],
  },
  far: { tile: 'featherBough', card: 0.95, each: 2, cell: 0.62 },
});
/** A thorn tree's forms: the middle one; wider and lower; close and upright. */
export const THORN_FORMS = Object.freeze([
  {},
  { crown: { ...THORN.crown, reach: 2.0, top: 3.9, lobes: 13 } },
  { crown: { ...THORN.crown, reach: 1.4, foot: 2.4, top: 4.3, lobes: 15 } },
]);

/** A tree a fire killed: its bole snapped, its great limbs left, its twigs burnt away, all charred. */
export const BURNT = Object.freeze({
  bole: { height: 4.7, clear: 1.7, lean: 0.4, wander: 0.14, snapped: true },
  crown: { foot: 2.9, top: 5.9, reach: 1.35, lobes: 9, size: [0.5, 0.9], flat: 1, profile: [1, 1.1, 0.8, 0.5], light: 230 },
  shoots: { step: 0.24, sight: 3, reached: 0.4, inertia: 0.7, rise: 0.08, wander: 0.5, sag: 0.01, most: 500 },
  wood: {
    girth: 0.3,
    exponent: 2.0,
    roots: 5,
    flare: 0.8,
    colour: 0x2b2623,
    bark: BARKS.charred,
    moss: 0,
    stubs: 5,
    round: 12,
    farLeast: 0.03,
  },
});
/** A burnt tree's forms: bent and broken half way; leaning hard and broken low; nearly straight. */
export const BURNT_FORMS = Object.freeze([
  {},
  { bole: { ...BURNT.bole, height: 3.9, lean: 0.8 }, crown: { ...BURNT.crown, foot: 2.5, top: 5.1, lobes: 6 } },
  { bole: { ...BURNT.bole, height: 5.4, lean: 0.2 }, crown: { ...BURNT.crown, top: 6.8, lobes: 9 } },
]);

/** A great redwood of a mountain valley: a fluted bole a man-height through, bare for a third of its height, then short level boughs. */
export const REDWOOD = Object.freeze({
  bole: { height: 45, clear: 14, lean: 0.8, wander: 0.15 },
  whorls: {
    foot: 14.5,
    apart: 1.6,
    limbs: [6, 4],
    reach: 7.6,
    profile: [0.8, 1, 0.98, 0.86, 0.68, 0.46, 0.12],
    pitch: [-0.2, 0.55],
    droop: 0.35,
    lift: 0.4,
    sides: 1.5,
    shoot: 0.45,
    hang: 0.3,
    gaps: 0.1,
  },
  shoots: { step: 0.95 },
  wood: {
    girth: 1.65,
    exponent: 1.65,
    roots: 8,
    flare: 0.62,
    colour: 0x8a6350,
    bark: BARKS.fibrous,
    moss: 0.45,
    stubs: 6,
    round: 30,
    least: 0.045,
    farLeast: 0.2,
  },
  leaf: {
    tile: 'needleBough',
    card: 2.3,
    each: 2,
    along: 2,
    spread: 0.6,
    level: 0.25,
    hang: 0.35,
    thick: 0.03,
    young: 9,
    shade: 0.45,
    greens: [0x3c5538, 0x42603d, 0x385034, 0x48663f, 0x3e5939],
  },
  far: { tile: 'needleBough', card: 4.4, each: 2, cell: [2.5, 1.7] },
});

/** A silver birch: slim white stems, fine limbs climbing steeply, and thin twigs that hang from them like hair. */
export const BIRCH = Object.freeze({
  bole: { height: 8.6, clear: 2.6, lean: 0.9, wander: 0.16 },
  crown: { foot: 4.2, top: 10.6, reach: 1.35, lobes: 13, size: [0.6, 1.0], flat: 1.1, profile: [0.85, 1.05, 0.95, 0.7, 0.2], light: 1300 },
  shoots: { step: 0.26, sight: 3, reached: 0.32, inertia: 0.8, rise: 0.2, wander: 0.24, sag: 0.05, most: 1900 },
  wood: {
    girth: 0.13,
    exponent: 2.2,
    roots: 5,
    flare: 0.55,
    colour: 0xd9d6cc,
    bark: BARKS.papery,
    moss: 0.12,
    stubs: 1,
    round: 10,
    least: 0.008,
    dark: 0x4a3f38,
  },
  leaf: {
    tile: 'narrow',
    card: 0.46,
    each: 3,
    along: 3,
    spread: 0.5,
    level: 0,
    hang: 0.75,
    thick: 0.09,
    shade: 0.6,
    greens: [0x6a7f45, 0x72864b, 0x627640, 0x788c50, 0x687c43],
  },
  far: { tile: 'narrowBough', card: 0.86, each: 1, cell: 0.46 },
});

/** An old olive: a short bole, hollowed and twisted, parting low; a loose round crown of small grey leaves. */
export const OLIVE = Object.freeze({
  bole: { height: 1.3, clear: 1.0, lean: 0.35, wander: 0.16, fork: { count: 3, length: 0.9, pitch: 0.95 } },
  crown: { foot: 2.3, top: 4.3, reach: 1.45, lobes: 14, size: [0.65, 1.0], flat: 0.85, profile: [1, 1.12, 0.9, 0.25], light: 1700 },
  shoots: { step: 0.18, sight: 3, reached: 0.23, inertia: 0.7, rise: 0.08, wander: 0.42, sag: 0.03, most: 2600 },
  wood: {
    girth: 0.3,
    exponent: 2.25,
    roots: 7,
    flare: 0.75,
    colour: 0x8f8472,
    bark: BARKS.fibrous,
    moss: 0.2,
    stubs: 2,
    round: 16,
    least: 0.007,
  },
  leaf: {
    tile: 'narrow',
    card: 0.46,
    each: 3,
    along: 2,
    spread: 0.75,
    level: 0,
    hang: 0.12,
    thick: 0.09,
    shade: 0.55,
    greens: [0x73806a, 0x7c8872, 0x6a7860, 0x858f7a, 0x707d64],
  },
  far: { tile: 'narrowBough', card: 1.05, each: 2, cell: 0.66 },
});

/** A fruit tree of an orchard, pruned to a goblet: a short clean bole, four or five limbs, a round crown a picker can reach. */
export const FRUIT_TREE = Object.freeze({
  bole: { height: 1.35, clear: 1.1, lean: 0.12, wander: 0.05, fork: { count: 5, length: 0.95, pitch: 0.85 } },
  crown: { foot: 2.6, top: 4.6, reach: 1.55, lobes: 14, size: [0.7, 1.05], flat: 0.85, profile: [1, 1.1, 0.85, 0.2], light: 1800 },
  shoots: { step: 0.19, sight: 3, reached: 0.24, inertia: 0.75, rise: 0.12, wander: 0.3, sag: 0.02, most: 2600 },
  wood: {
    girth: 0.17,
    exponent: 2.2,
    roots: 5,
    flare: 0.5,
    colour: 0x7a6b5c,
    bark: BARKS.scaled,
    moss: 0.4,
    stubs: 1,
    round: 14,
    least: 0.007,
  },
  leaf: {
    tile: 'broad',
    card: 0.5,
    each: 3,
    along: 2,
    spread: 0.8,
    level: 0.1,
    hang: 0.1,
    thick: 0.1,
    shade: 0.52,
    greens: [0x4f6b33, 0x57743a, 0x48632f, 0x5f7c40, 0x537036],
  },
  far: { tile: 'broadBough', card: 1.1, each: 2, cell: 0.7 },
});

/** A cypress: a dark flame, its boughs pressed up against the stem from the ground to the tip. */
export const CYPRESS = Object.freeze({
  bole: { height: 11.5, clear: 0.6, lean: 0.12, wander: 0.04 },
  whorls: {
    foot: 0.55,
    apart: 0.42,
    limbs: [5, 4],
    reach: 1.75,
    profile: [0.8, 1, 0.98, 0.9, 0.76, 0.55, 0.2],
    pitch: [1.12, 1.3],
    droop: -0.18,
    lift: 0,
    sides: 0.42,
    shoot: 0.32,
    hang: -0.85,
  },
  shoots: { step: 0.24 },
  wood: {
    girth: 0.19,
    exponent: 1.95,
    roots: 5,
    flare: 0.5,
    colour: 0x7d6c5d,
    bark: BARKS.fibrous,
    moss: 0.1,
    stubs: 0,
    round: 12,
    least: 0.02,
    farLeast: 0.06,
  },
  leaf: {
    tile: 'cedar',
    card: 0.52,
    each: 1,
    along: 2,
    spread: 0.15,
    level: 0,
    hang: -0.8,
    thick: 0.08,
    young: 2.4,
    shade: 0.42,
    greens: [0x33482f, 0x385034, 0x2e422b, 0x3d5638, 0x314630],
  },
  far: { tile: 'cedarBough', card: 1.7, each: 2, cell: [0.9, 0.8], spread: 0.5 },
});

/** A willow by water: a stout leaning bole, limbs that arch, and long thin shoots hanging from them almost to the ground. */
export const WILLOW = Object.freeze({
  bole: { height: 2.4, clear: 1.7, lean: 0.8, wander: 0.14, fork: { count: 4, length: 1.8, pitch: 0.95 } },
  crown: { foot: 4.6, top: 7.4, reach: 2.7, lobes: 15, size: [1.0, 1.5], flat: 0.7, profile: [1.05, 1.05, 0.8, 0.2], light: 1500 },
  shoots: { step: 0.26, sight: 4, reached: 0.32, inertia: 0.8, rise: 0.02, wander: 0.3, sag: 0.035, most: 2200 },
  wood: { girth: 0.42, exponent: 2.15, roots: 7, flare: 0.7, colour: 0x857663, bark: BARKS.furrowed, moss: 0.5, stubs: 2, least: 0.008 },
  leaf: {
    tile: 'narrow',
    card: 0.62,
    each: 1,
    along: 2,
    spread: 0.3,
    level: 0,
    hang: 1.6,
    thick: 0.08,
    shade: 0.58,
    greens: [0x5a7446, 0x627d4e, 0x536c40, 0x6a8456, 0x587244],
    streamer: { chance: 0.55, length: [1.4, 3.6], ground: 0.6 },
  },
  far: { tile: 'narrowBough', card: 1.45, each: 2, cell: [0.95, 1.05] },
});

/** A pine of poor soils: a bare reddish bole, a few crooked limbs, and round clouds of long needles held high. */
export const PINE = Object.freeze({
  bole: { height: 8.4, clear: 5.0, lean: 0.8, wander: 0.24 },
  crown: {
    foot: 6.4,
    top: 10.6,
    reach: 2.2,
    lobes: 12,
    size: [0.85, 1.35],
    flat: 0.52,
    profile: [0.9, 1.1, 0.95, 0.65, 0.15],
    light: 1700,
  },
  shoots: { step: 0.25, sight: 3.4, reached: 0.32, inertia: 0.7, rise: 0.05, wander: 0.4, sag: 0.012, most: 2400 },
  wood: {
    girth: 0.24,
    exponent: 2.05,
    roots: 5,
    flare: 0.5,
    colour: 0x9a7358,
    bark: BARKS.scaled,
    moss: 0.1,
    stubs: 6,
    round: 14,
    least: 0.009,
  },
  leaf: {
    tile: 'cedar',
    card: 0.62,
    each: 3,
    along: 2,
    spread: 0.8,
    level: 0.1,
    hang: -0.1,
    thick: 0.09,
    shade: 0.48,
    greens: [0x4a6240, 0x516a46, 0x445a3a, 0x58714c, 0x4d6542],
  },
  far: { tile: 'cedarBough', card: 1.3, each: 2, cell: 0.85 },
});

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

/** A black pine: dark and dense, clad from low down when it is young, its long needles in tufts at the ends of upturned boughs. */
export const BLACK_PINE = Object.freeze({
  bole: { height: 8.6, clear: 1.7, lean: 0.35, wander: 0.12 },
  crown: { foot: 2.0, top: 9.8, reach: 2.6, lobes: 21, size: [0.8, 1.3], flat: 0.6, profile: [1.02, 1.0, 0.82, 0.58, 0.2], light: 2300 },
  shoots: { step: 0.25, sight: 3.2, reached: 0.3, inertia: 0.72, rise: 0.1, wander: 0.34, sag: 0.008, most: 2900 },
  wood: { ...PINE.wood, roots: 0, girth: 0.21, colour: 0x7c6f63, moss: 0.05 },
  leaf: {
    ...{ tile: 'cedar', card: 0.48, each: 4, along: 2, spread: 0.75, level: 0.05, hang: -0.25, thick: 0.1, shade: 0.55 },
    greens: [0x56714a, 0x526d47, 0x5c774f, 0x4e6943, 0x5a754d],
  },
  far: { tile: 'cedarBough', card: 1.25, each: 2, cell: 0.8 },
});
/** A black pine's forms: the common one; an old one with a flat head on a bare bole; a young cone. */
export const BLACK_PINE_FORMS = Object.freeze([
  {},
  {
    bole: { ...BLACK_PINE.bole, height: 9.4, clear: 4.6, lean: 0.8 },
    crown: { ...BLACK_PINE.crown, foot: 5.2, top: 11.6, reach: 3.3, lobes: 17, flat: 0.45, profile: [0.7, 0.95, 1.05, 0.95, 0.45] },
    wood: { ...BLACK_PINE.wood, girth: 0.28 },
  },
  {
    bole: { ...BLACK_PINE.bole, height: 5.4, clear: 0.9 },
    crown: {
      ...BLACK_PINE.crown,
      foot: 1.0,
      top: 6.3,
      reach: 1.9,
      lobes: 15,
      size: [0.65, 1.0],
      profile: [1.05, 0.95, 0.72, 0.45, 0.1],
      light: 1500,
    },
    wood: { ...BLACK_PINE.wood, girth: 0.11 },
  },
]);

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
  leaf: { ...SPRUCE.leaf, shade: 0.55, greens: [0x6d847f, 0x647c77, 0x778d89, 0x5c746e, 0x738a82] },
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
});
