/**
 * Insects whose wings are covered in scales, their wings spread: a thick furred moth and a slim butterfly.
 *
 * ```js
 * const wings = geometryOf(butterflyBody());
 * const small = geometryOf(mothBody({ far: true }));
 * ```
 *
 * @level part
 * @need a moth or a butterfly with its wings spread
 * @module
 */

import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { beadEyes, chain, pelt, walkingLegs } from './arthropod-parts.js';
import { blend, mottle, shade } from './hide-colours.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { VEINS } from './hide-tags.js';
import { FLIERS, coloured, legLook, wings } from './flier-rows.js';

/**
 * A moth, one length long, its wings held out flat, for a crowd that flutters (`rendering/bodies/crowd-motion.js`).
 *
 * @param {{ far?: boolean, colours?: object }} [o] `far`: in a few triangles. `colours`: sRGB hex over the kit's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function mothBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = coloured(FLIERS.moth, colours),
    sides = far ? 6 : 14,
    steps = far ? 1 : 3,
    fur = [70, 1, HIDE.fuzz, 0];
  builder.loft(
    [
      [0, 0.21, 0.47, 0.03, 0.03, 0.03],
      [0, 0.215, 0.43, 0.085, 0.08, 0.075],
      [0, 0.22, 0.36, 0.1, 0.09, 0.085],
      [0, 0.23, 0.3, 0.125, 0.12, 0.1],
      [0, 0.225, 0.18, 0.15, 0.14, 0.115],
      [0, 0.215, 0.04, 0.125, 0.115, 0.1],
      [0, 0.205, -0.08, 0.115, 0.1, 0.09],
      [0, 0.19, -0.28, 0.092, 0.08, 0.075],
      [0, 0.175, -0.44, 0.055, 0.045, 0.045],
      [0, 0.17, -0.53, 0.012, 0.02, 0.015],
    ],
    {
      sides,
      steps,
      hide: () => fur,
      color: (u, a, at) => {
        const ring = 1 - 0.3 * sstep(0.6, 1, Math.sin(at[2] * 60)) * sstep(0, -0.1, at[2]);
        return shade(
          blend(paint.belly, paint.fur, sstep(0.08, -0.02, -at[2]) * sstep(0.18, 0.24, at[1])),
          ring * (0.85 + 0.3 * mottle(at[0] * 30, at[1] * 30, at[2] * 30)),
        );
      },
    },
  );
  if (!far) {
    beadEyes(builder, [[0.082, 0.222, 0.41, 0.035, [1, 0.2, 0.4]]], { color: paint.eye, pupil: PUPIL.facets });
    pelt(builder, [0, 0.225, 0.2], [0.145, 0.135, 0.18], { count: 110, length: 0.09, color: shade(paint.fur, 1.12), back: 0.7 });
    pelt(builder, [0, 0.215, 0.38], [0.095, 0.085, 0.08], { count: 40, length: 0.05, color: shade(paint.fur, 0.95), back: 0.3 });
    pelt(builder, [0, 0.185, -0.3], [0.09, 0.08, 0.24], { count: 60, length: 0.05, color: paint.belly, back: 1.1 });
  }
  for (const side of [-1, 1]) {
    const line = [
      [side * 0.035, 0.27, 0.45],
      [side * 0.13, 0.33, 0.55],
      [side * 0.24, 0.34, 0.6],
      [side * 0.36, 0.32, 0.6],
    ];
    chain(builder, line, [0.008, 0.007, 0.006, 0.003], { sides: 4, steps: far ? 1 : 3, color: shade(paint.fur, 0.8) });
    if (!far)
      for (let i = 1; i < 15; i++) {
        const u = (i / 15) * 2.999,
          k = u | 0,
          at = [0, 1, 2].map(q => lerp(line[k][q], line[k + 1][q], u - k)),
          l = 0.055 * Math.sin((Math.PI * (i + 2)) / 18);
        for (const w of [-1, 1])
          builder.bristle(at, [at[0] + side * l * 0.5, at[1] - 0.004, at[2] + w * l], 0.0025, shade(paint.fur, 0.85));
      }
  }
  const [fore, hind] = FLIERS.moth.beat.hinges,
    fringe = (u, v) => (Math.sin(v * 40) > 0 ? 0.55 : 0.1) * sstep(0.93, 0.98, u);
  wings(
    builder,
    fore,
    [
      [0, 0.02],
      [0.4, 0.09],
      [0.85, 0.07],
      [1.14, 0],
    ],
    [
      [0, -0.09],
      [0.35, -0.29],
      [0.72, -0.4],
      [0.98, -0.32],
      [1.14, 0],
    ],
    {
      across: far ? 2 : 12,
      along: far ? 3 : 20,
      veins: VEINS.powder,
      stops: 1,
      limb: 1,
      arch: 0.05,
      color(u, v) {
        const wave = 0.035 * Math.sin(v * 17) + 0.02 * Math.sin(v * 39 + 1),
          dust = mottle(u * 11, v * 9, 3) * 0.6 + mottle(u * 26, v * 20, 5) * 0.4,
          line = at => sstep(0.03, 0.012, Math.abs(u - at - wave - 0.05 * v)),
          spot = sstep(0.055, 0.04, Math.hypot((u - 0.52) * 1.1, (v - 0.33) * 0.42)),
          ring = sstep(0.075, 0.055, Math.hypot((u - 0.52) * 1.1, (v - 0.33) * 0.42)) - spot;
        let col = blend(shade(paint.wing, 0.82 + 0.4 * dust), paint.band, 0.55 * sstep(0.5, 0.68, dust));
        col = blend(col, paint.band, 0.45 * sstep(0.3, 0.42, u - wave) * sstep(0.72, 0.62, u - wave));
        col = blend(col, shade(paint.band, 0.6), clamp(0.85 * Math.max(line(0.28), line(0.66)) + 0.8 * ring + fringe(u, v), 0, 1));
        return blend(col, shade(paint.wing, 1.45), 0.75 * spot + 0.5 * line(0.695));
      },
    },
  );
  wings(
    builder,
    hind,
    [
      [0, 0.02],
      [0.35, 0.02],
      [0.7, -0.06],
      [0.84, -0.2],
    ],
    [
      [0, -0.14],
      [0.14, -0.36],
      [0.42, -0.5],
      [0.72, -0.44],
      [0.84, -0.2],
    ],
    {
      across: far ? 1 : 8,
      along: far ? 2 : 14,
      veins: VEINS.powder,
      stops: 1,
      limb: 2,
      arch: 0.03,
      color: (u, v) =>
        blend(
          shade(paint.hind, 0.9 + 0.25 * mottle(u * 9, v * 9, 1)),
          paint.band,
          0.5 * sstep(0.6, 0.85, u) * sstep(1, 0.93, u) + 0.4 * fringe(u, v),
        ),
    },
  );
  walkingLegs(builder, FLIERS.moth.legs, legLook(far, paint.leg, 1.2, 5, paint.fur));
  return builder.parts({ skinned: false, limbs: true });
}

/**
 * A butterfly, one length long, for a crowd that flutters.
 *
 * @param {{ far?: boolean, colours?: object }} [o] As {@link mothBody}'s.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function butterflyBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = coloured(FLIERS.butterfly, colours),
    sides = far ? 5 : 12,
    steps = far ? 1 : 3;
  builder.loft(
    [
      [0, 0.17, 0.48, 0.015, 0.02, 0.02],
      [0, 0.175, 0.44, 0.045, 0.042, 0.04],
      [0, 0.175, 0.38, 0.045, 0.042, 0.04],
      [0, 0.175, 0.34, 0.04, 0.04, 0.04],
      [0, 0.175, 0.24, 0.07, 0.07, 0.062],
      [0, 0.17, 0.08, 0.055, 0.055, 0.05],
      [0, 0.165, 0, 0.034, 0.036, 0.034],
      [0, 0.15, -0.25, 0.042, 0.044, 0.04],
      [0, 0.135, -0.46, 0.018, 0.018, 0.018],
      [0, 0.13, -0.5, 0.004, 0.004, 0.004],
    ],
    { sides, steps, hide: () => [90, 1, HIDE.fuzz, 0], color: (u, a, at) => blend(paint.belly, paint.fur, sstep(0.14, 0.19, at[1])) },
  );
  if (!far) {
    beadEyes(builder, [[0.036, 0.18, 0.435, 0.026, [1, 0.25, 0.4]]], { color: paint.eye, pupil: PUPIL.facets });
    pelt(builder, [0, 0.175, 0.2], [0.068, 0.068, 0.14], { count: 60, length: 0.05, color: shade(paint.fur, 1.4), back: 0.8 });
  }
  for (const side of [-1, 1]) {
    chain(
      builder,
      [
        [side * 0.015, 0.2, 0.46],
        [side * 0.1, 0.27, 0.66],
        [side * 0.2, 0.3, 0.84],
      ],
      [0.005, 0.004, 0.004],
      { sides: 4, steps: far ? 1 : 3, color: paint.fur },
    );
    builder.ball([side * 0.207, 0.302, 0.855], [0.011, 0.011, 0.026], {
      sides: 5,
      rings: 4,
      yaw: side * 0.5,
      color: shade(paint.fur, 0.5),
      hide: [1, 0, HIDE.chitin, 0.3],
    });
  }
  const [fore, hind] = FLIERS.butterfly.beat.hinges,
    vein = v => 0.14 * sstep(0.22, 0.04, Math.abs(((v * 8 + 0.5) % 1) - 0.5));
  // Broad, rounded overlapping paddle wings of a white (Pieris): full convex forewing apex, deep rounded hindwing fan.
  wings(
    builder,
    fore,
    [
      [0, 0.04],
      [0.34, 0.28],
      [0.78, 0.48],
      [1.08, 0.43],
      [1.14, 0.2],
    ],
    [
      [0, -0.09],
      [0.38, -0.25],
      [0.8, -0.26],
      [1.06, -0.05],
      [1.14, 0.2],
    ],
    {
      across: far ? 2 : 14,
      along: far ? 3 : 22,
      veins: VEINS.powder,
      stops: 1,
      limb: 1,
      arch: 0.045,
      color(u, v) {
        const apex = sstep(0.76, 0.88, u + 0.22 * (0.35 - v) + 0.02 * Math.sin(v * 24)) * sstep(0.72, 0.42, v),
          dusk = Math.max(apex, 0.45 * sstep(0.05, 0, v) * sstep(0.85, 0.25, u), 0.72 * sstep(0.18, 0, u)),
          spot1 = sstep(0.06, 0.04, Math.hypot((u - 0.62) * 1.1, (v - 0.42) * 0.7)),
          spot2 = sstep(0.052, 0.034, Math.hypot((u - 0.6) * 1.1, (v - 0.72) * 0.7));
        return blend(
          shade(paint.wing, 0.96 + 0.08 * mottle(u * 20, v * 20, 1) - vein(v)),
          paint.band,
          clamp(0.88 * dusk + 0.82 * Math.max(spot1, spot2), 0, 1),
        );
      },
    },
  );
  wings(
    builder,
    [hind[0], hind[1] - 0.012, hind[2]],
    [
      [0, 0.06],
      [0.36, 0.08],
      [0.74, -0.04],
      [0.92, -0.22],
      [0.94, -0.4],
    ],
    [
      [0, -0.18],
      [0.18, -0.52],
      [0.48, -0.76],
      [0.78, -0.68],
      [0.94, -0.4],
    ],
    {
      across: far ? 1 : 12,
      along: far ? 2 : 18,
      veins: VEINS.powder,
      stops: 1,
      limb: 2,
      arch: 0.03,
      color: (u, v) => {
        const spot = sstep(0.048, 0.03, Math.hypot((u - 0.56) * 1.1, (v - 0.14) * 0.65));
        return blend(
          shade(paint.hind, 0.96 + 0.08 * mottle(u * 14, v * 14, 4) - vein(v)),
          paint.band,
          clamp(0.55 * sstep(0.22, 0, u) + 0.65 * spot, 0, 1),
        );
      },
    },
  );
  walkingLegs(builder, FLIERS.butterfly.legs, legLook(far, paint.leg, 0.6, 0, paint.fur));
  return builder.parts({ skinned: false, limbs: true });
}
