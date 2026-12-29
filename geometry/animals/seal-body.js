/**
 * Seals and walruses at rest on a shore, one long from nose to the end of the body, belly on y = 0, head to +z: a heavy trunk that
 * spreads where it lies, a neck in folds, fore flippers laid out at its sides and the hind ones together behind. The whole is one skin
 * with wet and dry patches; tusks, lidded eyes (`socketEye`) and full-length curved whiskers are set in after. A walrus is 3.15 m
 * (bulls) or 2.77 m (cows) long at Foxe Basin (COSEWIC's report); the rest of the proportions are estimated from photographs.
 *
 * ```js
 * const [far, near] = sealAtOnce({ kind: 'walrus', lift: 0.1, tusks: 0.12 });
 * const shape = geometryOf(near);
 * ```
 *
 * @level whole
 * @need seals or walruses lying on a beach
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, minus, unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createBodyStore, squareTo } from './creature-body.js';
import { socketEye } from './creature-eye.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { C } from '../builder/primitives.js';

const CORNEA_HIDE = [0, 0, HIDE.eye, PUPIL.cornea],
  MARGIN_HIDE = [40, 0.25, HIDE.slick, 0.94];

/** The seals the kit knows, by name (`walrus` and its kin): the outline of each body, its flippers, its face and its colours. */
export const SEALS = {
  walrus: {
    // height of the middle, z, up, down, half-width, squareness above and below
    body: [
      [0.045, -0.5, 0.02, 0.03, 0.03],
      [0.06, -0.44, 0.05, 0.055, 0.07],
      [0.085, -0.32, 0.095, 0.085, 0.13, 2, 2.6],
      [0.11, -0.16, 0.13, 0.11, 0.18, 2, 2.8],
      [0.125, 0, 0.15, 0.125, 0.2, 2, 2.9],
      [0.135, 0.13, 0.16, 0.135, 0.195, 2, 2.8],
      [0.17, 0.24, 0.135, 0.15, 0.155, 2, 2.4],
      [0.205, 0.32, 0.1, 0.12, 0.115],
    ],
    head: [
      [0.2, 0.29, 0.09, 0.095, 0.1],
      [0.22, 0.36, 0.07, 0.075, 0.077],
      [0.22, 0.42, 0.055, 0.062, 0.064],
      [0.212, 0.465, 0.04, 0.045, 0.05],
      [0.208, 0.49, 0.02, 0.025, 0.03],
    ],
    pads: { at: [0.032, 0.196, 0.468], r: [0.036, 0.034, 0.036] },
    neck: 0.3,
    eye: {
      at: [0.053, 0.248, 0.405],
      r: 0.0094,
      open: [0.92, 0.42, 0.38],
      reach: 1.85,
      tilt: 0.08,
      hood: 1.15,
      iris: 0.6,
      pupil: [0.34, 0.34],
      rim: [0.2, 0.06, 0.045],
      edge: [0.105, 0.036, 0.028],
    },
    whiskers: { rows: 8, each: 9, long: 0.078, thick: 0.0016, droop: 0.82, sweep: 0.14, color: 0xc4b38b },
    folds: 1,
    fore: 0.2,
    spots: 0,
    colours: { back: 0x7c6454, belly: 0x967864, fin: 0x3b2a21, mark: 0x36241a, iris: 0x261209, tusk: 0xe6dcc0 },
  },
  seal: {
    body: [
      [0.035, -0.5, 0.015, 0.02, 0.025],
      [0.05, -0.44, 0.035, 0.04, 0.05],
      [0.075, -0.3, 0.075, 0.075, 0.095, 2, 2.4],
      [0.1, -0.12, 0.105, 0.1, 0.135, 2, 2.6],
      [0.105, 0.04, 0.11, 0.105, 0.142, 2, 2.6],
      [0.105, 0.18, 0.095, 0.1, 0.122, 2, 2.4],
      [0.115, 0.29, 0.07, 0.085, 0.088],
      [0.13, 0.36, 0.058, 0.068, 0.066],
    ],
    head: [
      [0.13, 0.33, 0.055, 0.06, 0.063],
      [0.14, 0.39, 0.057, 0.055, 0.061],
      [0.138, 0.435, 0.046, 0.045, 0.05],
      [0.128, 0.475, 0.027, 0.028, 0.032],
      [0.124, 0.498, 0.012, 0.014, 0.017],
    ],
    pads: { at: [0.016, 0.115, 0.475], r: [0.018, 0.016, 0.02] },
    neck: 0.32,
    eye: {
      at: [0.037, 0.158, 0.434],
      r: 0.0145,
      open: [0.94, 0.56, 0.52],
      reach: 1.6,
      tilt: 0.14,
      hood: 0.5,
      iris: 0.88,
      pupil: [0.54, 0.54],
      edge: [0.014, 0.011, 0.01],
    },
    whiskers: { rows: 4, each: 8, long: 0.115, thick: 0.0012, droop: 0.24, sweep: 0.52, brow: true, color: 0xcbc4b2 },
    folds: 0.25,
    fore: 0.12,
    spots: 1,
    colours: { back: 0x7a7368, belly: 0xb2aa99, fin: 0x3b3630, mark: 0x262320, iris: 0x0b0705, tusk: 0xe6dcc0 },
  },
};

/** How one at rest breathes and turns its head (`restMotion`). */
export const SEAL_REST = { chest: [0.05, 0.22, 0.006], neck: [0.16, 0.14, 0.24] };

// The head is held up by `lift` and the neck bends after it.
const raise = (form, lift, z) => lift * sstep(form.neck - 0.16, form.neck + 0.12, z);

/** A curved tapered whisker along a quadratic Bezier from `base` through `ctrl` to `tip`, two joined rings with shared midpoint tangents (9 tris). */
function whisker(builder, base, ctrl, tip, radius, color) {
  const at = t => {
      const k = 1 - t;
      return [0, 1, 2].map(i => k * k * base[i] + 2 * k * t * ctrl[i] + t * t * tip[i]);
    },
    middle = at(0.45),
    innerWay = unit(minus(middle, base)),
    outerWay = unit(minus(tip, middle)),
    dM = unit([innerWay[0] + outerWay[0], innerWay[1] + outerWay[1], innerWay[2] + outerWay[2]]),
    frame = d => {
      const x = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
      return [x, cross(d, x)];
    },
    [x0, y0] = frame(innerWay),
    [x1, y1] = frame(dM),
    hide = [1, 0, HIDE.horn, 0.4],
    ring0 = [],
    ring1 = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU,
      ca = Math.cos(a),
      sa = Math.sin(a),
      n0 = [0, 1, 2].map(k => x0[k] * ca + y0[k] * sa),
      normal1 = [0, 1, 2].map(k => x1[k] * ca + y1[k] * sa);
    ring0.push(
      builder.point(
        [0, 1, 2].map(k => base[k] + n0[k] * radius),
        n0,
        shade(color, 0.9),
        hide,
      ),
    );
    ring1.push(
      builder.point(
        [0, 1, 2].map(k => middle[k] + normal1[k] * radius * 0.55),
        normal1,
        color,
        hide,
      ),
    );
  }
  const end = builder.point(tip, outerWay, shade(color, 1.06), hide);
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    builder.index.push(ring0[i], ring0[j], ring1[j], ring0[i], ring1[j], ring1[i], ring1[i], ring1[j], end);
  }
}

/**
 * What the skin wears about an eye: the colour and the hide its own points there were given, eased from one to the next, so that lids laid
 * over it take up its marks and its wet where they meet it.
 */
function wornBeside(builder, eye, reach) {
  const near = [];
  for (let i = 0; i < builder.count; i++) {
    const at = builder.position.slice(i * 3, i * 3 + 3);
    if (Math.hypot(Math.abs(at[0]) - eye[0], at[1] - eye[1], at[2] - eye[2]) < reach) near.push(i);
  }
  return p => {
    const out = [0, 0, 0, null],
      hide = [0, 0, 0, 0];
    let sum = 0;
    for (const i of near) {
      const q = i * 3,
        w =
          1 /
          ((builder.position[q] - p[0]) ** 2 + (builder.position[q + 1] - p[1]) ** 2 + (builder.position[q + 2] - p[2]) ** 2 + 1e-7) ** 2;
      sum += w;
      for (let k = 0; k < 3; k++) out[k] += builder.color[q + k] * w;
      for (let k = 0; k < 4; k++) hide[k] += builder.hide[i * 4 + k] * w;
    }
    for (let k = 0; k < 3; k++) out[k] /= sum;
    out[3] = hide.map(v => v / sum);
    return out;
  };
}

function sealPlan({ kind, lift }) {
  const form = SEALS[kind],
    up = z => raise(form, lift, z),
    station = s => [s[0] + up(s[1]), ...s.slice(1)],
    point = ([x, y, z, ...rest]) => [x, y + up(z), z, ...rest],
    big = form.fore / 0.2,
    f = form.body[5],
    [wx, wy, wz] = [f[4] * 0.86, 0.07 * big + 0.01, f[1] - 0.02],
    parts = [
      { loft: form.body.map(station), k: 0.03, bone: 0 },
      { loft: form.head.map(station), k: 0.045, bone: 0 },
      { ball: point(form.pads.at), r: form.pads.r, k: 0.014, bone: 0 },
      // the fore flipper: out from the shoulder, down, and back along the ground
      {
        muscle: [
          [wx * 0.8, wy + 0.04, wz + 0.02, 0.05 * big],
          [wx + 0.04 * big, wy, wz, 0.04 * big],
          [wx + 0.1 * big, 0.022, wz - 0.03 * big, 0.02 * big],
        ],
        k: 0.04,
        bone: 0,
      },
      ...[-1, 0, 1, 2].map(n => ({
        muscle: [
          [wx + 0.09 * big, 0.018, wz - 0.03 * big, 0.018 * big],
          [wx + (0.15 + 0.012 * n) * big, 0.012, wz - (0.09 + 0.024 * n) * big, 0.0135 * big],
          [wx + (0.2 - 0.012 * n * n) * big, 0.009, wz - (0.15 + 0.034 * n) * big, 0.009 * big],
        ],
        k: 0.018,
        bone: 0,
      })),
      // the hind flippers, sole to sole behind it
      ...[0, 1, 2].map(n => ({
        muscle: [
          [0.022 + 0.004 * n, 0.036, -0.46, 0.02],
          [0.034 + 0.018 * n, 0.02, -0.53, 0.0145],
          [0.036 + 0.034 * n, 0.0095, -0.6 + 0.012 * n * n - 0.006, 0.008],
        ],
        k: 0.014,
        bone: 0,
      })),
      { ball: point(form.eye.at), r: [form.eye.r * 1.15, form.eye.r * 0.9, form.eye.r * 1.15], cut: true, k: 0.004 },
      {
        ball: point([form.pads.at[0] * 0.33, form.pads.at[1] + form.pads.r[1] * 0.95, form.pads.at[2] + form.pads.r[2] * 0.72]),
        r: [0.0035, 0.007, 0.006],
        cut: true,
        k: 0.004,
      },
      // the mouth under the pads
      {
        muscle: [
          [0, form.pads.at[1] - form.pads.r[1] * 0.85, form.pads.at[2] + form.pads.r[2] * 0.7, 0.004],
          [form.pads.at[0] * 1.5, form.pads.at[1] - form.pads.r[1] * 0.95, form.pads.at[2] - form.pads.r[2] * 0.4, 0.004],
        ].map(point),
        cut: true,
        k: 0.006,
      },
    ];
  // folds round the neck and over the shoulders, deepest where the raised neck pinches them
  for (let i = 0; i < 6; i++) {
    const z = lerp(0.12, 0.36, i / 5),
      deep = form.folds * (0.007 + 0.006 * ((i * 0.618) % 1)) * (1 + 1.4 * lift);
    for (const [x, high] of [
      [0, 0.95],
      [0.6, 0.72],
      [0.85, 0.2],
    ]) {
      const row = form.body.findLast(s => s[1] <= z) ?? form.body[0];
      parts.push({
        swell: point([row[4] * x, row[0] + row[2] * high, z + 0.012 * Math.sin(i * 2.1 + x * 5)]),
        r: [0.075, 0.05, 0.014],
        by: deep,
      });
      parts.push({
        swell: point([row[4] * x, row[0] + row[2] * high, z + 0.024 + 0.012 * Math.sin(i * 2.1 + x * 5)]),
        r: [0.075, 0.05, 0.01],
        by: -deep * 0.8,
      });
    }
  }
  const eye = point(form.eye.at);
  return {
    field: createCreatureField(parts, { axes: 3 }),
    landmarks: { eye },
    bones: 1,
    mirror: b => b,
    spacing: { x: () => 0.0095, y: () => 0.0095, z: z => (z > 0.36 ? 0.0065 : 0.0125) },
    supple: () => 0.01,
    fine: (x, y, z) => (z > 0.36 ? 0.0011 : 0.0026),
    care: (x, y, z) => Math.max(z > 0.36 ? 4 : 1, 30 * sstep(0.04, 0.015, Math.hypot(x - eye[0], y - eye[1], z - eye[2]))),
  };
}
const bodyOf = createBodyStore({ plan: sealPlan, key: o => `seal ${o.kind} ${o.lift}`, triangles: [2000, 4200, 13000], coarse: [1.6, 1] });

/**
 * The work of making one at rest: its far and its near skin, as arrays for `geometryOf`, with no bones.
 *
 * @param {object} o
 * @param {keyof typeof SEALS} o.kind
 * @param {number} [o.lift] How far its head is held above where it lies, in its own lengths (0 to 0.16).
 * @param {number} [o.tusks] How long its tusks are, in its own lengths (0 none; a bull's near 0.15).
 * @param {object} [o.colours] sRGB hex over the kind's own.
 * @param {number} [o.seed] Which of its marks it has.
 * @returns {Generator<void, object[]>} Its value at the end: the two skins.
 */
export function* sealWork({ kind, lift = 0, tusks = 0, colours, seed = 0 }) {
  const form = SEALS[kind],
    paint = Object.fromEntries(Object.entries({ ...form.colours, ...colours }).map(([k, v]) => [k, C(v)])),
    out = [];
  for (const level of [0, 2]) {
    const body = bodyOf({ kind, lift }),
      skin = yield* body.skin(level),
      builder = new HideBuilder(),
      far = level === 0,
      tail = z => sstep(-0.47, -0.52, z),
      // Hauled-out animals dry on the crown and sun-facing back while lower flanks, flippers, muzzle and splash patches stay wet and dark.
      paintPoint = (x, y, z, nx, ny, nz, open) => {
        const over = sstep(-0.3, 0.4, ny),
          fin = Math.max(tail(z), sstep(form.body[4][4] * 1.02, form.body[4][4] * 1.12, Math.abs(x)) * sstep(0.08, 0.05, y)),
          wide = mottle(x * 6 + seed, y * 6, z * 6),
          blot = mottle(x * 26 + seed, y * 26, z * 26) * 0.6 + mottle(x * 60, y * 60, z * 60 + seed) * 0.4,
          tide = form.folds > 0.5 ? 0.165 : 0.12,
          dampNoise = mottle(x * 7.5 + seed * 2.7, y * 6, z * 6.5) * 0.65 + mottle(x * 16 + seed, y * 14, z * 16) * 0.35,
          noseWet = sstep(0.455, 0.49, z),
          lowWet = sstep(tide + 0.06 * (dampNoise - 0.5), tide - 0.05, y),
          splash = sstep(0.56, 0.72, dampNoise) * sstep(0.65, -0.1, ny),
          wet = clamp(Math.max(lowWet, fin * 0.94, noseWet * 0.88, splash * 0.9), 0.03, 0.96);
        let col = blend(paint.belly, paint.back, over);
        col = shade(col, 0.78 + 0.44 * wide);
        col = blend(col, paint.mark, form.spots ? 0.85 * sstep(0.54, 0.62, blot) * (0.35 + 0.65 * over) : 0.38 * sstep(0.55, 0.75, blot));
        col = blend(col, paint.fin, 0.8 * fin);
        // wet hide darkens noticeably against sun-dried fur and dusty back skin
        col = shade(col, lerp(1.16, 0.52, wet));
        // sand dried on its underside, scars across a bull's neck
        col = blend(col, [0.33, 0.27, 0.19], 0.35 * sstep(0.04, 0.005, y) * (0.5 + blot));
        const wear = form.folds > 0.5 ? sstep(0.7, 0.78, mottle(x * 12 + z * 30, y * 30, z * 4 + seed)) * sstep(0.05, 0.2, z) : 0;
        col = blend(col, shade(paint.belly, 1.45), 0.45 * wear);
        const hide =
          form.folds > 0.5
            ? [lerp(58, 90, sstep(0.34, 0.42, z)), lerp(0.52, 0.28, sstep(0.36, 0.44, z)), HIDE.folds, wet]
            : [90, 0.55, HIDE.fuzz, wet];
        return { color: shade(col, 0.4 + 0.6 * clamp(open * 1.2, 0, 1)), hide };
      };
    builder.sculpted(skin, paintPoint);
    const worn = far ? null : wornBeside(builder, body.landmarks.eye, form.eye.r * 3.2);
    yield;
    const up = z => raise(form, lift, z),
      { pads, whiskers: hairs, eye: eyeSpec } = form,
      hair = C(hairs.color);
    for (const side of [-1, 1]) {
      const [ex, ey, ez] = body.landmarks.eye,
        look = unit([side * 0.86, 0.22, 0.45]);
      if (far)
        builder.eye({
          at: [ex * side, ey, ez],
          r: eyeSpec.r,
          face: look,
          iris: paint.iris,
          pupil: PUPIL.round,
          disc: 1.25,
          sides: 6,
          rings: 2,
        });
      else {
        const upDir = squareTo([0, 1, 0.15], look),
          r = eyeSpec.r;
        socketEye(builder, {
          at: [ex * side - look[0] * r * 0.25, ey - look[1] * r * 0.15, ez - look[2] * r * 0.22],
          r,
          face: look,
          up: upDir,
          side,
          field: body.field,
          skin: worn,
          settle: 0.85,
          open: eyeSpec.open,
          reach: eyeSpec.reach,
          tilt: eyeSpec.tilt,
          droop: 0.08,
          hood: eyeSpec.hood,
          iris: eyeSpec.iris,
          irisColour: paint.iris,
          rim: eyeSpec.rim,
          pupil: eyeSpec.pupil,
          edge: eyeSpec.edge,
          glint: [0.7, 0.74, 0.8],
          wet: CORNEA_HIDE,
          margin: MARGIN_HIDE,
          bone: 0,
          segments: kind === 'seal' ? 18 : 14,
        });
      }
      if (tusks) {
        const root = [side * pads.at[0] * 0.95, pads.at[1] - pads.r[1] * 0.3, pads.at[2] + pads.r[2] * 0.2],
          at = u => [
            root[0] + (side * (0.012 * Math.sin(u * 2.2) * tusks)) / 0.1,
            root[1] - tusks * u,
            root[2] + 0.012 * Math.sin(u * 1.6) - tusks * 0.32 * u * u,
          ];
        // it lies on its tusks when its head is down: they end at the ground
        const end = Math.min(1, (root[1] + up(root[2]) - 0.006) / tusks);
        builder.loft(
          [0, 0.3, 0.6, 0.85, 1].map((u, i) => {
            const p = at(u * end),
              r = 0.0105 * [1, 0.95, 0.8, 0.55, 0.16][i];
            return [p[0], p[1] + up(root[2]), p[2], r * 0.85, r, r];
          }),
          {
            sides: far ? 5 : 10,
            steps: far ? 1 : 3,
            up: [0, 0, 1],
            color: u => shade(blend(paint.tusk, [0.3, 0.2, 0.1], 0.5 * sstep(0.35, 0, u)), 1 - 0.25 * sstep(0.85, 1, u)),
            hide: (u, a) => [a * 14, u * 6, HIDE.horn, 0.6],
          },
        );
      }
      if (far) continue;
      // mystacial whiskers: full-length, smoothly arched outward and downward from the vibrissal pads
      for (let row = 0; row < hairs.rows; row++)
        for (let strand = 0; strand < hairs.each; strand++) {
          const alongRow = strand / (hairs.each - 1),
            downRows = row / (hairs.rows - 1),
            a = lerp(0.05, 1.48, alongRow) + 0.06 * Math.sin(row * 7 + strand * 3),
            t = lerp(-0.78, 0.52, downRows),
            n = [Math.sin(a) * Math.cos(t) * side, Math.sin(t), Math.cos(a) * Math.cos(t)],
            base = [
              side * pads.at[0] + n[0] * pads.r[0] * 0.94,
              pads.at[1] + n[1] * pads.r[1] * 0.94 + up(pads.at[2]),
              pads.at[2] + n[2] * pads.r[2] * 0.94,
            ],
            // outer and lower whiskers grow longest; gentle downward/backward arc along a smooth Bezier
            l = hairs.long * (0.45 + 0.55 * alongRow) * (1.08 - 0.3 * downRows) * (0.85 + 0.3 * ((row * 0.618 + strand * 0.37) % 1)),
            dir = unit([n[0] * (form.folds > 0.5 ? 0.55 : 0.92), n[1] * 0.4 - hairs.droop * 0.45, n[2] * 0.45 - hairs.sweep * 0.25]),
            ctrl = [base[0] + dir[0] * l * 0.55, base[1] + dir[1] * l * 0.55, base[2] + dir[2] * l * 0.55],
            tip = [
              base[0] + dir[0] * l * 0.92 + side * l * (form.folds > 0.5 ? 0.06 : 0.14),
              base[1] + (dir[1] - hairs.droop * 0.48) * l,
              base[2] + (dir[2] - hairs.sweep * 0.45) * l,
            ];
          whisker(builder, base, ctrl, tip, hairs.thick * (0.82 + 0.3 * alongRow), hair);
        }
      // seal supraorbital brow whiskers: short, fine, sweeping gently back over the eye
      if (hairs.brow)
        for (let k = 0; k < 3; k++) {
          const base = [side * (ex - 0.008 + 0.004 * k), ey + eyeSpec.r * 1.15, ez + 0.005 - 0.004 * k],
            l = 0.026 * (0.85 + 0.2 * k),
            ctrl = [base[0] + side * l * 0.38, base[1] + l * 0.3, base[2] - l * 0.28],
            tip = [base[0] + side * l * 0.62, base[1] + l * 0.28, base[2] - l * 0.78];
          whisker(builder, base, ctrl, tip, hairs.thick * 0.65, hair);
        }
    }
    out.push(builder.parts({ skinned: false }));
    yield;
  }
  return out;
}
/**
 * `sealWork` done at once: its far skin, then its near one.
 *
 * @param {object} o As {@link sealWork}'s.
 */
export const sealAtOnce = o => atOnce(sealWork(o));
