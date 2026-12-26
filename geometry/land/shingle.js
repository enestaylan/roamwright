/**
 * Shingle by the thousand: small dark stones lying flat on a shore in the band the water wets and the bank it heaps, thick where one comes ashore and
 * thinner beyond, as the wash sorts them. One instanced draw for a whole beach. Worker-safe.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { planShingle } from 'roamwright/geometry/land/shingle.js';
 *
 * const { count, matrices, colours } = planShingle({
 *   area: [-10, -10, 10, 10],
 *   ground: (x, z) => z * 0.1,
 *   level: 0,
 *   count: 2000,
 *   random: mulberry32(8),
 * });
 * ```
 *
 * @level part
 * @need a beach of small stones, a river's gravel bar
 * @module
 */
import { pickR } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { planScatterInstances } from './scatter-instances.js';

/** What it is like: metres over the water where it begins, where it is still wet and where it ends; a stone's size; and its colours, sRGB hex. */
export const SHINGLE = Object.freeze({
  band: Object.freeze([-0.12, 1.15, 2.2]),
  size: Object.freeze([0.07, 0.12]),
  sink: 0.006,
  wet: Object.freeze([0x524b42, 0x3b3a3b, 0x524b42, 0x4a443d]),
  dry: Object.freeze([0x5c5750, 0x645e56, 0x4f4b45, 0x565049]),
  vary: 0.2,
});

/**
 * Plans it.
 *
 * @param {object} options
 * @param {number[]} options.area `[x0, z0, x1, z1]`, metres: where it lies thick.
 * @param {number} [options.spill=15] Metres round that over which it thins out.
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {number} options.level The water's.
 * @param {number} options.count The most stones.
 * @param {() => number} options.random Repeatable numbers.
 * @param {Partial<typeof SHINGLE>} [options.look]
 * @returns {{ count: number, matrices: Float32Array, colours: Float32Array }} How many lie there, and each one's matrix and linear colour.
 */
export function planShingle({ area: [x0, z0, x1, z1], spill = 15, ground, level, count: most, random, look = {} }) {
  const { band, size, sink, wet, dry, vary } = { ...SHINGLE, ...look },
    outside = (value, low, high) => Math.max(low - value, value - high, 0),
    sample = () => {
      const x = x0 - spill + random() * (x1 - x0 + 2 * spill),
        z = z0 - spill + random() * (z1 - z0 + 2 * spill),
        up = ground(x, z) - level,
        out = Math.hypot(outside(x, x0, x1), outside(z, z0, z1));
      if (up < band[0] || up > band[2]) return null;
      return out === 0 || random() < (6 / (out + 6)) ** 2 ? [x, z] : null;
    },
    { count, matrices } = planScatterInstances({
      ...{ attempts: most * 6, maxPerBucket: most, sample, groundAt: ground, random },
      ...{ scaleRange: size, sink },
    }).buckets[0],
    colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set(C(pickR(random, matrices[i * 16 + 13] < level + band[1] ? wet : dry), vary, random), i * 3);
  return { count, matrices, colours };
}
