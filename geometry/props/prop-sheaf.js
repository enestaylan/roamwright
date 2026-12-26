/**
 * A gathered sheaf of cut grain, lofted from its cut ends to its seed heads and pinched under its binding, its straws drawn one by one
 * near the viewer. Worker-safe.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { C, stick } from '../builder/primitives.js';
import { createSculptor } from '../shapes/sculpt.js';

/**
 * A sheaf builder bound to a world's noise and sculptor.
 * @param {object} o
 * @param {Function} o.vnoise - Seeded value noise (`createNoise`), which ruffles the straws.
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @returns {{sheaf: Function}} `sheaf(builder, random, stalk, ears, twist, grain, far)`: a sheaf at the builder's origin, its
 * stalk and ear colours linear [r, g, b], `twist` its turn in radians, `grain` how full its heads are (0..1), `far` the
 * coarse form with no loose straws.
 */
export function createSheaf({ vnoise, loft = createSculptor().loft }) {
  const STRAW = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1, true).translate(0, 0.5, 0); // a single stalk: three sides, no ends
  const ring = (y, rx, rz, cz, col) => [y, rx, rz, 0, cz, col];

  // A gathered sheaf, from the cut ends at y=0 to the seed heads, pinched under its binding.
  function sheaf(builder, rng, stalk, ears, twist, grain, far) {
    const around = far ? 4 : 24,
      twine = dim(stalk, 0.26);
    loft(
      builder,
      0,
      0,
      0,
      [
        ring(0.008, 0.005, 0.005, 0, dim(stalk, 0.66)),
        ring(0, 0.17, 0.17, 0, dim(stalk, 0.75)),
        ring(0.22, 0.135, 0.135, 0, stalk),
        ring(0.52, 0.085, 0.085, 0, stalk),
        ring(0.535, 0.097, 0.097, 0, twine), // the binding stands proud of the compressed stalks
        ring(0.57, 0.097, 0.097, 0, twine),
        ring(0.6, 0.085, 0.085, 0, stalk),
        ring(0.84, 0.14, 0.14, 0, ears),
        ring(1.0, 0.19, 0.19, 0, ears),
        ring(1.08, 0.13, 0.13, 0, dim(ears, 0.9)),
        ring(1.04, 0.01, 0.01, 0, dim(ears, 0.75)),
      ],
      around,
      {
        fold: (v, a) => 0.92 + 0.08 * Math.sin(a * 5 + twist) + 0.14 * vnoise(a * 2.1 + grain, v * 5, 373),
        tint: (point, a) => 0.68 + 0.28 * Math.cos(a * 11 + twist + point[1] * 0.6),
        lay: (point, a) => {
          if (point[1] < 0.01 || point[1] >= 1) point[1] += 0.034 * Math.sin(a * 3 + twist);
        },
      },
    );
    if (far) return;
    const at = (a, out, y) => [Math.cos(a) * out, y, Math.sin(a) * out];
    for (let k = 0; k < 8; k++) {
      // loose straws down the butt, and the ears standing out of the head
      const a = twist + (k / 8) * TAU + rng() * 0.3;
      stick(builder, at(a, 0.152 + rng() * 0.021, 0), at(a + 0.25, 0.075, 0.5), 0.009, C(k % 2 ? 0xd9c688 : 0xa8935a, 0.1, rng), STRAW);
    }
    for (let k = 0; k < 14; k++) {
      const a = rng() * TAU,
        out = 0.06 + rng() * 0.13,
        tip = at(a + (rng() - 0.5) * 0.4, out + 0.05 + rng() * 0.08, 1.14 + rng() * 0.12);
      stick(builder, at(a, out, 0.96), tip, 0.01, dim(ears, 0.95 + rng() * 0.3), STRAW);
    }
  }
  return { sheaf };
}
