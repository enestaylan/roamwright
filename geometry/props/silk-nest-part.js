/**
 * The bags caterpillars spin in the forks of a bush or a tree, ragged and grey.
 *
 * ```js
 * import { bole } from 'roamwright/geometry/props/growth-parts.js';
 * import { silkNest } from 'roamwright/geometry/props/silk-nest-part.js';
 *
 * const { boughs } = bole(into, { high: 4, boughs: 7, top: 'whole' });
 * for (const { at } of boughs) silkNest(into, { at, long: 0.7, odds: 0.5 }); // in every other fork
 * ```
 *
 * @level part
 * @need a nest of silk in a tree's forks
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { within } from './craft.js';

/**
 * The bag of silk a brood of caterpillars spins in the fork of a bough, ragged and grey, thickest at the fork. It lies along its joint's front, so that it
 * goes on a trunk's `boughs`. No joints.
 */
export const silkNest = definePart(
  'silkNest',
  {
    long: [0.6, 0.03, 6, 'm'],
    wide: [null, 0.02, 4, 'm'], // half of that, if not said
    odds: [1, 0, 1], // how often a fork has one
    silk: [0xc4bb9d],
  },
  (into, own) => {
    const { long, seed, detail } = own,
      chance = mulberry32(seed + 77);
    if (chance() >= own.odds) return {};
    const size = 0.6 + 0.6 * chance(),
      wide = (own.wide ?? long / 2) * size,
      silk = C(own.silk, 0.1, chance),
      sides = detail > 1 ? 4 : 7,
      rows = detail > 1 ? 2 : 4,
      ragged = Array.from({ length: sides * (rows + 1) }, () => 0.7 + 0.6 * chance());
    within(into, 'cloth', own, builder =>
      sampleSurface(
        builder,
        sides,
        rows,
        (u, v) => {
          const side = Math.round(u * sides) % sides,
            row = Math.round(v * rows),
            around = (side / sides) * TAU,
            out = (wide / 2) * Math.sin(Math.PI * (0.12 + 0.88 * (1 - v)) ** 1.3) * ragged[row * sides + side] * (row % rows ? 1 : 0);
          return [Math.cos(around) * out * 0.7, Math.sin(around) * out - v * 0.1 * long, long * size * (v - 0.08)];
        },
        (u, v) => dim(silk, 0.7 + 0.3 * v + 0.12 * Math.sin(u * 19)),
      ),
    );
    return {};
  },
);
