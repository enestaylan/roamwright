/**
 * Trees of the plant kit, each returning `{ near, far }` parts for `partsGeometry`, with its foot at the origin: the broadleaf,
 * conifer, burnt tree, thorn tree, park acacia and cedar. Worker-safe.
 *
 * @level whole
 * @module
 */

import { createBroadleaf } from './plant-broadleaf.js';
import { growFallen, growStump } from './tree-deadwood.js';
import { STREET_TREES } from './street-tree-kinds.js';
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
 * The kit's trees, each kind grown (tree-grow.js) from its species' numbers (tree-species.js) and the world's seed.
 * @param {object} [o]
 * @param {number} [o.seed=0] - The world's seed: the burnt, thorn, acacia and cedar trees grow from streams counted from it.
 * @returns {{broadleaf: Function, conifer: Function, burntTree: Function, thornTree: Function, acacia: Function, cedar: Function,
 *   olive: Function, plane: Function, fruitTree: Function, cypress: Function, willow: Function, pine: Function, fallen: Function, stump: Function}}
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
    plane: (variant = 0) => grown(STREET_TREES.plane.species, STREET_TREES.plane.forms, seed + 811, variant),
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
