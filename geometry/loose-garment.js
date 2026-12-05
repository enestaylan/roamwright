/** Garments which a scene can fit, remove and leave on the ground, in full-sized figure units from the neck. */
import { C } from './primitives.js';
import { loft } from './figure-sculpt.js';

/** Appends an iron skullcap or a split travelling cloak with an open hood. The cloak's origin is the neck, the cap's origin is its brim. */
export function buildLooseGarment(builder, kind, color) {
  const dye = C(color);
  const rings = rows => rows.map(([y, across, deep, back = 0]) => [y, across, deep, 0, back, dye]);
  if (kind === 'skullcap') {
    loft(
      builder,
      0,
      -0.16,
      0,
      rings([
        [0.16, 0.121, 0.139],
        [0.175, 0.127, 0.148],
        [0.19, 0.124, 0.143],
        [0.247, 0.106, 0.12],
        [0.28, 0.066, 0.079],
        [0.294, 0.004, 0.005],
      ]),
      24,
    );
    return;
  }
  const split = { a0: 1.77, a1: 7.65, fold: (u, a) => 1 + (1 - u) * (0.064 * Math.cos(9 * a) + 0.024 * Math.sin(15 * a)) };
  loft(
    builder,
    0,
    0,
    0,
    rings([
      [-1.15, 0.35, 0.245, -0.045],
      [-0.72, 0.34, 0.21, -0.03],
      [-0.27, 0.3, 0.197],
      [-0.08, 0.285, 0.172],
      [-0.015, 0.21, 0.14],
      [0.035, 0.103, 0.108],
    ]),
    44,
    split,
  );
  loft(
    builder,
    0,
    0,
    0,
    rings([
      [-0.045, 0.164, 0.148],
      [0.056, 0.15, 0.159],
      [0.18, 0.15, 0.155],
      [0.27, 0.118, 0.13],
      [0.31, 0.018, 0.038, -0.03],
    ]),
    26,
    { a0: 2.32, a1: 7.11 },
  );
}
