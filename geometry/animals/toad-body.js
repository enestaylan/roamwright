/**
 * A toad, one long from its snout to its vent, sitting: a broad flabby body, a blunt wide head with the eyes high on it and the long
 * glands behind them, short arms turned in and long legs folded at its sides, warted all over. Legs and toes are laid on after, for they move far from where they are folded.
 * Proportions are estimated from photographs of the common toad.
 *
 * ```js
 * const [far, near] = toadAtOnce(toadColours({ c1: 0x5a5030, c2: 0xb0a070 }));
 * const shape = geometryOf(near);
 * ```
 *
 * @level whole
 * @need a toad that sits, in colours of my own
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createBodyStore } from './creature-body.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { C } from '../builder/primitives.js';

const BONES = ['body', 'head', 'throat', 'armR', 'handR', 'thighR', 'shinR', 'footR', 'armL', 'handL', 'thighL', 'shinL', 'footL'],
  BONE = Object.fromEntries(BONES.map((n, i) => [n, i])),
  PAIRED = 3,
  SIDE = 5;
const mirror = b => (b < PAIRED ? b : b < PAIRED + SIDE ? b + SIDE : b - SIDE);

const SHOULDER = [0.17, 0.2, 0.13],
  ELBOW = [0.32, 0.15, 0.1],
  WRIST = [0.27, 0.035, 0.25],
  HIP = [0.12, 0.17, -0.34],
  KNEE = [0.355, 0.175, -0.05],
  HEEL = [0.3, 0.035, -0.37],
  BALL = [0.415, 0.02, -0.12];

/**
 * Its joints at rest, for `createJointedFigure`.
 *
 * @returns {object} The joints by name.
 */
export function toadJoints() {
  const right = {
      arm: [SHOULDER, 'body'],
      hand: [ELBOW, 'arm'],
      thigh: [HIP, 'body'],
      shin: [KNEE, 'thigh'],
      foot: [HEEL, 'shin'],
    },
    joints = { body: [[0, 0.17, -0.25], null], head: [[0, 0.24, 0.16], 'body'], throat: [[0, 0.17, 0.2], 'body'] };
  for (const side of ['R', 'L'])
    for (const [name, [[x, y, z], parent]] of Object.entries(right))
      joints[name + side] = [[side === 'R' ? x : -x, y, z], parent === 'body' ? parent : parent + side];
  return joints;
}

const EYE = { at: [0.108, 0.335, 0.29], r: 0.042 };
function toadPlan() {
  const parts = [
    {
      // the trunk, from the vent up to the snout: it sits with its chest raised
      loft: [
        [0.1, -0.5, 0.03, 0.04, 0.05],
        [0.115, -0.44, 0.085, 0.09, 0.14],
        [0.15, -0.3, 0.13, 0.135, 0.225],
        [0.18, -0.12, 0.155, 0.155, 0.265, 2.2, 2.2],
        [0.21, 0.05, 0.145, 0.14, 0.24, 2.2, 2.2],
        [0.235, 0.17, 0.115, 0.105, 0.2],
      ],
      k: 0.05,
      bone: BONE.body,
    },
    {
      loft: [
        [0.235, 0.12, 0.09, 0.09, 0.17],
        [0.25, 0.22, 0.098, 0.082, 0.19, 2.4, 2.2],
        [0.25, 0.33, 0.082, 0.07, 0.172, 2.4, 2.3],
        [0.242, 0.42, 0.058, 0.055, 0.128, 2.3, 2.3],
        [0.235, 0.475, 0.032, 0.036, 0.072],
        [0.232, 0.495, 0.012, 0.016, 0.03],
      ],
      k: 0.05,
      bone: BONE.head,
    },
    { ball: [0, 0.175, 0.27], r: [0.115, 0.045, 0.12], k: 0.05, bone: BONE.throat },
    // the domes of the eyes and the ridges before them, the long glands behind
    { ball: [EYE.at[0] - 0.012, EYE.at[1] - 0.005, EYE.at[2] - 0.004], r: [0.059, 0.056, 0.064], k: 0.026, bone: BONE.head },
    {
      muscle: [
        [0.13, 0.32, 0.2, 0.022],
        [0.155, 0.31, 0.12, 0.036],
        [0.17, 0.285, 0.02, 0.03],
      ],
      k: 0.03,
      bone: BONE.body,
    },
    // arms
    {
      muscle: [
        [...SHOULDER, 0.066],
        [0.25, 0.18, 0.115, 0.058],
        [...ELBOW, 0.046],
      ],
      k: 0.045,
      bone: [BONE.armR, BONE.armR, BONE.handR],
    },
    {
      muscle: [
        [...ELBOW, 0.046],
        [0.31, 0.095, 0.18, 0.05],
        [...WRIST, 0.03],
      ],
      k: 0.02,
      bone: BONE.handR,
    },
    { ball: [WRIST[0] - 0.012, 0.024, WRIST[2] + 0.035], r: [0.042, 0.022, 0.045], k: 0.02, bone: BONE.handR },
    // the eye stands in its cup, the nostrils near the end of the snout
    { ball: EYE.at, r: [EYE.r * 1.1, EYE.r * 0.78, EYE.r * 1.0], cut: true, k: 0.01 },
    { ball: [0.04, 0.262, 0.468], r: [0.007, 0.007, 0.007], cut: true, k: 0.006 },
  ];
  // the line of the wide mouth, all round the snout
  parts.push({
    muscle: [
      [0, 0.219, 0.505, 0.006],
      [0.07, 0.217, 0.476, 0.006],
      [0.125, 0.215, 0.41, 0.006],
      [0.165, 0.21, 0.32, 0.006],
      [0.185, 0.196, 0.23, 0.005],
    ],
    cut: true,
    k: 0.006,
  });
  // warts: the great ones truly stand out of its back and sides
  for (let i = 0; i < 46; i++) {
    const a = 0.12 + 1.15 * ((i * 0.618) % 1),
      z = lerp(-0.42, 0.1, (i * 0.381) % 1),
      w = lerp(0.18, 0.25, sstep(-0.45, -0.1, z)) + (z > -0.1 ? -0.02 : 0),
      size = 0.008 + 0.011 * ((i * 0.27) % 1),
      mid = lerp(0.12, 0.225, (z + 0.45) / 0.55);
    parts.push({ swell: [Math.sin(a) * w * 1.02, mid + Math.cos(a) * 0.145, z], r: [size * 2.6, size * 2.6, size * 2.6], by: size });
  }
  return {
    field: createCreatureField(parts, { axes: 3 }),
    landmarks: { eye: EYE.at },
    bones: BONES.length,
    mirror,
    spacing: { x: () => 0.0115, y: () => 0.0115, z: z => (z > 0.18 ? 0.0095 : 0.0125) },
    supple: () => 0.02,
    fine: (x, y, z) => (z > 0.18 ? 0.002 : 0.0035),
    care: (x, y, z) => Math.max(z > 0.15 ? 3 : 1, 40 * sstep(0.1, 0.05, Math.hypot(x - EYE.at[0], y - EYE.at[1], z - EYE.at[2]))),
  };
}
const bodyOf = createBodyStore({ plan: toadPlan, key: () => 'toad', triangles: [900, 5000, 13000], coarse: [1.5, 1] });

/** sRGB hex, which a world may give its own of. */
export const TOAD_COLOURS = { back: 0x6b5a3a, belly: 0xb9ab86, mark: 0x3a2f1e, iris: 0x8a5f28 };

/**
 * The work of making a toad: its far and its near skin, as arrays for `geometryOf`.
 *
 * @param {object} [colours] sRGB hex `back`, `belly`, `mark` and `iris`, over `TOAD_COLOURS`.
 * @returns {Generator<void, object[]>} Its value at the end: the two skins.
 */
export function* toadWork(colours) {
  const paint = Object.fromEntries(Object.entries({ ...TOAD_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    out = [];
  for (const level of [0, 2]) {
    const body = bodyOf({}),
      skin = yield* body.skin(level),
      builder = new HideBuilder(),
      far = level === 0;
    const coat = (x, y, z, nx, ny, nz, open) => {
      const over = sstep(-0.35, 0.35, ny + 0.9 * (y - 0.19)),
        blot = mottle(x * 9 + 3, y * 9, z * 9) * 0.6 + mottle(x * 21, y * 21, z * 21 + 7) * 0.4,
        line = sstep(0.016, 0.006, Math.abs(x)) * sstep(0.2, 0.26, y);
      let col = blend(shade(paint.back, 0.85 + 0.4 * mottle(x * 40, y * 40, z * 40)), paint.mark, 0.8 * sstep(0.52, 0.66, blot));
      col = blend(col, shade(paint.back, 1.45), 0.4 * sstep(0.4, 0.28, blot) + 0.35 * line);
      col = blend(shade(paint.belly, 0.8 + 0.35 * mottle(x * 30, y * 30, z * 30)), col, over);
      return { color: shade(col, 0.35 + 0.65 * clamp(open * 1.2, 0, 1)), hide: [lerp(46, 30, over), lerp(0.45, 1, over), HIDE.warts, 0.3] };
    };
    builder.sculpted(skin, coat);
    yield;
    for (const side of [1, -1]) {
      const sideOffset = side > 0 ? 0 : SIDE,
        [ex, ey, ez] = body.landmarks.eye;
      builder.eye({
        at: [ex * side, ey, ez],
        r: EYE.r * 0.97,
        face: unit([side * 0.92, 0.2, 0.42]),
        iris: paint.iris,
        pupil: PUPIL.level,
        sides: far ? 8 : 18,
        rings: far ? 2 : 7,
        disc: 1.12,
        bones: [BONE.head, 0, 1],
      });
      const toe = (from, way, length, thick, bone) => {
        const to = [from[0] + way[0] * length, 0.008, from[2] + way[1] * length],
          mid = [from[0] + way[0] * length * 0.5, 0.02, from[2] + way[1] * length * 0.5];
        builder.loft(
          [
            [...from, thick * 1.2],
            [...mid, thick],
            [to[0], to[1] + thick * 0.3, to[2], thick * 0.95],
            [to[0] + way[0] * 0.01, 0.006, to[2] + way[1] * 0.01, thick * 0.3],
          ].map(r => [r[0] * side, r[1], r[2], r[3], r[3], r[3] * 0.8]),
          {
            sides: far ? 4 : 7,
            steps: far ? 1 : 3,
            color: u => blend(shade(paint.back, 0.9), shade(paint.belly, 0.75), u),
            hide: () => [70, 0.5, HIDE.warts, 0.35],
            bones: () => [bone, 0, 1],
          },
        );
      };
      // the legs lie folded against its sides, a skin of their own: thigh, shin and the long foot
      for (const [bone, path] of [
        [
          BONE.thighR,
          [
            [HIP, 0.06],
            [[0.15, 0.17, -0.31], 0.094],
            [[0.25, 0.18, -0.19], 0.097],
            [[0.335, 0.177, -0.075], 0.062],
            [KNEE, 0.03],
          ],
        ],
        [
          BONE.shinR,
          [
            [[KNEE[0] - 0.004, KNEE[1] + 0.006, KNEE[2] + 0.018], 0.024],
            [[0.356, 0.165, -0.075], 0.05],
            [[0.362, 0.115, -0.18], 0.062],
            [[0.32, 0.06, -0.32], 0.04],
            [HEEL, 0.026],
          ],
        ],
        [
          BONE.footR,
          [
            [[HEEL[0], HEEL[1] - 0.004, HEEL[2] - 0.018], 0.018],
            [[0.31, 0.032, -0.34], 0.033],
            [[0.355, 0.028, -0.24], 0.031],
            [BALL, 0.036],
            [[0.425, 0.018, -0.09], 0.02],
          ],
        ],
      ])
        builder.loft(
          path.map(([[x, y, z], r]) => [x * side, y, z, r, r, Math.min(r, y - 0.002)]),
          {
            sides: far ? 10 : 14,
            steps: far ? 1 : 4,
            color: (u, a, at, n) => coat(at[0], at[1], at[2], n[0], n[1], n[2], 0.9).color,
            hide: (u, a, at) => coat(at[0], at[1], at[2], 0, 0.6, 0, 1).hide,
            bones: () => [bone + sideOffset, 0, 1],
          },
        );
      const palm = [WRIST[0] - 0.012, 0.022, WRIST[2] + 0.05];
      for (const [a, l] of [
        [-1.25, 0.075],
        [-0.62, 0.105],
        [0, 0.115],
        [0.62, 0.095],
      ])
        toe(palm, [Math.sin(a - 0.15), Math.cos(a - 0.15)], l, 0.0135, BONE.handR + sideOffset);
      const spread = [
        [-0.95, 0.07],
        [-0.55, 0.115],
        [-0.18, 0.165],
        [0.18, 0.205],
        [0.6, 0.15],
      ];
      for (const [a, l] of spread)
        toe([BALL[0], 0.02, BALL[2]], [Math.sin(a + 0.25), Math.cos(a + 0.25)], l, 0.0125, BONE.footR + sideOffset);
      if (!far) {
        // the web between the hind toes
        const tip = ([a, l], share) => [(BALL[0] + Math.sin(a + 0.25) * l * share) * side, 0.012, BALL[2] + Math.cos(a + 0.25) * l * share];
        builder.grid([[0.05, 0.45, 0.8].map(k => tip(spread[0], k)), ...spread.slice(1).map(t => [0.05, 0.4, 0.66].map(k => tip(t, k)))], {
          flip: side < 0,
          color: () => shade(paint.back, 0.7),
          hide: () => [40, 0.3, HIDE.slick, 0.5],
          bones: () => [BONE.footR + sideOffset, 0, 1],
        });
      }
    }
    out.push(builder.parts());
    yield;
  }
  return out;
}
/**
 * `toadWork` done at once: its far skin, then its near one.
 *
 * @param {object} [colours] As {@link toadWork}'s.
 */
export const toadAtOnce = colours => atOnce(toadWork(colours));

/**
 * A look's two colours as a toad's.
 *
 * @param {object} look
 * @param {number} [look.c1] The back's colour (sRGB hex).
 * @param {number} [look.c2] The belly's.
 * @returns {object} The colours, for {@link toadWork}.
 */
export const toadColours = ({ c1, c2 }) => ({ ...(c1 !== undefined && { back: c1 }), ...(c2 !== undefined && { belly: c2 }) });
