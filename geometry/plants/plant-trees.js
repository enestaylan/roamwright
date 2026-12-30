/**
 * Trees of the plant kit, each returning `{ near, far }` parts for `partsGeometry`, with its foot at the origin: the broadleaf,
 * conifer, burnt tree, thorn tree, park acacia and cedar. Worker-safe.
 *
 * Grow a street, park or wood tree by name with `growKind`: `whitePoplar` for a tall narrow crown with pale bark, `creepingJuniper` for a low spreading shrub,
 * `maple`, `ash`, `blackPine`, `blueSpruce`, `oak`, `spruce`, `cedar`, `pine`, `willow` or `cypress`.
 *
 * ```js
 * const { broadleaf } = createTrees({ seed: 3 });
 * const { near, far } = broadleaf(1);
 * const tree = partsGeometry(near);
 * growKind('whitePoplar', { form: 1, seed: 8 }); // an older tree with a broader crown
 * growKind('creepingJuniper'); // a shrub about a metre high
 * ```
 *
 * @level whole
 * @need an oak, a spruce, an olive, a cedar, an acacia or a burnt tree of the engine's; trees and shrubs of streets, parks and woods grown by species
 * @module
 */

import { createBroadleaf } from './plant-broadleaf.js';
import { growFallen, growStump } from './tree-deadwood.js';
import { TREE_KINDS } from './tree-kinds.js';
import { growTree } from './tree-grow.js';
import {
  ACACIA,
  ACACIA_FORMS,
  BURNT,
  BURNT_FORMS,
  CEDAR,
  CEDAR_FORMS,
  CYPRESS,
  FRUIT_TREE,
  OAK,
  OLIVE,
  PINE,
  SPRUCE,
  SPRUCE_FORMS,
  THORN,
  THORN_FORMS,
  WILLOW,
} from './tree-species.js';

const VARIANT = 1013; // between the seed streams of a kind's variants

/**
 * One tree of a kind by its name, here or on a worker: the maples, ashes, pines and spruces of streets and lawns, and those of woods.
 *
 * ```js
 * import { growKind } from 'roamwright/geometry/plants/plant-trees.js';
 * import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
 *
 * const { near } = growKind('maple', { form: 1, greens: [0x7a2c2e, 0x8a3432, 0x6b2528] }); // a young one with leaves of copper red
 * partsGeometry(near);
 * ```
 *
 * @param {keyof typeof TREE_KINDS} name
 * @param {{ form?: number, seed?: number, greens?: number[], wood?: number, whorls?: object }} [o] Which of its forms, counted round; another tree of the same form; and the sRGB colours of its leaves and wood in place of its own.
 *   For a tree with tiers of branches, `whorls` replaces any of the species' settings for `whorlNodes`, such as `reach` in metres or `pitch` in radians from the lowest to the highest tier.
 * @returns {{ near: object, far: object }} Parts for `partsGeometry`, its foot at the origin, y up.
 * @throws {TypeError} In one line, for a kind there is not.
 */
export function growKind(name, { form = 0, seed = 0, greens, wood, whorls } = {}) {
  if (!Object.hasOwn(TREE_KINDS, name))
    throw new TypeError(`growKind: there is no tree "${name}", only: ${Object.keys(TREE_KINDS).join(', ')}`);
  const { species, forms, stream } = TREE_KINDS[name],
    grown = { ...species, ...forms[form % forms.length] };
  if (greens) grown.leaf = { ...grown.leaf, greens };
  if (wood !== undefined) grown.wood = { ...grown.wood, colour: wood };
  if (whorls) {
    if (!grown.whorls) throw new TypeError(`growKind: "${name}" has no whorls`);
    grown.whorls = { ...grown.whorls, ...whorls };
  }
  const { near, far } = growTree(grown, seed + stream + form * VARIANT);
  return { near, far };
}

/**
 * The kit's trees, each kind grown (tree-grow.js) from its species' numbers (tree-species.js) and the world's seed.
 * @param {object} [o]
 * @param {number} [o.seed=0] - The world's seed: the burnt, thorn, acacia and cedar trees grow from streams counted from it.
 * @returns {{broadleaf: Function, conifer: Function, burntTree: Function, thornTree: Function, acacia: Function, cedar: Function,
 *   olive: Function, fruitTree: Function, cypress: Function, willow: Function, pine: Function, fallen: Function, stump: Function}}
 *   Every tree builder takes `variant = 0` and returns `{ near, far }` grown from one skeleton, so the far tree's outline is the
 *   near one's. Variants cycle through the kind's forms (three to a kind), each from its own seed stream, so a wood can draw
 *   several trees of one kind. A spruce is about ten metres tall, a cedar twelve, an acacia eight, a thorn tree nearly five.
 *   Use `conifer(variant, { distant: true })` for a wood of thousands, and `cedar(variant, { crownOnly: true })` atop an existing bole for a living leader without roots, foot or dead stubs.
 */
export function createTrees({ seed = 0 } = {}) {
  const grown = (species, forms, stream, variant, o) => {
    const { near, far, distant } = growTree({ ...species, ...forms[variant % forms.length] }, stream + variant * VARIANT, o);
    return distant ? { near, far, distant } : { near, far };
  };
  return {
    broadleaf: createBroadleaf().broadleaf,
    conifer: (variant = 0, o = {}) => grown(SPRUCE, SPRUCE_FORMS, 977, variant, o),
    burntTree: (variant = 0) => grown(BURNT, BURNT_FORMS, seed + 611, variant),
    thornTree: (variant = 0) => grown(THORN, THORN_FORMS, seed + 368, variant),
    acacia: (variant = 0) => grown(ACACIA, ACACIA_FORMS, seed + 372, variant),
    cedar: (variant = 0, o = {}) => grown(CEDAR, CEDAR_FORMS, seed + 377, variant, o),
    olive: (variant = 0) => grown(OLIVE, [{}], seed + 401, variant),
    fruitTree: (variant = 0) => grown(FRUIT_TREE, [{}], seed + 409, variant),
    cypress: (variant = 0) => grown(CYPRESS, [{}], seed + 419, variant),
    willow: (variant = 0) => grown(WILLOW, [{}], seed + 421, variant),
    pine: (variant = 0) => grown(PINE, [{}], seed + 431, variant),
    fallen: (variant = 0) =>
      growFallen([SPRUCE, OAK, PINE][variant % 3], seed + 433 + variant * VARIANT, { length: 5.5 + (variant % 3) * 1.6 }),
    stump: (variant = 0) =>
      growStump([OAK, SPRUCE, PINE][variant % 3], seed + 439 + variant * VARIANT, { height: 0.75 - (variant % 3) * 0.15 }),
  };
}
