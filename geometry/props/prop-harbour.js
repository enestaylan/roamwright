/**
 * The furniture of a quay: nets hung to dry on a rack, built into a house kit's builders round the kit frame's origin, the water to +z.
 * A quay's crane is a machine (geometry/machines/lifting-kinds.js). Worker-safe.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';

// The rope along a net's foot, the cord that ties its weights in, and the weights.
const FOOT = { rope: 0x928269, tie: 0x513d2a, stone: 0x7a7568 };

/**
 * The harbour props, bound to a world's shapes.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @returns {object} `propNetRack(B, R, { weights })`, where so many stones are tied into the cord along the foot of its front net (0).
 */
export function createHarbourProps({ shapes }) {
  function propNetRack(builders, random, { weights = 0 } = {}) {
    // nets hung to dry over a pole between two posts, cork floats along their head-ropes
    const tim = C(0x4a3a2a, 0.15, random),
      net = C(pickR(random, [0x4a4436, 0x3e3a30, 0x55503e]), 0.1, random);
    for (const sx of [-1.6, 1.6]) builders.wood.box(sx, -0.2, 0, 0.14, 2.2, 0.14, tim);
    builders.wood.add(shapes.cyl6, tim, TRS(-1.75, 1.95, 0, 0.1, 3.5, 0.1, 0, 0, -Math.PI / 2));
    for (const sg of [-1, 1])
      surf(
        builders.cloth,
        6,
        3,
        (u, v) => [(u - 0.5) * 3.1, 1.95 - v * (1.6 + 0.2 * Math.sin(u * 9)), sg * (0.04 + v * 0.35) + Math.sin(u * 7 + v * 3) * 0.06],
        net,
        { flip: sg > 0, back: dim(net, 0.7) },
      );
    for (let k = 0; k < 7; k++)
      builders.cloth.add(shapes.sph, C(0xb09a6a, 0.1, random), TRS(-1.35 + k * 0.45, 1.92, 0.08, 0.12, 0.09, 0.12));
    builders.cloth.add(shapes.cyl16, net, TRS(1.2, 0, 1.0, 1.4, 0.35, 1.2, random() * 3));
    if (weights) footRope(builders, random, weights);
  }

  // The cord along the front net's foot, the meshes above it that are being mended, and the stones tied into it.
  function footRope(builders, random, weights) {
    const MESHES = 16,
      cord = C(FOOT.rope),
      foot = u => [u * 3.1 - 1.55, 0.35 - 0.2 * Math.sin(u * 9), 0.414],
      over = u => [foot(u)[0], foot(u)[1] + 0.27, 0.36];
    for (let i = 0; i < MESHES; i++) {
      const [u, v] = [i / MESHES, (i + 1) / MESHES];
      stick(builders.cloth, foot(u), foot(v), 0.029, cord);
      stick(builders.cloth, foot(u), over(v), 0.016, cord);
      stick(builders.cloth, foot(v), over(u), 0.016, cord);
    }
    for (let i = 0; i < weights; i++) {
      const [x, y] = foot(0.04 + (0.92 * i) / Math.max(1, weights - 1));
      stick(builders.cloth, [x, y + 0.06, 0.39], [x, y - 0.07, 0.42], 0.023, C(FOOT.tie));
      builders.rubble.add(shapes.rock, C(FOOT.stone, 0.19, random), TRS(x, y - 0.06, 0.42, 0.145, 0.18, 0.12, random() * 3));
    }
  }
  return { propNetRack };
}
