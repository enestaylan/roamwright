/**
 * The recipes of what a wood is strewn with: stumps, dead and fallen trees, driftwood, roots, mushrooms, tufts of
 * grass, dry palm fronds and the nests of ants, each a row of parts.
 *
 * ```js
 * standGrown(kit, 'snag', { x: 4, z: 2, high: 5 }); // what grows, and no beds or shelves fetched with it
 * ```
 *
 * A kind of your own begins from one of them: `defineKind('thing', 'gallowsTree', { ...GROWTH.deadTree, title: 'Gallows tree', usual: { high: 9 } })`.
 *
 * @level whole
 * @need a kind of tree, stump or mushroom of my own, or one of the engine's on open ground
 * @module
 */
import { bole, bough, cap, root, rootPlate, stalk } from './growth-parts.js';
import { silkNest } from './silk-nest-part.js';
import { antNest, sward } from './ground-parts.js';
import { leafClump, palmFrond } from './leaf-parts.js';
import { deadFronds } from './shore-parts.js';
import { spread } from './spread.js';
import { standFrom } from './stand-from.js';

// What grows from a trunk's joints takes its size there, whatever the whole is told of the trunk's.
const GROWN = { thick: null, long: null },
  ROOTS = { part: root, on: 'trunk.roots', ...GROWN },
  LIMBS = { part: bough, on: 'trunk.boughs', ...GROWN };

/**
 * What is left of trees, and what grows beside them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean, barsBy?: string }>}
 */
export const GROWTH = {
  stump: { title: 'Stump', usual: { roots: 5 }, recipe: { trunk: { part: bole }, footing: ROOTS } },
  snappedStump: {
    title: 'Snapped stump',
    usual: { high: 1.1, narrows: 0.85, roots: 5, top: 'snapped' },
    recipe: { trunk: { part: bole }, footing: ROOTS },
  },
  // A young tree in a paved court, its roots beneath the paving and its fine winter crown well above the tables.
  courtTree: {
    title: 'Young tree in a court',
    barsBy: 'trunk.body',
    usual: { high: 6.5, boughs: 22, bark: 0x716454 },
    recipe: {
      trunk: { part: bole, thick: 0.1, clear: 0.32, bends: 0.08, lean: 0.015, reach: 0.62, sunk: 0, top: 'whole' },
      limbs: { ...LIMBS, forks: 5, rise: 0.75 },
    },
  },
  deadTree: {
    title: 'Dead tree',
    usual: { high: 7, thick: 0.42, boughs: 7, roots: 5, top: 'whole' },
    recipe: { trunk: { part: bole, bends: 0.35 }, footing: ROOTS, limbs: LIMBS },
  },
  // one that a brood of caterpillars has stripped and hung with silk
  nestedTree: {
    title: 'Dead tree hung with silk nests',
    usual: { high: 5, thick: 0.4, boughs: 6, roots: 5, top: 'whole' },
    recipe: { trunk: { part: bole, bends: 0.35 }, footing: ROOTS, limbs: LIMBS, nests: { part: silkNest, on: 'trunk.boughs' } },
  },
  leafTree: {
    title: 'Tree in leaf',
    barsBy: 'trunk.body', // the way beneath the crown is open
    usual: { high: 7, thick: 0.4, boughs: 9, clear: 0.4, roots: 5, top: 'whole' },
    recipe: {
      trunk: { part: bole, bends: 0.25 },
      footing: ROOTS,
      limbs: LIMBS,
      leaves: { part: leafClump, on: 'limbs.tip', wide: 2, high: null },
      crown: { part: leafClump, on: 'trunk.top', wide: 1.8, high: null },
    },
  },
  snag: {
    title: 'Snag',
    usual: { high: 4.5, thick: 0.45, boughs: 4, reach: 0.6, forks: 1, top: 'snapped' },
    recipe: { trunk: { part: bole, bends: 0.2 }, footing: ROOTS, limbs: { ...LIMBS, tip: 0.35 } },
  },
  fallenTree: {
    title: 'Fallen tree',
    usual: { high: 8, thick: 0.5, narrows: 0.4, boughs: 7, top: 'snapped' },
    recipe: {
      trunk: { part: bole, lies: true, bends: 0.2, flare: 0.3, roots: 0 },
      plate: { part: rootPlate, on: 'trunk.foot', wide: null, thick: 0.34 },
      footing: { ...ROOTS, on: 'plate.roots', torn: true },
      limbs: { ...LIMBS, tip: 0.3 },
    },
  },
  deadPalm: {
    title: 'Dead palm',
    usual: { high: 6.5, thick: 0.46 },
    recipe: {
      trunk: { part: bole, narrows: 0.62, flare: 0.35, bends: 0.25, lean: 0.12, scars: 14, bark: 0x857b69 },
      crown: { part: deadFronds, on: 'trunk.top', count: 15, long: 2.3, wide: 0.6, out: 1, droops: 0.5, frond: 0x8a7d62 },
    },
  },
  fallenPalm: {
    title: 'Fallen palm',
    usual: { high: 8, thick: 0.42 },
    recipe: {
      trunk: { part: bole, lies: true, narrows: 0.72, flare: 0.35, bends: 0.1, scars: 14, bark: 0x6a5a44 },
      crown: { part: deadFronds, on: 'trunk.top', droops: 0.03 },
    },
  },
  // hazel or willow cut to the ground time and again: the old stool, and the poles that have shot up from it since
  coppiceStool: {
    title: 'Coppice stool',
    usual: { high: 0.8, thick: 0.9, boughs: 6, clear: 0.9, long: 3.4, bark: 0x826e52, leaf: 0x757e49 },
    recipe: {
      trunk: { part: bole, narrows: 0.8, flare: 0.3, reach: 4 },
      poles: { part: bough, on: 'trunk.boughs', thick: 0.12, forks: 2, bends: 0.25, rise: 1.1 },
      leaves: { part: leafClump, on: 'poles.tips', wide: 1.5, high: null, long: 0.22 },
    },
  },
  // knee high on a pass or a moor, its bare stems pressed down by the wind
  scrub: {
    title: 'Scrub',
    usual: { high: 0.1, thick: 0.16, boughs: 5, clear: 0.2, long: 0.6, bark: 0x554339, leaf: 0x354539, roots: 0 },
    recipe: {
      trunk: { part: bole, narrows: 0.8, flare: 0.2, reach: 4 },
      stems: { part: bough, on: 'trunk.boughs', thick: 0.06, forks: 1, bends: 0.9, rise: 0.5 },
      leaves: { part: leafClump, on: 'stems.tips', wide: 0.3, high: null, long: 0.07, full: 0.65 },
    },
    bars: false,
  },
  driftwood: {
    title: 'Driftwood',
    usual: { high: 2.2, thick: 0.2, narrows: 0.45, boughs: 3, reach: 0.7, forks: 1, top: 'snapped', bark: 0x9c9384, cut: 0xb0a690 },
    recipe: { trunk: { part: bole, lies: true, bends: 0.5, flare: 0.25, roots: 0 }, limbs: { ...LIMBS, tip: 0.4 } },
  },
  root: { title: 'Root', usual: { long: 2.4, thick: 0.18 }, recipe: { root: { part: root, forks: 2 } }, bars: false },
  grassTufts: { title: 'Tufts of grass', usual: { flowers: 0.2 }, recipe: { grass: { part: sward } }, bars: false },
  palmFrond: { title: 'Dry palm frond', recipe: { frond: { part: palmFrond } }, bars: false },
  antNest: { title: "Ants' nest", recipe: { nest: { part: antNest } }, bars: false },
  mushroom: { title: 'Mushroom', recipe: { stalk: { part: stalk }, cap: { part: cap, on: 'stalk.top', high: 0.03 } }, bars: false },
};

const sized = size => ({ ...GROWTH.mushroom, usual: { size } });
GROWTH.mushrooms = {
  title: 'Mushrooms',
  usual: { wide: 0.4, deep: 0.35 },
  recipe: { patch: { part: spread, lay: 'strewn', count: 9, mixed: true, turned: 6, things: [1, 0.7, 1.3, 0.5].map(sized) } },
  bars: false,
};

/**
 * Stands what grew, or what is left of it, on the ground, as `standOnGround` (on-ground.js) does any thing, without bringing the others with it.
 *
 * @param {Object<string, import('../builder/builder.js').GB>} kit A house kit's builders, by stuff.
 * @param {string} name One of `GROWTH`.
 * @param {object} [options] As `standOnGround` takes them: `x`, `y`, `z`, `yaw`, `shade`, and what the thing is told.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts.
 */
export const standGrown = (kit, name, options, list) => standFrom(GROWTH, kit, name, options, list);
