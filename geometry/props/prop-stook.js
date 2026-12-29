/**
 * Sheaves set up to dry in a cornfield.
 *
 * ```js
 * const stook = createStook(createSheaf({ vnoise: createNoise(3).vnoise }));
 * const near = stook(mulberry32(4), false); // a geometry
 * ```
 *
 * @level whole
 * @need sheaves stood together to dry in a cut cornfield
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { geometryOf } from '../meshes/geometry-view.js';
import { C, TRS } from '../builder/primitives.js';
import { indexParts } from '../meshes/index-parts.js';

/**
 * A stook's look: the colour of its stalks and of its ears (sRGB), how far each may stray from it, and how tall a sheaf stands
 * (its scale, the least and the most).
 */
export const STOOK = Object.freeze({ stalk: 0xcdb97c, ears: 0xc29a45, jitter: 0.1, tall: [1.12, 0.16] });

/**
 * A stook builder bound to a world's sheaf.
 *
 * @param {object} o
 * @param {Function} o.sheaf - `sheaf(builder, random, stalk, ears, twist, grain, far)` (`createSheaf`), one sheaf at the builder's origin.
 * @param {Partial<typeof STOOK>} [o.look] - Changes to {@link STOOK}.
 * @returns {Function} `stook(random, far)`: eight sheaves stood in two rows leaning on each other, their ears up to dry, the
 *   ridge along z; `far` the coarse form.
 */
export function createStook({ sheaf, look = {} }) {
  const { stalk, ears, jitter, tall } = { ...STOOK, ...look };
  return function stook(rng, far) {
    const builder = new GB();
    for (let i = 0; i < 4; i++)
      for (const side of [-1, 1]) {
        const stalkColour = C(stalk, jitter, rng),
          earColour = C(ears, jitter, rng),
          height = tall[0] + rng() * tall[1],
          twist = rng() * TAU;
        builder.M = TRS(
          side * 0.36,
          0,
          (i - 1.5) * 0.37 + (rng() - 0.5) * 0.08,
          1,
          height,
          1,
          0,
          -(i - 1.5) * 0.13,
          side * (0.3 + rng() * 0.08),
        ).clone();
        sheaf(builder, rng, stalkColour, earColour, twist, i * 7 + side, far);
      }
    builder.M = null;
    return geometryOf(indexParts(builder.parts(true)));
  };
}
