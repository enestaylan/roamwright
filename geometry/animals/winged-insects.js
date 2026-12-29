/**
 * Insects with clear, veined wings, their wings spread: a fly, a wasp and a dragonfly; and every flier's body by its kind.
 *
 * ```js
 * const dragonfly = geometryOf(dragonflyBody());
 * const fly = geometryOf(FLIER_BODIES.fly({ far: true }));
 * ```
 *
 * @level part
 * @need a fly, a wasp or a dragonfly with clear veined wings
 * @module
 */

import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { blend, shade } from './hide-colours.js';
import { chain, pelt, walkingLegs } from './arthropod-parts.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { VEINS } from './hide-tags.js';
import { FLIERS, coloured, legLook, wings } from './flier-rows.js';
import { butterflyBody, mothBody } from './scale-winged.js';

/**
 * A fly, one length long, for a crowd whose wings a shader beats.
 *
 * @param {{ far?: boolean, colours?: object }} [o] `far`: in a few triangles. `colours`: sRGB hex over the kit's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function flyBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = coloured(FLIERS.fly, colours),
    sides = far ? 6 : 16,
    steps = far ? 1 : 3,
    dull = [120, 0.6, HIDE.chitin, 0.45];
  builder.loft(
    [
      [0, 0.27, 0.27, 0.05, 0.05, 0.05],
      [0, 0.285, 0.22, 0.13, 0.12, 0.12],
      [0, 0.29, 0.11, 0.165, 0.145, 0.14],
      [0, 0.285, 0, 0.14, 0.125, 0.12],
      [0, 0.275, -0.06, 0.07, 0.07, 0.07],
    ],
    {
      sides,
      steps,
      hide: () => dull,
      // pale dust in stripes down a dark chest
      color: (u, a, at) =>
        blend(paint.chest, paint.mark, 0.8 * sstep(0.35, 0.6, Math.abs(Math.sin(at[0] * 42))) * sstep(0.28, 0.36, at[1])),
    },
  );
  builder.loft(
    [
      [0, 0.265, -0.04, 0.07, 0.06, 0.06],
      [0, 0.265, -0.1, 0.15, 0.115, 0.1],
      [0, 0.255, -0.24, 0.18, 0.135, 0.115],
      [0, 0.235, -0.39, 0.13, 0.1, 0.08],
      [0, 0.22, -0.49, 0.045, 0.04, 0.035],
      [0, 0.215, -0.52, 0.01, 0.01, 0.01],
    ],
    {
      sides,
      steps,
      hide: () => [120, 0.4, HIDE.chitin, 0.7],
      color: (u, a, at) =>
        shade(
          blend(paint.belly, paint.mark, 0.7 * sstep(0.62, 0.95, Math.sin(at[2] * 52 + 1))),
          1.15 - 0.4 * sstep(0.03, 0, Math.abs(at[0])),
        ),
    },
  );
  builder.ball([0, 0.285, 0.34], [0.125, 0.11, 0.085], { sides: far ? 6 : 12, rings: far ? 3 : 7, color: paint.chest, hide: dull });
  for (const side of [-1, 1])
    if (far)
      builder.ball([side * 0.085, 0.3, 0.355], [0.075, 0.1, 0.08], {
        sides: 5,
        rings: 3,
        color: paint.eye,
        hide: [1, 0, HIDE.chitin, 0.9],
      });
    else {
      builder.eye({
        at: [side * 0.078, 0.298, 0.352],
        r: 0.092,
        face: [side * 0.86, 0.22, 0.46],
        iris: paint.eye,
        pupil: PUPIL.facets,
        disc: 1,
        rings: 7,
        sides: 14,
      });
      chain(
        builder,
        [
          [side * 0.022, 0.285, 0.425],
          [side * 0.03, 0.265, 0.448],
          [side * 0.034, 0.24, 0.45],
        ],
        [0.01, 0.014, 0.008],
        { color: paint.mark },
      );
      builder.bristle([side * 0.036, 0.262, 0.452], [side * 0.07, 0.285, 0.49], 0.003, paint.mark);
    }
  if (!far) {
    chain(
      builder,
      [
        [0, 0.21, 0.37],
        [0, 0.17, 0.4],
        [0, 0.135, 0.405],
      ],
      [0.034, 0.024, 0.036],
      { color: paint.mark },
    );
    pelt(builder, [0, 0.29, 0.1], [0.16, 0.145, 0.17], { count: 46, length: 0.075, color: paint.mark, back: 0.5 });
    pelt(builder, [0, 0.25, -0.28], [0.17, 0.125, 0.22], { count: 40, length: 0.06, color: paint.mark, back: 0.9 });
  }
  wings(
    builder,
    FLIERS.fly.beat.hinges[0],
    [
      [0, 0],
      [0.25, 0.045],
      [0.6, 0.035],
      [0.9, -0.05],
      [1, -0.17],
    ],
    [
      [0, -0.03],
      [0.1, -0.13],
      [0.42, -0.31],
      [0.78, -0.33],
      [1, -0.17],
    ],
    {
      across: far ? 1 : 6,
      along: far ? 2 : 10,
      veins: VEINS.few,
      stops: 0.08,
      limb: 1,
      again: far ? 0 : 2,
      color: () => paint.wing,
    },
  );
  walkingLegs(builder, FLIERS.fly.legs, legLook(far, paint.leg, 1.15, 5, paint.mark));
  return builder.parts({ skinned: false, limbs: true });
}

/**
 * A wasp, one length long.
 *
 * @param {{ far?: boolean, colours?: object }} [o] As {@link flyBody}'s.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function waspBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = coloured(FLIERS.wasp, colours),
    sides = far ? 6 : 14,
    steps = far ? 1 : 3,
    polish = [110, 0.45, HIDE.chitin, 0.75];
  builder.loft(
    [
      [0, 0.235, 0.335, 0.03, 0.03, 0.03],
      [0, 0.24, 0.3, 0.085, 0.075, 0.07],
      [0, 0.245, 0.2, 0.115, 0.1, 0.095],
      [0, 0.24, 0.09, 0.1, 0.09, 0.085],
      [0, 0.225, 0.03, 0.045, 0.045, 0.04],
      [0, 0.215, 0.005, 0.014, 0.014, 0.014],
    ],
    {
      sides,
      steps,
      hide: () => [130, 0.7, HIDE.chitin, 0.3],
      color: (u, a, at) => blend(paint.chest, paint.mark, sstep(0.012, 0.006, Math.abs(at[2] - 0.055)) * sstep(0.26, 0.28, at[1])),
    },
  );
  const band = z => {
    // each ring of the hind body dark with a bright rim behind, notched down the middle
    const k = ((0.0 - z) / 0.078) % 1;
    return sstep(0.5, 0.62, k);
  };
  builder.loft(
    [
      [0, 0.215, 0.012, 0.013, 0.013, 0.013],
      [0, 0.215, -0.02, 0.022, 0.022, 0.02],
      [0, 0.22, -0.075, 0.095, 0.09, 0.08],
      [0, 0.215, -0.19, 0.125, 0.115, 0.105],
      [0, 0.2, -0.33, 0.098, 0.09, 0.08],
      [0, 0.18, -0.44, 0.045, 0.045, 0.04],
      [0, 0.17, -0.49, 0.008, 0.008, 0.008],
    ],
    {
      sides,
      steps: far ? 2 : 7,
      hide: () => polish,
      color: (u, a, at) =>
        blend(paint.belly, paint.mark, at[2] < -0.05 ? clamp(band(at[2] + 0.012 * sstep(0.05, 0, Math.abs(at[0]))), 0, 1) : 0),
    },
  );
  if (!far) builder.bristle([0, 0.17, -0.485], [0, 0.155, -0.545], 0.006, paint.chest);
  builder.ball([0, 0.225, 0.4], [0.1, 0.095, 0.055], {
    sides: far ? 6 : 12,
    rings: far ? 3 : 7,
    tilt: 0.25,
    color: (v, a, at) => blend(paint.chest, paint.mark, at[2] > 0.41 && at[1] < 0.235 ? 1 : 0),
    hide: polish,
  });
  for (const side of [-1, 1]) {
    builder.ball([side * 0.082, 0.24, 0.402], [0.03, 0.062, 0.042], {
      sides: far ? 5 : 9,
      rings: far ? 3 : 6,
      tilt: 0.25,
      color: paint.eye,
      hide: [1, 0, HIDE.chitin, 0.85],
    });
    chain(
      builder,
      [
        [side * 0.025, 0.25, 0.445],
        [side * 0.055, 0.31, 0.5],
        [side * 0.09, 0.3, 0.56],
        [side * 0.12, 0.25, 0.64],
      ],
      [0.009, 0.009, 0.011, 0.007],
      { sides: far ? 3 : 6, steps: far ? 1 : 3, color: paint.chest },
    );
    if (!far)
      chain(
        builder,
        [
          [side * 0.045, 0.165, 0.42],
          [side * 0.035, 0.14, 0.45],
          [side * 0.004, 0.135, 0.455],
        ],
        [0.018, 0.015, 0.004],
        { color: paint.mark },
      );
  }
  if (!far) pelt(builder, [0, 0.245, 0.19], [0.11, 0.1, 0.13], { count: 40, length: 0.035, color: shade(paint.mark, 0.5), back: 0.3 });
  const [fore, hind] = FLIERS.wasp.beat.hinges,
    sheet = { veins: VEINS.cells, stops: 0.11, color: (u, v) => shade(paint.wing, 1 - 0.25 * sstep(0.85, 1, u)) };
  wings(
    builder,
    fore,
    [
      [0, 0],
      [0.3, 0.035],
      [0.62, 0.02],
      [0.84, -0.05],
      [0.9, -0.12],
    ],
    [
      [0, -0.02],
      [0.2, -0.075],
      [0.5, -0.17],
      [0.76, -0.2],
      [0.9, -0.12],
    ],
    { ...sheet, across: far ? 1 : 5, along: far ? 2 : 10, limb: 1, again: far ? 0 : 2 },
  );
  wings(
    builder,
    hind,
    [
      [0, 0],
      [0.25, -0.02],
      [0.5, -0.07],
      [0.6, -0.13],
    ],
    [
      [0, -0.03],
      [0.14, -0.12],
      [0.36, -0.18],
      [0.6, -0.13],
    ],
    { ...sheet, across: far ? 1 : 4, along: far ? 2 : 8, limb: 2, again: far ? 0 : 2 },
  );
  walkingLegs(builder, FLIERS.wasp.legs, legLook(far, paint.leg, 0.95, 3, shade(paint.leg, 0.6)));
  return builder.parts({ skinned: false, limbs: true });
}

/**
 * A dragonfly, one length long, its four wings held out.
 *
 * @param {{ far?: boolean, colours?: object }} [o] As {@link flyBody}'s.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function dragonflyBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = coloured(FLIERS.dragonfly, colours),
    sides = far ? 5 : 14,
    steps = far ? 1 : 3,
    polish = [110, 0.5, HIDE.chitin, 0.7];
  // the chest leans back under its wings, striped on its flanks
  builder.loft(
    [
      [0, 0.18, 0.415, 0.02, 0.02, 0.02],
      [0, 0.18, 0.39, 0.036, 0.034, 0.034],
      [0, 0.178, 0.345, 0.052, 0.05, 0.062],
      [0, 0.178, 0.285, 0.054, 0.05, 0.064],
      [0, 0.182, 0.225, 0.036, 0.034, 0.04],
      [0, 0.186, 0.195, 0.02, 0.02, 0.02],
    ],
    {
      sides,
      steps,
      hide: () => [120, 0.7, HIDE.chitin, 0.4],
      color: (u, a, at) =>
        blend(paint.chest, paint.mark, 0.85 * sstep(0.45, 0.8, Math.sin(at[2] * 105 + at[1] * 60)) * sstep(0.2, 0.17, at[1])),
    },
  );
  // ten rings, swollen at the root, waisted, a little club at the end, dark at each joint and down the back
  const ring = 0.068;
  builder.loft(
    [
      [0, 0.186, 0.2, 0.022, 0.022, 0.022],
      [0, 0.187, 0.15, 0.033, 0.031, 0.032],
      [0, 0.187, 0.09, 0.02, 0.02, 0.02],
      [0, 0.185, -0.1, 0.02, 0.02, 0.019],
      [0, 0.18, -0.3, 0.023, 0.022, 0.02],
      [0, 0.177, -0.4, 0.027, 0.023, 0.02],
      [0, 0.175, -0.47, 0.012, 0.012, 0.012],
    ],
    {
      sides: far ? 4 : 10,
      steps: far ? 1 : 6,
      hide: () => polish,
      color: (u, a, at) => {
        const k = ((0.2 - at[2]) / ring) % 1;
        return blend(
          paint.belly,
          paint.mark,
          Math.max(sstep(0.8, 0.95, k), 0.75 * sstep(0.007, 0.002, Math.abs(at[0])) * sstep(0.185, 0.195, at[1])),
        );
      },
    },
  );
  if (!far) for (const s of [-1, 1]) builder.bristle([s * 0.006, 0.176, -0.465], [s * 0.014, 0.172, -0.51], 0.004, paint.mark);
  // the face, and two eyes that meet over it
  builder.ball([0, 0.168, 0.435], [0.045, 0.036, 0.034], {
    sides: far ? 5 : 10,
    rings: far ? 3 : 6,
    color: blend(paint.chest, [0.7, 0.66, 0.4], 0.5),
    hide: polish,
  });
  for (const side of [-1, 1])
    if (far)
      builder.ball([side * 0.034, 0.192, 0.425], [0.04, 0.044, 0.042], {
        sides: 5,
        rings: 3,
        color: paint.eye,
        hide: [1, 0, HIDE.chitin, 0.9],
      });
    else
      builder.eye({
        at: [side * 0.033, 0.192, 0.424],
        r: 0.045,
        face: [side * 0.72, 0.42, 0.55],
        iris: paint.eye,
        pupil: PUPIL.facets,
        disc: 1,
        rings: 8,
        sides: 14,
      });
  const [fore, hind] = FLIERS.dragonfly.beat.hinges,
    stigma = (u, v) => v < 0.22 && u > 0.81 && u < 0.92,
    sheet = {
      veins: VEINS.net,
      stops: (u, v) => (stigma(u, v) ? 0.96 : 0.06),
      arch: 0.008,
      // the dark cell (pterostigma) on the fore edge near the tip stays solid while the netted membrane stays clear in full sun
      color: (u, v) => blend(shade(paint.wing, 1 - 0.2 * sstep(0.05, 0, u)), paint.spot, stigma(u, v) ? 0.95 : 0),
    };
  wings(
    builder,
    fore,
    [
      [0, 0],
      [0.2, 0.012],
      [0.42, 0.006],
      [0.58, -0.018],
      [0.63, -0.055],
    ],
    [
      [0, -0.02],
      [0.12, -0.07],
      [0.34, -0.105],
      [0.54, -0.105],
      [0.63, -0.055],
    ],
    { ...sheet, across: far ? 1 : 6, along: far ? 2 : 14, limb: 1 },
  );
  wings(
    builder,
    hind,
    [
      [0, 0],
      [0.2, 0.004],
      [0.4, -0.01],
      [0.56, -0.036],
      [0.6, -0.07],
    ],
    [
      [0, -0.03],
      [0.06, -0.115],
      [0.24, -0.155],
      [0.5, -0.125],
      [0.6, -0.07],
    ],
    { ...sheet, across: far ? 1 : 6, along: far ? 2 : 14, limb: 2 },
  );
  walkingLegs(builder, FLIERS.dragonfly.legs, legLook(far, paint.leg, 0.45, 4, paint.mark));
  return builder.parts({ skinned: false, limbs: true });
}

/** The body of each kind of `FLIERS`, near or `far`. */
export const FLIER_BODIES = { fly: flyBody, wasp: waspBody, moth: mothBody, butterfly: butterflyBody, dragonfly: dragonflyBody };
