/**
 * The trees of a cold mountain valley: great redwoods and silver birches, grown from their species' numbers. Worker-safe.
 *
 * ```js
 * const { near, far } = montaneTree('redwood', 2);
 * const tree = partsGeometry(near);
 * ```
 *
 * @level whole
 * @need great redwoods and silver birches of a cold mountain valley
 * @module
 */

import { Matrix4 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { addParts, shapeParts } from './foliage.js';
import { growTree } from './tree-grow.js';
import { BIRCH, REDWOOD } from './tree-species.js';

/**
 * Grows a mature redwood, or a silver birch of two or three stems from one root, rooted at the origin. Heights are in metres.
 * @param {'redwood'|'birch'} species - The species to grow.
 * @param {number} variant - A specimen of the species, each its own height and form.
 * @param {object} [o]
 * @param {number} [o.seed=0] - The world's seed.
 * @returns {{near: object, far: object}} Parts for instancing or impostor capture.
 */
export function montaneTree(species, variant, { seed = 0 } = {}) {
  const giant = species === 'redwood',
    stream = seed + (giant ? 1117 : 3259) + 673 * variant,
    random = mulberry32(stream);
  if (giant) {
    const height = 40 + random() * 11,
      share = height / REDWOOD.bole.height,
      { near, far } = growTree(
        {
          ...REDWOOD,
          bole: { ...REDWOOD.bole, height },
          whorls: { ...REDWOOD.whorls, foot: REDWOOD.whorls.foot * share * (0.85 + random() * 0.4), reach: REDWOOD.whorls.reach * share },
          wood: { ...REDWOOD.wood, girth: REDWOOD.wood.girth * share },
        },
        stream,
      );
    return { near, far };
  }
  const near = shapeParts(),
    far = shapeParts(),
    stems = 2 + (variant % 2),
    turn = random() * TAU;
  for (let k = 0; k < stems; k++) {
    const way = turn + (k / stems) * TAU,
      grown = growTree(
        {
          ...BIRCH,
          bole: { ...BIRCH.bole, way, height: BIRCH.bole.height - k * 0.9 },
          crown: { ...BIRCH.crown, top: BIRCH.crown.top - k * 1.1 },
        },
        stream + 31 * k,
      );
    const apart = new Matrix4().makeTranslation(Math.cos(way) * 0.2, 0, Math.sin(way) * 0.2);
    addParts(near, grown.near, apart);
    addParts(far, grown.far, apart);
  }
  return { near, far };
}
