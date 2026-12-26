/**
 * A raked heap of hay. Its cut grass hangs in overlapping forkfuls around a settling core, with sun-bleached tips on the skirt and
 * darker stems under each overhang. Worker-safe.
 *
 * @level whole
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { createSculptor } from '../shapes/sculpt.js';

/**
 * A haycock builder bound to a world's sculptor.
 * @param {object} [o]
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @returns {{haycock: Function}} `haycock(builder, far, hay)`: a heap about 1.24 m high and 1.7 m across at the builder's origin,
 * `far` its coarse form, `hay` its colour, linear [r, g, b]. It draws from its own seeded random, so every heap is the same.
 */
export function createHaycock({ loft = createSculptor().loft } = {}) {
  const radiusAt = v => 0.87 * (1 - v ** 1.7) ** 0.76;
  const edge = (a, v) => 1 + 0.065 * Math.sin(3 * a + 2 * v) + 0.052 * Math.cos(5 * a - v) + 0.035 * Math.sin(9 * a + 3 * v);
  const point = (v, a, out) => {
    const r = radiusAt(v) * edge(a, v) + out;
    return [0.15 * v + r * Math.cos(a), 1.24 * v, r * Math.sin(a)];
  };

  function haycock(builder, far, hay = C(0xaf985e)) {
    const random = mulberry32(3591);
    const rings = [-0.045, 0.05, 0.22, 0.45, 0.68, 0.86, 0.97, 1].map(v => {
      const r = radiusAt(Math.max(0, v));
      return [1.24 * v, r, r, 0.15 * v, 0, dim(hay, 0.66 + 0.42 * v)];
    });
    loft(builder, 0, 0, 0, rings, far ? 10 : 28, {
      fold: (v, a) => edge(a, v),
      tint: (p, a) => 0.81 + 0.16 * Math.sin(a * 7 + p[1] * 2),
    });
    // Tapered strips follow the slope. Neighbouring stems fan apart at their loose ends.
    const rows = far ? 3 : 8,
      clumps = far ? 12 : 38,
      stems = far ? 1 : 5;
    for (let row = 0; row < rows; row++)
      for (let j = 0; j < clumps; j++) {
        const a = (TAU * (j + random() * 0.55 + (row % 2) * 0.5)) / clumps,
          top = Math.min(0.99, (row + 0.75 + random() * 0.3) / rows),
          tone = C(random() < 0.35 ? 0xcab87c : 0xbba164, 0.21, random),
          length = (0.15 + 0.14 * random()) * (far ? 1.5 : 1),
          sweep = (random() - 0.5) * 0.35;
        for (let k = 0; k < stems; k++) {
          const az = a + (random() - 0.5) * 0.13,
            v = Math.max(0.002, top - length * (0.7 + 0.45 * random())),
            side = (far ? 0.052 : 0.019) / (radiusAt(top) + 0.15),
            root = point(top, az, 0.006),
            mid = (top + v) * 0.5,
            l = point(mid, az + sweep * 0.5 - side, 0.045),
            r = point(mid, az + sweep * 0.5 + side, 0.045),
            tip = point(v, az + sweep + (random() - 0.5) * 0.11, v < 0.02 ? 0.05 + random() * 0.23 : 0.08);
          const normal = [Math.cos(az) * 0.8, 0.6, Math.sin(az) * 0.8];
          for (const vertex of [root, r, l, r, tip, l]) builder.raw(...vertex, ...normal, ...tone);
        }
      }
  }
  return { haycock };
}
