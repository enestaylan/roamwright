/**
 * Add seeded hills, ridges and escarpments to a terrain height function.
 * {@link createMountainRanges} samples relief and loose rock for the same location.
 *
 * @level place
 * @need a range of mountains
 * @module
 */
import { createNoise } from '../numbers/noise.js';
import { createHash } from '../numbers/random.js';
import { RANGE_SHAPE } from './mountain-ranges-shape.js';
import { createRangeCrest } from './mountain-ranges-crest.js';
import { createRangeSpurs } from './mountain-ranges-spurs.js';
import { createRangeFlank } from './mountain-ranges-flank.js';
import { createRangeField } from './mountain-ranges-field.js';
import { createRangeLayout } from './mountain-ranges-limbs.js';

export { RANGE_SHAPE, crestOf } from './mountain-ranges-shape.js';

/**
 * Build a reusable field of mountain relief, from its parts: the crest lines (`mountain-ranges-crest.js`), their spurs
 * (`mountain-ranges-spurs.js`), the flanks of rock (`mountain-ranges-flank.js`), the height field that joins them
 * (`mountain-ranges-field.js`) and the layout that makes them from landforms (`mountain-ranges-limbs.js`). Call `layout` with
 * ellipses or ridgelines, then add `heightAt(x, z)` to the base terrain elevation in metres. Each call also
 * overwrites `surface.scree`, the loose-rock amount for that sample.
 * Calling `layout` again replaces the previous landforms. Keep their order stable
 * when reproducing a landscape because each landform’s seed depends on its index.
 * @param {number} [seed] - World seed for the ridges, spurs and surface detail.
 * @param {object} [options]
 * @param {Partial<typeof RANGE_SHAPE>} [options.shape] - Replaces any of {@link RANGE_SHAPE}'s figures (a nested one whole).
 * @example
 * ```js
 * import { createMountainRanges } from 'roamwright/math/land/mountain-ranges.js';
 *
 * const mountains = createMountainRanges(42);
 * mountains.layout([{ crest: [[0, 0, 0.6], [120, 40, 1]], wide: 50, h: 90, rough: 0.8 }]);
 * const elevation = 12 + mountains.heightAt(80, 25);
 * const looseRock = mountains.surface.scree;
 * ```
 */
export function createMountainRanges(seed = 0, { shape = {} } = {}) {
  // The field's shape, under the figures it was given, and the seed its noise and hashes share.
  const figures = { ...RANGE_SHAPE, ...shape },
    noise = createNoise(seed),
    hash = createHash(seed),
    crest = createRangeCrest(figures, noise, hash),
    spurs = createRangeSpurs(figures, hash, crest),
    field = createRangeField(figures, noise, crest, spurs, createRangeFlank(figures, noise)),
    layout = createRangeLayout(figures, noise, hash, crest, spurs);
  return {
    layout: landforms => field.layOut(layout.layOut(landforms)),
    heightAt: field.heightAt,
    surface: field.surface,
  };
}
