/**
 * A low heap of fruit pressed for its juice: torn halves lying any way up in their pulp, thick in the middle and thin at the edges.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { pressedFruit } from 'roamwright/geometry/props/pressed-fruit.js';
 *
 * pressedFruit(into, { random: mulberry32(41), shapes: createUnitShapes() });
 * ```
 *
 * @level part
 * @need what is left beside a wine press, or thrown out of a kitchen
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';

/**
 * Heaps it about the origin.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {object} heap
 * @param {number} [heap.halves=64] - How many lie on it.
 * @param {[number, number]} [heap.reach=[0.95, 0.78]] - Metres from the middle to its edge, along x and along z.
 * @param {number} [heap.high=0.11] - Metres, in the middle.
 * @param {number[]} [heap.colors] - The halves' colours as 0xrrggbb, one after the other; browned by a day in the air unless given.
 * @param {number} [heap.pulp=0x3a2618] - What they lie in.
 * @param {() => number} heap.random - Numbers from 0 to 1.
 * @param {object} heap.shapes - The unit shapes it is made of (`createUnitShapes`).
 */
export function pressedFruit(
  builder,
  {
    halves = 64,
    reach: [wide, deep] = [0.95, 0.78],
    high = 0.11,
    colors = [0x6b3f22, 0x7f4d24, 0x4e3020, 0x8b6230, 0x5c4a26],
    pulp = 0x3a2618,
    random,
    shapes,
  },
) {
  builder.add(shapes.sph, C(pulp), TRS(0, 0, 0, wide * 1.58, high * 2, deep * 1.54));
  for (let i = 0; i < halves; i++) {
    const heading = random() * TAU,
      out = Math.sqrt(random()),
      size = 0.1 + random() * 0.07,
      y = high * Math.sqrt(1 - Math.min(out, 0.98) ** 2) + 0.015,
      color = C(colors[i % colors.length], 0.15, random),
      [x, z] = [Math.cos(heading) * out * wide, Math.sin(heading) * out * deep];
    builder.add(shapes.sph, color, TRS(x, y, z, size, size * 0.45, size * 0.85, random() * 1.2 - 0.6, random() * 3, random() * 1.2 - 0.6));
  }
}
