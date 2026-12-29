/**
 * A wall lizard, one long from the end of its tail (z = -0.66) to its snout (z = 0.34): a flattened body in small round scales, a wedge of
 * a head under large plates, a whip of a tail in rings, nearly twice the body's length, and sprawling legs with long thin toes.
 * Proportions (a body of 6 to 7 cm, a tail 1.7 times it) are estimated from photographs.
 *
 * ```js
 * const near = geometryOf(lizardBody()),
 *   far = geometryOf(lizardBody({ far: true, colours: { back: 0x4f5a34 } }));
 * ```
 *
 * @level part
 * @need a small lizard on a wall or a stone
 * @module
 */

import { unit } from '../../math/numbers/vectors.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { legsOf } from './arthropod-parts.js';
import { C } from '../builder/primitives.js';

/** The four legs of a lizard: where each stands, reaches and steps, in the body's own lengths. */
export const LIZARD_LEGS = legsOf(
  [
    [0.03, 0.03, 0.212, 74, 0.09, 0.44, 0.045, 0.72, 0.014],
    [0.024, 0.03, -0.005, 82, 0.118, 0.46, 0.05, 0.74, 0.015],
  ],
  0,
);
/** A trot: each foreleg with the hind leg across from it, the body and the tail winding with them. */
export const LIZARD_GAIT = { legs: LIZARD_LEGS, stride: 0.15, duty: 0.55, lift: 0.018, bob: 0.002, sway: 0.06, curl: 0.55 };
/** sRGB hex, which a world may give its own of. */
export const LIZARD_COLOURS = { back: 0x6e5f3c, mark: 0x2e2818, flank: 0x8b7a50, belly: 0xc4b48c, eye: 0x6b4a1e };

/** @param {{ far?: boolean, colours?: object }} [o] @returns {object} Arrays for `geometryOf`, with `aLimb`. */
export function lizardBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...LIZARD_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    body = [
      // z, middle's height, half-width, up, down
      [-0.66, 0.006, 0.0012, 0.0012, 0.0012],
      [-0.52, 0.008, 0.0045, 0.0045, 0.0045],
      [-0.34, 0.012, 0.01, 0.01, 0.009],
      [-0.18, 0.018, 0.0155, 0.016, 0.014],
      [-0.07, 0.024, 0.022, 0.021, 0.018],
      [-0.02, 0.027, 0.029, 0.023, 0.02],
      [0.06, 0.029, 0.041, 0.024, 0.022],
      [0.14, 0.03, 0.043, 0.024, 0.022],
      [0.205, 0.032, 0.034, 0.023, 0.02],
      [0.24, 0.036, 0.0265, 0.021, 0.018],
      [0.268, 0.038, 0.032, 0.0225, 0.0185],
      [0.295, 0.038, 0.029, 0.0205, 0.0155],
      [0.32, 0.036, 0.0185, 0.013, 0.0105],
      [0.335, 0.0345, 0.0095, 0.0075, 0.0065],
      [0.34, 0.034, 0.002, 0.002, 0.002],
    ];
  const coat = (a, z) => {
    const v = Math.sin(a * Math.PI * 2),
      side = Math.abs(a - 0.25) * 4,
      net = mottle(z * 44, a * 11, 2) * 0.6 + mottle(z * 88, a * 23, 8) * 0.4;
    let col = blend(paint.back, paint.flank, sstep(0.25, 0.8, side));
    // a broken dark line down the back, and a net of dark on the flanks between two pale lines
    col = blend(
      col,
      paint.mark,
      0.85 *
        Math.max(sstep(0.1, 0.03, side) * sstep(0.36, 0.5, net), sstep(0.44, 0.56, net) * sstep(0.4, 0.6, side) * sstep(1.25, 1, side)),
    );
    col = blend(col, shade(paint.flank, 1.5), 0.5 * sstep(0.07, 0.02, Math.abs(side - 0.46)));
    if (z > 0.27) col = blend(col, shade(paint.back, 0.85), 0.6);
    return blend(col, paint.belly, sstep(-0.25, -0.6, v));
  };
  builder.loft(
    body.map(([z, y, w, up, down]) => [0, y, z, w, up, down]),
    {
      sides: far ? 6 : 18,
      steps: far ? 1 : 8,
      square: 2.2,
      color: (u, a, at) => coat(a, at[2]),
      hide: (u, a, at) => {
        const z = at[2],
          s = 0.34 - z;
        if (z > 0.262) return [a * 8, s * 70, HIDE.scales, 0.45];
        return [a * 32, s * 125, HIDE.scales, 0.35];
      },
    },
  );
  const skin = [260, 0.7, HIDE.grains, 0.35];
  LIZARD_LEGS.forEach((leg, i) => {
    const points = [leg.hip, leg.knee, leg.ankle, leg.toe],
      hind = leg.pair === 1,
      radii = hind
        ? [
            [0.011, 0.0155, 0.0095],
            [0.01, 0.0105, 0.006],
            [0.0062, 0.006, 0.0045],
          ]
        : [
            [0.0105, 0.0115, 0.0085],
            [0.0085, 0.0085, 0.0055],
            [0.0056, 0.0056, 0.0042],
          ];
    for (let k = 0; k < 3; k++) {
      const [from, to] = [points[k], points[k + 1]],
        at = u => from.map((v, q) => lerp(v, to[q], u));
      builder.loft(
        [
          [...at(-0.06), radii[k][0] * 0.6],
          [...at(0.04), radii[k][0]],
          [...at(0.4), radii[k][1]],
          [...at(0.94), radii[k][2]],
          [...at(1.05), radii[k][2] * 0.6],
        ].map(s => [...s, s[3], s[3]]),
        {
          sides: far ? 4 : 8,
          steps: far ? 1 : 2,
          limb: i * 4 + k + 1,
          hide: () => skin,
          color: (u, a, at2) =>
            blend(blend(paint.flank, paint.back, 0.5), paint.mark, 0.7 * sstep(0.55, 0.66, mottle(at2[0] * 90, at2[1] * 90, at2[2] * 90))),
        },
      );
    }
    // the toes: five widely splayed digits radiating from a small sole pad, the fourth hind toe longest, thick enough to read at 3 m
    const [x, , z] = leg.toe,
      out = Math.atan2(leg.toe[0] - leg.ankle[0], leg.toe[2] - leg.ankle[2]),
      lengths = hind ? [0.036, 0.052, 0.07, 0.086, 0.054] : [0.03, 0.044, 0.054, 0.048, 0.035],
      spread = hind ? [-1.05, -0.5, 0.02, 0.54, 1.25] : [-1.1, -0.54, 0.0, 0.56, 1.15];
    if (!far)
      builder.ball([x, 0.006, z], [0.009, 0.005, 0.009], {
        sides: 6,
        rings: 3,
        limb: i * 4 + 3,
        color: blend(paint.flank, paint.back, 0.5),
        hide: skin,
      });
    for (let t = 0; t < 5; t++) {
      const a = out + leg.side * spread[t] * (hind ? 1 : -1),
        l = lengths[t],
        tip = (share, y) => [x + Math.sin(a) * l * share, y, z + Math.cos(a) * l * share];
      builder.loft(
        [
          [...tip(-0.04, 0.0065), 0.0062],
          [...tip(0.45, 0.0085), 0.0044],
          [...tip(0.88, 0.004), 0.0034],
          [...tip(1.08, 0.001), 0.0011],
        ].map(s => [...s, s[3], s[3]]),
        {
          sides: far ? 3 : 5,
          steps: 1,
          limb: i * 4 + 3,
          hide: () => skin,
          color: u => {
            const band = 0.28 * sstep(0.3, 0.7, Math.sin(u * 18 + t * 1.4));
            return blend(blend(paint.flank, paint.mark, band), paint.mark, clamp(u * 1.5 - 0.65, 0, 1));
          },
        },
      );
    }
  });
  if (!far)
    for (const side of [-1, 1]) {
      builder.eye({
        at: [side * 0.0245, 0.0455, 0.293],
        r: 0.0068,
        face: unit([side, 0.25, 0.3]),
        iris: paint.eye,
        pupil: PUPIL.round,
        disc: 1.1,
        rings: 4,
        sides: 10,
      });
      // the ear behind the jaw's corner
      builder.ball([side * 0.0298, 0.036, 0.262], [0.0035, 0.0062, 0.0042], {
        sides: 7,
        rings: 4,
        color: shade(paint.mark, 0.7),
        hide: [1, 0, HIDE.slick, 0.3],
      });
    }
  return builder.parts({ skinned: false, limbs: true });
}
