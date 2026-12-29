/**
 * A shore crab: a shell one wide with teeth along its fore edge, eyes on stalks, two claws folded before it and four pairs of legs. It
 * runs to its side, so its side is what heads to +z and its face looks to +x. Proportions are estimated from photographs of Carcinus.
 *
 * ```js
 * const near = geometryOf(crabBody());
 * const far = geometryOf(crabBody({ far: true, colours: { shell: 0x8a4a2a } }));
 * ```
 *
 * @level part
 * @need crabs that run sideways on a beach
 * @module
 */

import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { chain, legsOf, walkingLegs } from './arthropod-parts.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

const swap = ([x, y, z]) => [z, y, x];
/** The walking legs, high at the knee, out to both sides; the pair before the last is the longest. */
export const CRAB_LEGS = legsOf(
  [
    [0.33, 0.15, 0.16, 62, 0.56, 0.45, 0.33, 0.78, 0.19],
    [0.36, 0.15, 0.03, 82, 0.64, 0.45, 0.36, 0.78, 0.2],
    [0.35, 0.15, -0.1, 102, 0.62, 0.45, 0.35, 0.78, 0.2],
    [0.3, 0.15, -0.21, 126, 0.52, 0.45, 0.29, 0.78, 0.16],
  ],
  0.06,
).map(leg => ({ ...leg, hip: swap(leg.hip), knee: swap(leg.knee), ankle: swap(leg.ankle), toe: swap(leg.toe) }));
/** How it runs, its claws swaying before it. */
export const CRAB_GAIT = {
  legs: CRAB_LEGS,
  stride: 0.52,
  duty: 0.6,
  lift: 0.07,
  bob: 0.012,
  parts: [
    { at: [0.2, 0.14, 0.3], swing: 0.16 },
    { at: [0.2, 0.14, -0.3], swing: 0.16 },
  ],
};
/** sRGB hex, which a world may give its own of. */
export const CRAB_COLOURS = { shell: 0x4d5438, mark: 0x23291c, belly: 0xb9ab7e, leg: 0x5d5a3a, tip: 0x8d5a34, claw: 0x5a5a3b };

// A point of the shell's underside before the mouth: `t` radians under its rim (0 the rim, a quarter turn straight below), `z` aside, `out` off it.
function underShell(t, z, out) {
  const wide = 0.36 - 0.77 * z * z, // the loft's own middle stations
    deep = 0.105 - 0.154 * z * z,
    cs = Math.cos(t),
    sn = Math.sin(t),
    k = 1 / (cs ** 2.2 + sn ** 2.2) ** (1 / 2.2),
    n = [cs / wide, -sn / deep],
    l = Math.hypot(...n);
  return [0.01 + cs * k * wide + (n[0] / l) * out, 0.18 - sn * k * deep + (n[1] / l) * out, z];
}

/**
 * What closes a crab's mouth on the side `side`, laid on the curve of the shell's underside: the long lower plate and the short upper one of
 * its outer jaw, each a low swell sunk at its edges so that only the seams between them show, the narrow rod beside them, the feeler folded over the
 * upper plate, and the raised brow and cheek they shut against.
 */
function mouthPlates(builder, side, colours) {
  const pale = shade(colours.belly, 1.06),
    seam = blend(shade(colours.belly, 0.5), colours.mark, 0.45),
    hide = [70, 0.5, HIDE.chitin, 0.72],
    swell = v => 1 - Math.abs(2 * v - 1) ** 5,
    plate = (t0, t1, z0, z1, high, rows, across) =>
      builder.grid(
        Array.from({ length: rows + 1 }, (_, r) =>
          Array.from({ length: across + 1 }, (_, q) => {
            const v = r / rows,
              u = q / across,
              // the corners are round: the plate narrows towards its two ends
              narrow = 0.5 + (u - 0.5) * (1 - 0.2 * Math.abs(2 * v - 1) ** 4),
              bow = 0.03 * (4 * u * (1 - u)) * (v - 0.5);
            return underShell(lerp(t0, t1, v) + bow, side * lerp(z0, z1, narrow), high * swell(u) * swell(v) - 0.0025);
          }),
        ),
        {
          flip: side > 0,
          color: (r, q, [x, y, z]) => {
            const edge = 1 - swell(q / across) * swell(r / rows);
            return blend(shade(pale, 0.9 + 0.2 * mottle(x * 60, y * 60, z * 60)), seam, 0.85 * edge);
          },
          hide: () => hide,
        },
      ),
    at = (t, z, out) => underShell(t, side * z, out);
  plate(0.21, 0.49, 0.001, 0.06, 0.011, 6, 6);
  plate(0.48, 0.98, 0.001, 0.054, 0.012, 6, 6);
  plate(0.24, 0.94, 0.057, 0.072, 0.009, 6, 3);
  chain(builder, [at(0.33, 0.052, 0.009), at(0.25, 0.034, 0.011), at(0.36, 0.014, 0.011)], [0.0045, 0.0052, 0.002], {
    sides: 5,
    color: blend(colours.belly, colours.tip, 0.35),
    hide,
  });
  chain(
    builder,
    [at(0.15, 0, 0.001), at(0.15, 0.045, 0.001), at(0.2, 0.077, 0.001), at(0.5, 0.082, 0), at(0.95, 0.07, -0.002)],
    [0.0085, 0.0085, 0.008, 0.007, 0.005],
    { sides: 6, color: (u, a, p) => shade(blend(colours.belly, colours.shell, 0.55 * sstep(0.12, 0.165, p[1])), 0.92), hide },
  );
}

// A claw: arm, wrist, the swollen palm, a finger that is fixed and one that opens.
function crabClaw(side, paint, far, builder) {
  const limb = side > 0 ? -1 : -2,
    way = { limb, color: paint.claw, sides: far ? 4 : 10, steps: far ? 1 : 3 };
  chain(
    builder,
    [
      [0.19, 0.135, side * 0.31],
      [0.3, 0.16, side * 0.4],
      [0.4, 0.17, side * 0.43],
    ],
    [0.035, 0.055, 0.045],
    way,
  );
  chain(
    builder,
    [
      [0.39, 0.17, side * 0.44],
      [0.47, 0.16, side * 0.38],
      [0.52, 0.14, side * 0.27],
      [0.525, 0.12, side * 0.19],
    ],
    [0.045, 0.075, 0.078, 0.042],
    way,
  );
  for (const [up, bend, radius] of [
    [0.155, 0.045, 0.026],
    [0.1, -0.012, 0.03],
  ])
    chain(
      builder,
      [
        [0.522, up, side * 0.21],
        [0.522, up + bend * 0.7, side * 0.13],
        [0.508, up - bend * 0.35, side * 0.045],
      ],
      [radius, radius * 0.8, radius * 0.06],
      { ...way, color: blend(paint.claw, paint.tip, 0.6) },
    );
}

// One side of the face: the teeth along the fore edge, the eye on its stalk, the feeler and the plates of the mouth.
function crabFace(builder, side, paint) {
  // five teeth along each fore edge
  for (const [x, z, long] of [
    [0.33, 0.21, 0.035],
    [0.3, 0.27, 0.04],
    [0.255, 0.335, 0.042],
    [0.205, 0.4, 0.042],
    [0.135, 0.465, 0.045],
  ])
    builder.bristle([x - 0.015, 0.175, side * (z - 0.015)], [x + long, 0.178, side * (z + long * 0.7)], 0.017, shade(paint.shell, 1.15));
  chain(
    builder,
    [
      [0.31, 0.19, side * 0.15],
      [0.36, 0.215, side * 0.158],
      [0.385, 0.235, side * 0.162],
    ],
    [0.018, 0.017, 0.0265],
    { color: paint.leg, sides: 9 },
  );
  builder.eye({
    at: [0.392, 0.243, side * 0.163],
    r: 0.026,
    face: [0.8, 0.4, side * 0.3],
    iris: [0.02, 0.016, 0.012],
    pupil: PUPIL.facets,
    disc: 1,
    rings: 5,
    sides: 13,
  });
  chain(
    builder,
    [
      [0.35, 0.18, side * 0.05],
      [0.4, 0.2, side * 0.06],
      [0.47, 0.21, side * 0.085],
    ],
    [0.008, 0.006, 0.003],
    { color: paint.tip },
  );
  mouthPlates(builder, side, paint);
}

/**
 * A crab on its eight legs with its pincers held before it, one length across, for a crowd that walks (`legsMotion` of
 * `rendering/bodies/crowd-motion.js`).
 *
 * @param {{ far?: boolean, colours?: object }} [o] `far`: in a few triangles. `colours`: sRGB hex over the kit's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function crabBody({ far = false, colours } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...CRAB_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    shell = [46, 0.9, HIDE.chitin, 0.7],
    steps = far ? 1 : 4;
  // the shell from side to side: broad before, narrow behind, domed, its floor pale
  builder.loft(
    [
      [0.1, 0.17, -0.5, 0.012, 0.01, 0.01],
      [0.085, 0.172, -0.44, 0.1, 0.045, 0.035],
      [0.04, 0.175, -0.34, 0.235, 0.09, 0.075],
      [0.015, 0.178, -0.18, 0.335, 0.125, 0.1],
      [0.01, 0.18, 0, 0.36, 0.14, 0.105],
      [0.015, 0.178, 0.18, 0.335, 0.125, 0.1],
      [0.04, 0.175, 0.34, 0.235, 0.09, 0.075],
      [0.085, 0.172, 0.44, 0.1, 0.045, 0.035],
      [0.1, 0.17, 0.5, 0.012, 0.01, 0.01],
    ],
    {
      sides: far ? 6 : 22,
      steps,
      square: 2.2,
      hide: () => shell,
      color: (u, a, [x, y, z]) => {
        // the furrow across the shell that marks its stomach off, and pale specks on its dark
        const furrow = sstep(0.03, 0.008, Math.abs(x + 0.03 + 0.5 * Math.abs(z) * Math.abs(z) - 0.05)) * sstep(0.3, 0.2, Math.abs(z)),
          blot = sstep(0.45, 0.75, mottle(x * 11 + 2, y * 6, Math.abs(z) * 11)),
          top = shade(blend(paint.shell, paint.mark, 0.65 * blot + 0.35 * furrow), 0.9 + 0.35 * mottle(x * 40, y * 40, z * 40));
        return blend(top, paint.belly, sstep(0.172, 0.15, y));
      },
    },
  );
  for (const side of [1, -1]) {
    if (!far) {
      crabFace(builder, side, paint);
    }
    crabClaw(side, paint, far, builder);
  }
  if (!far)
    // the three lobes between its eyes, low swells of the shell's own edge
    for (const z of [-0.058, 0, 0.058])
      builder.ball([z ? 0.345 : 0.352, 0.176, z], [0.03, 0.014, 0.03], {
        sides: 8,
        rings: 4,
        color: (v, a, [, y]) => blend(paint.shell, paint.belly, sstep(0.174, 0.166, y)),
        hide: shell,
      });
  walkingLegs(builder, CRAB_LEGS, {
    radii: [
      [0.03, 0.047, 0.032],
      [0.03, 0.036, 0.026],
      [0.022, 0.017, 0.003],
    ],
    sides: far ? 3 : 8,
    steps: far ? 1 : 3,
    pairs: [0.95, 1, 1, 0.9],
    hairs: far ? 0 : 5,
    hair: 0.03,
    hairColor: shade(paint.leg, 0.6),
    hide: [60, 0.7, HIDE.chitin, 0.65],
    color: (leg, k, u) =>
      k === 2
        ? blend(paint.leg, paint.tip, sstep(0.2, 0.9, u))
        : shade(paint.leg, 0.85 + 0.4 * sstep(0.5, 0.9, mottle(u * 9, k * 3, leg.phase * 7))),
  });
  return builder.parts({ skinned: false, limbs: true });
}
