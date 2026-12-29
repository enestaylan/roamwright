/**
 * Insects that go on foot, one body long: a dung beetle under its grooved wing cases and an ant with its elbowed feelers. Three legs
 * step while the other three stand. Proportions are estimated from photographs.
 *
 * ```js
 * const beetle = geometryOf(beetleBody()); // one long, its head to +z
 * const ant = geometryOf(antBody({ far: true }));
 * ```
 *
 * @level part
 * @need a beetle or an ant on the ground, seen close to
 * @module
 */

import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { beadEyes, chain, legsOf, walkingLegs } from './arthropod-parts.js';
import { blend, mottle, shade } from './hide-colours.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

/** The six legs of a beetle: where each stands, reaches and steps, in the body's own lengths. */
export const BEETLE_LEGS = legsOf(
  [
    [0.17, 0.13, 0.2, 42, 0.42, 0.42, 0.17, 0.78, 0.07],
    [0.2, 0.12, -0.02, 96, 0.4, 0.42, 0.18, 0.78, 0.07],
    [0.17, 0.12, -0.12, 142, 0.52, 0.42, 0.19, 0.78, 0.07],
  ],
  0,
);
const feelersAt = (x, y, z, swing) => [
  { at: [x, y, z], swing },
  { at: [-x, y, z], swing },
];
/** How a beetle walks (`legsMotion`), its feelers stirring. */
export const BEETLE_GAIT = { legs: BEETLE_LEGS, stride: 0.42, duty: 0.6, lift: 0.05, bob: 0.008, parts: feelersAt(0.07, 0.13, 0.45, 0.25) };
/** An ant's legs, long and high at the knee. */
export const ANT_LEGS = legsOf(
  [
    [0.05, 0.17, 0.13, 40, 0.5, 0.4, 0.3, 0.74, 0.1],
    [0.055, 0.16, 0.05, 92, 0.46, 0.4, 0.3, 0.74, 0.1],
    [0.05, 0.16, -0.02, 146, 0.62, 0.4, 0.32, 0.74, 0.1],
  ],
  0,
);
/** How an ant runs, its elbowed feelers stirring. */
export const ANT_GAIT = { legs: ANT_LEGS, stride: 0.5, duty: 0.6, lift: 0.06, bob: 0.008, parts: feelersAt(0.03, 0.22, 0.42, 0.4) };
/** sRGB hex, which a world may give its own of. */
export const BEETLE_COLOURS = { shell: 0x1d1a17, sheen: 0x2f3a35, leg: 0x1a1512 };
/** sRGB hex, which a world may give its own of. */
export const ANT_COLOURS = { shell: 0x2a1610, sheen: 0x4a2618, leg: 0x3b2016 };

/**
 * A beetle, one length long, for a crowd that walks (`legsMotion` of `rendering/bodies/crowd-motion.js`).
 *
 * @param {{ far?: boolean, colours?: object }} [o] `far`: in a few triangles. `colours`: sRGB hex over the kit's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function beetleBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...BEETLE_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    sides = far ? 7 : 20,
    steps = far ? 1 : 3,
    polish = [90, 0.7, HIDE.chitin, 0.85],
    dust = (at, col) =>
      blend(
        col,
        [0.24, 0.19, 0.13],
        0.22 * sstep(0.5, 0.85, mottle(at[0] * 14 + 3, at[1] * 14, at[2] * 14)) + 0.25 * sstep(0.12, 0.05, at[1]),
      );
  // the wing cases, each with its long grooves, meeting in a dark seam
  const grooves = 8; // to each case
  builder.loft(
    [
      [0, 0.12, 0.14, 0.17, 0.12, 0.07],
      [0, 0.12, 0.08, 0.245, 0.185, 0.08],
      [0, 0.12, -0.1, 0.275, 0.225, 0.085],
      [0, 0.12, -0.28, 0.25, 0.195, 0.08],
      [0, 0.115, -0.42, 0.165, 0.12, 0.06],
      [0, 0.11, -0.49, 0.06, 0.045, 0.03],
    ],
    {
      sides,
      steps,
      square: 2.3,
      hide: (u, a) => (a < 0.5 ? [Math.abs(a - 0.25) * 4 * grooves + 0.5, u, HIDE.grooves, 0.8] : polish),
      color: (u, a, at) => dust(at, blend(paint.shell, paint.sheen, sstep(0.9, 0.2, Math.abs(a - 0.25) * 4))),
    },
  );
  // the shield of the chest and the shovel of the head
  builder.loft(
    [
      [0, 0.12, 0.125, 0.18, 0.13, 0.07],
      [0, 0.12, 0.17, 0.25, 0.165, 0.08],
      [0, 0.12, 0.27, 0.24, 0.15, 0.075],
      [0, 0.115, 0.35, 0.17, 0.1, 0.06],
      [0, 0.11, 0.38, 0.1, 0.05, 0.035],
    ],
    { sides, steps, square: 2.4, hide: () => polish, color: (u, a, at) => dust(at, blend(paint.shell, paint.sheen, 0.5)) },
  );
  builder.loft(
    [
      [0, 0.105, 0.355, 0.12, 0.06, 0.04],
      [0, 0.1, 0.41, 0.145, 0.045, 0.035],
      [0, 0.09, 0.47, 0.115, 0.022, 0.025],
      [0, 0.085, 0.5, 0.06, 0.008, 0.01],
    ],
    { sides: far ? 6 : 14, steps, square: 2.6, hide: () => polish, color: (u, a, at) => dust(at, paint.shell) },
  );
  if (!far) {
    beadEyes(builder, [[0.118, 0.125, 0.4, 0.018, [1, 0.4, 0.3]]], { color: [0.03, 0.022, 0.016], pupil: PUPIL.facets });
    for (const side of [1, -1]) {
      const limb = side > 0 ? -1 : -2;
      chain(
        builder,
        [
          [side * 0.07, 0.1, 0.45],
          [side * 0.12, 0.13, 0.5],
          [side * 0.15, 0.125, 0.54],
        ],
        [0.007, 0.006, 0.008],
        { limb, color: paint.leg },
      );
      builder.ball([side * 0.158, 0.125, 0.555], [0.02, 0.012, 0.024], {
        sides: 6,
        rings: 4,
        limb,
        color: shade(paint.sheen, 1.4),
        hide: [80, 0.6, HIDE.chitin, 0.2],
        bones: () => [0, 0, 1],
      });
    }
  }
  walkingLegs(builder, BEETLE_LEGS, {
    radii: [
      [0.03, 0.042, 0.028],
      [0.026, 0.03, 0.03],
      [0.013, 0.01, 0.007],
    ],
    sides: far ? 3 : 7,
    steps: far ? 1 : 2,
    hairs: far ? 0 : 6,
    hair: 0.045,
    hairColor: shade(paint.leg, 1.5),
    claws: far ? 0 : 0.02,
    hide: polish,
    color: () => paint.leg,
  });
  return builder.parts({ skinned: false, limbs: true });
}

/**
 * An ant, one length long, for a crowd that walks.
 *
 * @param {{ far?: boolean, colours?: object }} [o] As {@link beetleBody}'s.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function antBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...ANT_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    sides = far ? 5 : 12,
    steps = far ? 1 : 3,
    polish = [110, 0.5, HIDE.chitin, 0.75],
    plain = (u, a, at) =>
      shade(blend(paint.shell, paint.sheen, clamp((at[1] - 0.12) * 5, 0, 1)), 0.85 + 0.3 * mottle(at[0] * 30, at[1] * 30, at[2] * 30)),
    lay = (stations, color = plain) => builder.loft(stations, { sides, steps, hide: () => polish, color });
  lay([
    [0, 0.2, 0.225, 0.03, 0.03, 0.03],
    [0, 0.205, 0.27, 0.085, 0.07, 0.06],
    [0, 0.2, 0.36, 0.098, 0.075, 0.065],
    [0, 0.18, 0.44, 0.066, 0.045, 0.04],
    [0, 0.17, 0.46, 0.035, 0.02, 0.02],
  ]);
  lay([
    [0, 0.175, 0.22, 0.03, 0.03, 0.03],
    [0, 0.18, 0.16, 0.064, 0.064, 0.05],
    [0, 0.17, 0.07, 0.05, 0.045, 0.045],
    [0, 0.165, -0.03, 0.044, 0.05, 0.04],
    [0, 0.155, -0.075, 0.02, 0.018, 0.02],
  ]);
  lay([
    [0, 0.155, -0.07, 0.014, 0.014, 0.014],
    [0, 0.165, -0.11, 0.028, 0.05, 0.02],
    [0, 0.16, -0.145, 0.016, 0.016, 0.014],
  ]);
  lay(
    [
      [0, 0.165, -0.14, 0.03, 0.03, 0.03],
      [0, 0.18, -0.2, 0.105, 0.095, 0.075],
      [0, 0.18, -0.32, 0.125, 0.105, 0.085],
      [0, 0.165, -0.44, 0.07, 0.06, 0.05],
      [0, 0.155, -0.5, 0.012, 0.012, 0.012],
    ],
    (u, a, at) => shade(plain(u, a, at), 1 - 0.45 * sstep(0.7, 1, Math.sin(u * 27))), // the plates of the hind body, one over the next
  );
  if (!far) beadEyes(builder, [[0.088, 0.225, 0.35, 0.022, [1, 0.35, 0.3]]], { color: [0.02, 0.014, 0.012], pupil: PUPIL.facets });
  for (const side of [1, -1]) {
    const limb = side > 0 ? -1 : -2;
    chain(
      builder,
      [
        [side * 0.03, 0.215, 0.43],
        [side * 0.12, 0.29, 0.47],
        [side * 0.125, 0.285, 0.485],
        [side * 0.14, 0.19, 0.64],
      ],
      [0.009, 0.008, 0.009, 0.012],
      {
        limb,
        sides: far ? 3 : 5,
        steps: far ? 1 : 3,
        color: paint.leg,
      },
    );
    if (!far)
      chain(
        builder,
        [
          [side * 0.045, 0.16, 0.44],
          [side * 0.052, 0.155, 0.5],
          [side * 0.012, 0.152, 0.535],
        ],
        [0.016, 0.014, 0.003],
        { round: 0.6, color: shade(paint.sheen, 0.8) },
      ); // its jaws
  }
  walkingLegs(builder, ANT_LEGS, {
    radii: [
      [0.012, 0.018, 0.011],
      [0.011, 0.012, 0.008],
      [0.007, 0.006, 0.004],
    ],
    sides: far ? 3 : 5,
    steps: far ? 1 : 2,
    hide: polish,
    color: (leg, k, u) => shade(paint.leg, 1 - 0.3 * u),
  });
  return builder.parts({ skinned: false, limbs: true });
}
