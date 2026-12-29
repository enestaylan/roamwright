/**
 * Small animals that fly on wings of skin: a bat, and a lizard winged like one. One long from snout to vent, head to +z, wings spread
 * level at y = 0. The skin is stretched between an arm, a hand of long curved fingers, the flank and the hind leg, hanging in curved
 * scallops between the fingertips with folds fanning from the elbow and a closed seam tucked into the shoulder. A form gives the bones of
 * its right wing as [out, ahead] of the shoulder and how the wings beat (`wingsMotion`). A bat's proportions are estimated from
 * photographs; the lizard's are its world's.
 *
 * ```js
 * const bat = geometryOf(skinFlier('bat'));
 * ```
 *
 * @level part
 * @need a bat, or a dragon no longer than a hand
 * @module
 */

import { unit } from '../../math/numbers/vectors.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { chain, pelt } from './arthropod-parts.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { squareTo } from './creature-body.js';
import { socketEye } from './creature-eye.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { coloured } from './flier-rows.js';
import { VEINS } from './hide-tags.js';

const SHOULDER = [0.09, 0.03, 0.2],
  BAT_EYE = [0.056, 0.059, 0.432],
  BAT_EYE_R = 0.0155,
  CORNEA_HIDE = [0, 0, HIDE.eye, PUPIL.cornea],
  MARGIN_HIDE = [40, 0.25, HIDE.slick, 0.92],
  TOOTH_COL = [0.72, 0.67, 0.56],
  TOOTH_HIDE = [1, 0, HIDE.horn, 0.85];

/** Each kind that flies on its own skin: its measures, how its wings beat (`wingsMotion`) and its colours (sRGB hex). */
export const SKIN_FLIERS = {
  bat: {
    elbow: [0.42, -0.12],
    wrist: [0.86, 0.22],
    tips: [
      [1.75, 0.3],
      [2.15, -0.16],
      [1.5, -0.5],
      [0.86, -0.62],
    ],
    foot: [0.12, -0.75],
    tail: [0, -0.02, -0.86],
    furred: true,
    colours: { back: 0x4a3424, belly: 0x7d6249, skin: 0x2e231c, bone: 0x4a362a, eye: 0x080605 },
    beat: {
      rate: 11,
      hinges: [SHOULDER],
      swing: 0.95,
      mean: 0.16,
      twist: 0.35,
      wrist: [0.86, 0.75],
      hip: 0,
      closed: { sweep: [1.35], lift: 0, roof: 0.9 },
    },
  },
  lizard: {
    elbow: [0.4, 0.02],
    wrist: [0.68, 0.24],
    tips: [
      [1.3, 0.12],
      [1.12, -0.24],
      [0.8, -0.42],
      [0.46, -0.52],
    ],
    foot: [0.14, -0.66],
    tail: [0, 0.03, -1.55],
    furred: false,
    colours: { back: 0x6d5a3a, belly: 0xa8956c, skin: 0x8a5f3c, bone: 0x5d4a30, eye: 0xb0701c },
    beat: {
      rate: 9,
      hinges: [SHOULDER],
      swing: 0.85,
      mean: 0.15,
      twist: 0.35,
      wrist: [0.68, 0.6],
      hip: 0,
      closed: { sweep: [1.35], lift: 0, roof: 0.8 },
    },
  },
};

/** Quadratic Bezier through `a`, control `m`, and `b`. */
const bezier = (a, m, b, u) => {
  const t = 1 - u;
  return [0, 1, 2].map(k => t * t * a[k] + 2 * t * u * m[k] + u * u * b[k]);
};
/** Control point of a quadratic Bezier from `a` to `b` that passes through `through` at u = 0.5. */
const ctrlThrough = (a, through, b) => [0, 1, 2].map(k => 2 * through[k] - 0.5 * (a[k] + b[k]));

/** Bat head field used only by `socketEye` so the lids lie cleanly on the lofted head and hollow out each eye socket. */
function batHeadField(body) {
  const head = body.slice(0, 5).map(([x, y, z, w, up, down]) => [y, z, up, down, w]);
  return createCreatureField(
    [
      { loft: head, k: 0.015, bone: 0 },
      { ball: BAT_EYE, r: [BAT_EYE_R * 1.1, BAT_EYE_R * 0.95, BAT_EYE_R * 1.1], cut: true, k: 0.005 },
    ],
    { axes: 3 },
  );
}

/** A bat's muzzle: a small bare nose, the lips a little parted over a wet mouth, all laid round the snout, and teeth as fine as an insect-eater's. */
function batMouth(builder, colours) {
  const lip = blend(shade(colours.skin, 0.9), colours.back, 0.55),
    lipHide = [50, 0.4, HIDE.slick, 0.45];
  builder.ball([0, 0.036, 0.498], [0.017, 0.0115, 0.013], { sides: 9, rings: 4, color: shade(colours.skin, 0.75), hide: lipHide });
  for (const s of [-1, 1])
    builder.ball([s * 0.0085, 0.0365, 0.5085], [0.0036, 0.0028, 0.0034], {
      sides: 5,
      rings: 3,
      color: [0.008, 0.006, 0.006],
      hide: [1, 0, HIDE.slick, 0.8],
    });
  const round = points => [...points.map(([x, y, z]) => [-x, y, z]), ...points.slice(0, -1).reverse()],
    upper = round([
      [0.0515, 0.0145, 0.468],
      [0.0425, 0.0185, 0.4845],
      [0.0255, 0.0218, 0.501],
      [0, 0.0232, 0.5055],
    ]),
    lower = round([
      [0.0512, 0.0135, 0.468],
      [0.041, 0.0095, 0.4835],
      [0.0238, 0.0075, 0.498],
      [0, 0.0072, 0.502],
    ]);
  // the wet inside of the mouth, seen only between the lips and clear of the fur beneath it
  const clear = points => points.map(([x, y, z]) => [x * 1.045, y, z + 0.0018]);
  builder.grid([clear(upper), clear(lower)], { color: () => [0.05, 0.013, 0.015], hide: () => [1, 0, HIDE.slick, 0.8] });
  for (const [points, r] of [
    [upper, [0.0014, 0.003, 0.0036, 0.0033, 0.0036, 0.003, 0.0014]],
    [lower, [0.0012, 0.0026, 0.003, 0.0028, 0.003, 0.0026, 0.0012]],
  ])
    chain(builder, points, r, { sides: 5, steps: 1, color: lip, hide: lipHide });
  // the four eye teeth and, between and behind them, rows as small as grains
  for (const side of [-1, 1]) {
    builder.bristle([side * 0.0175, 0.0215, 0.502], [side * 0.0175, 0.0095, 0.5035], 0.0023, TOOTH_COL, { hide: TOOTH_HIDE });
    builder.bristle([side * 0.014, 0.0075, 0.4985], [side * 0.014, 0.0155, 0.5005], 0.0019, TOOTH_COL, { hide: TOOTH_HIDE });
    for (const [x, z] of [
      [0.0045, 0.5045],
      [0.01, 0.504],
      [0.0295, 0.4975],
      [0.0375, 0.4895],
    ])
      builder.bristle([side * x, 0.0215, z], [side * x, 0.0155, z + 0.0008], 0.0019, TOOTH_COL, { hide: TOOTH_HIDE });
  }
}

// Both wings of a form, drawn into a builder in the colours of a `palette`.
function bothWings(builder, form, hues, far) {
  const { furred } = form;
  // the wing: curved fingers, deeply scalloped bays between them, folds radiating from the elbow, and an inner seam tucked into the torso
  const at = ([x, z], y = 0) => [SHOULDER[0] + x, SHOULDER[1] + y, SHOULDER[2] + z],
    elbow = at(form.elbow, 0.015),
    wrist = at(form.wrist, 0.03),
    tips = form.tips.map(t => at(t, 0)),
    // inner body anchors well inside the torso so no slit of light shows in light or shadow, at rest or in flight
    shoulderIn = [furred ? 0.036 : 0.018, 0.024, 0.25],
    shoulderMid = [furred ? 0.045 : 0.022, 0.016, 0.14],
    hipIn = [furred ? 0.032 : 0.016, 0.0, -0.38],
    footPt = [form.foot[0], -0.01, form.foot[1]],
    mix = (p, q, u) => p.map((v, k) => lerp(v, q[k], u)),
    knuckle = (tip, k) => {
      const m = mix(wrist, tip, 0.48);
      m[2] += 0.055 * (1 - k * 0.36);
      m[1] += 0.036;
      return m;
    },
    // smooth quadratic curve for each finger, shared identically by the finger bones and both adjacent sheets of skin
    strut = (tip, k) => {
      const ctrl = ctrlThrough(wrist, knuckle(tip, k), tip);
      return u => bezier(wrist, ctrl, tip, u);
    },
    armCtrl = ctrlThrough(wrist, elbow, shoulderMid),
    armAt = v => bezier(wrist, armCtrl, shoulderMid, v),
    foreCtrl = mix(shoulderIn, wrist, 0.52).map((v, k) => v + (k === 2 ? -0.065 : k === 1 ? 0.012 : 0)),
    foreAt = v => bezier(wrist, foreCtrl, shoulderIn, v),
    lastFinger = strut(tips.at(-1), tips.length - 1),
    // trailing hem from the last fingertip to the foot (deep arch) and from the foot into the hip/tail flank
    hemCtrl1 = mix(tips.at(-1), footPt, 0.5).map((v, k) => v + (k === 2 ? 0.22 : k === 1 ? 0.02 : 0.02)),
    hemCtrl2 = mix(footPt, hipIn, 0.5).map((v, k) => v + (k === 2 ? (furred ? 0.06 : 0.12) : k === 0 ? 0.03 : 0)),
    hemAt = v => (v < 0.62 ? bezier(tips.at(-1), hemCtrl1, footPt, v / 0.62) : bezier(footPt, hemCtrl2, hipIn, (v - 0.62) / 0.38)),
    n = far ? 1 : 6,
    steps = far ? 1 : 6,
    scallops = furred ? [0.24, 0.28, 0.27] : [0.21, 0.25, 0.25],
    sheets = tips.slice(0, -1).map((tip, k) => [strut(tip, k), strut(tips[k + 1], k + 1), scallops[k]]);

  for (const side of [-1, 1]) {
    const put = (rows, thinAt, limbAt = -1, creaseAt = null) =>
      builder.grid(
        rows.map(r => r.map(p => [p[0] * side, p[1], p[2]])),
        {
          flip: side > 0,
          limb: limbAt,
          color: (r, q, p) => {
            const fold = creaseAt ? creaseAt(r, q) : 0,
              tone = 0.78 + 0.32 * mottle(p[0] * 9, p[2] * 9, 2) + fold * 0.22;
            return shade(hues.skin, tone);
          },
          hide: (r, q) => [q / (rows[0].length - 1), r / (rows.length - 1) + 2 * VEINS.skin, HIDE.wing, thinAt(r, q)],
        },
      );
    // inter-finger bays: curved hanging scallops with gentle cambered belly and thin glowing middles
    for (const [a, z, scallop] of sheets)
      put(
        Array.from({ length: steps + 1 }, (_, r) =>
          Array.from({ length: n + 1 }, (_, q) => {
            const v = r / steps,
              u = q / n,
              arch = Math.sin(Math.PI * v),
              pull = 1 - scallop * arch ** 0.85 * u * (0.28 + 0.72 * u),
              p = mix(a(u * pull), z(u * pull), v);
            p[1] += 0.056 * arch * Math.sin(Math.PI * Math.min(1, u * 0.92)) + 0.015 * u * arch;
            return p;
          }),
        ),
        (r, q) => {
          const v = r / steps,
            u = q / n;
          return 0.16 + 0.76 * Math.sin(Math.PI * v) * sstep(0.05, 0.35, u) * (1 - 0.25 * sstep(0.88, 1, u));
        },
      );
    // plagiopatagium: from the curved arm to the scalloped trailing hem, sharing exact vertices with both the 4th finger and the propatagium
    const rowCount = far ? 3 : 10,
      deep = far ? 1 : 6,
      pleatAt = (v, u) => {
        if (far) return 0;
        const d = Math.hypot((v - 0.5) * 1.45, u),
          env = sstep(0.62, 0.08, d) * sstep(0.03, 0.16, u) * (1 - 0.45 * u),
          ang = Math.atan2(v - 0.5, u + 0.07);
        return Math.sin(ang * 10 + d * 4.5) * env;
      };
    put(
      Array.from({ length: rowCount + 1 }, (_, r) =>
        Array.from({ length: deep + 1 }, (_, q) => {
          const v = r / rowCount,
            u = q / deep;
          if (r === 0) return lastFinger(u);
          if (r === rowCount) return mix(shoulderMid, hipIn, u);
          // blend smoothly from the curved 4th finger edge at v = 0 into the arm-to-hem span
          const edge0 = lastFinger(u),
            line0 = mix(wrist, tips.at(-1), u),
            curveCarry = (1 - sstep(0, 0.35, v)) * Math.sin(Math.PI * u),
            p = mix(armAt(v), hemAt(v), u);
          for (let k = 0; k < 3; k++) p[k] += (edge0[k] - line0[k]) * curveCarry;
          p[1] += 0.052 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp(v * 1.08, 0, 1)) + 0.015 * pleatAt(v, u);
          return p;
        }),
      ),
      (r, q) => {
        const v = r / rowCount,
          u = q / deep,
          fold = pleatAt(v, u);
        return clamp(0.14 + 0.72 * Math.sin(Math.PI * clamp(v, 0, 1)) * sstep(0.06, 0.32, u) - 0.14 * Math.abs(fold), 0.08, 0.9);
      },
      r => (r === rowCount ? 0 : -1),
      (r, q) => pleatAt(r / rowCount, q / deep),
    );
    // propatagium (leading web before the elbow): shares every arm vertex with the plagiopatagium and curves smoothly to the shoulder
    const columnCount = far ? 1 : 3;
    put(
      Array.from({ length: rowCount + 1 }, (_, r) =>
        Array.from({ length: columnCount + 1 }, (_, q) => {
          const v = r / rowCount,
            u = 1 - q / columnCount,
            p = mix(armAt(v), foreAt(v), u),
            fold = far ? 0 : Math.sin((v - 0.5) * 18) * sstep(0.28, 0.04, Math.abs(v - 0.5)) * Math.sin(Math.PI * u);
          p[1] += 0.012 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.008 * fold;
          return p;
        }),
      ),
      (r, q) => 0.15 + 0.55 * Math.sin(Math.PI * (r / rowCount)) * Math.sin(Math.PI * (1 - q / columnCount)),
      r => (r === rowCount ? 0 : -1),
    );
    const flip = p => [p[0] * side, p[1], p[2]],
      bone = { sides: far ? 3 : 6, steps: 1, color: hues.bone, hide: [40, 0.6, furred ? HIDE.slick : HIDE.grains, 0.25], limb: -1 };
    // smooth curved arm bone from inside the shoulder through the elbow to the wrist
    chain(
      builder,
      [1, 0.75, 0.5, 0.25, 0].map(v => flip(armAt(v))),
      [0.044, 0.032, 0.022, 0.02, 0.016],
      bone,
    );
    // curved finger bones tracing the exact same Bezier struts as the wing membrane
    tips.forEach((tip, k) => {
      const f = strut(tip, k),
        us = far ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1],
        rs = far ? [0.008, 0.007, 0.004] : [0.011, 0.01, 0.0085, 0.0055, 0.0025];
      chain(
        builder,
        us.map(u => flip(f(u))),
        rs,
        bone,
      );
    });
    if (!far)
      builder.bristle(flip(wrist), flip([wrist[0] + 0.02, wrist[1] + 0.02, wrist[2] + 0.1]), 0.01, shade(hues.bone, 0.5), { limb: -1 }); // the thumb's claw
  }
}

const rowOf = kind => (typeof kind === 'string' ? SKIN_FLIERS[kind] : kind);

/**
 * The two wings of such a creature alone, for an animal of another body that has them on its back.
 *
 * @param {keyof typeof SKIN_FLIERS | object} kind A name of {@link SKIN_FLIERS}, or a row of one's own.
 * @param {{ far?: boolean, colours?: object }} [o] As `skinFlier` takes them.
 * @returns {object} Their arrays, for `geometryOf`: spread level, the shoulders at y = 0.03, 0.09 to either side.
 */
export function skinWings(kind, { far = false, colours } = {}) {
  const form = rowOf(kind),
    builder = new HideBuilder();
  bothWings(builder, form, coloured(form, colours), far);
  return builder.parts({ skinned: false, limbs: true });
}

// Fine hairs that lie back along the coat and only soften its outline.
function batHairs(builder, palette) {
  // fine hairs that lie back along the coat and only soften its outline
  pelt(builder, [0, 0.015, 0.1], [0.15, 0.115, 0.32], {
    count: 40,
    length: 0.026,
    color: shade(palette.back, 1.25),
    back: 2.2,
    under: -0.9,
    width: 0.0008,
  });
  pelt(builder, [0, 0.035, 0.36], [0.1, 0.095, 0.09], {
    count: 10,
    length: 0.012,
    color: shade(palette.back, 1.2),
    back: 2,
    width: 0.0006,
  });
}

// One side of a furred bat's head: the eye in its socket, and the ear.
function batSideOfHead({ far, side, builder, headField, paint, coat, palette }) {
  if (!far) {
    const look = unit([side * 0.72, 0.28, 0.63]),
      up = squareTo([0, 1, 0.15], look);
    socketEye(builder, {
      at: [side * (BAT_EYE[0] - 0.004), BAT_EYE[1] - 0.001, BAT_EYE[2] - 0.003],
      r: BAT_EYE_R,
      face: look,
      up,
      side,
      field: headField,
      skin: p => [...paint(p), coat],
      open: [0.92, 0.48, 0.44],
      reach: 1.55,
      tilt: 0.18,
      droop: 0.08,
      hood: 0.55,
      iris: 0.8,
      irisColour: [0.06, 0.028, 0.014],
      pupil: [0.46, 0.46],
      edge: [0.014, 0.01, 0.009],
      glint: [0.65, 0.68, 0.72],
      wet: CORNEA_HIDE,
      margin: MARGIN_HIDE,
      bone: 0,
      limb: 0,
      segments: 12,
    });
  }
  // the ear: a leaf of skin rolled to a funnel where it leaves the fur, widest above its middle, drawn to a round tip
  const n = far ? 1 : 6,
    rows = Array.from({ length: n + 1 }, (_, r) =>
      Array.from({ length: n + 1 }, (_, q) => {
        const across = (r / n - 0.5) * 2,
          up = q / n,
          wide = 0.05 * (0.55 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.8 * up))) * Math.sqrt(Math.max(0, 1 - up ** 4)),
          rolled = across * lerp(1.5, 0.55, sstep(0, 0.75, up)), // how far round the roll this edge is, radians
          cup = lerp(0.9, 0.42, sstep(0, 0.8, up));
        return [
          side * (0.046 + 0.066 * up + 0.012 * up * up + (Math.sin(rolled) / 0.75) * wide * 0.8),
          0.085 + 0.185 * up - 0.012 * across * across * (1 - up),
          0.352 + 0.03 * up + (1 - Math.cos(rolled)) * wide * 2 * cup + across * wide * 0.3,
        ];
      }),
    );
  builder.blade(rows, {
    thick: (v, u) => 0.0028 * (1 - 0.6 * u),
    color: (r, q) => blend(blend(palette.skin, palette.back, 0.35), palette.back, 0.75 * sstep(0.45, 0, q / n)),
    hide: (r, q) => (q / n < 0.25 ? coat : [40, 0.5, HIDE.slick, 0.2]),
  });
}

/**
 * A small creature that flies on skin (a bat, a small dragon), one length long, for a crowd whose wings a shader beats.
 *
 * @param {keyof typeof SKIN_FLIERS | object} kind A name of {@link SKIN_FLIERS}, or a row of one's own.
 * @param {{ far?: boolean, colours?: object }} [o] `far`: in a few triangles. `colours`: sRGB hex over the kind's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function skinFlier(kind, { far = false, colours } = {}) {
  const form = rowOf(kind),
    builder = new HideBuilder(),
    palette = coloured(form, colours),
    { furred } = form,
    coat = furred ? [60, 1, HIDE.fuzz, 0] : null,
    paint = at => {
      const over = sstep(-0.03, 0.03, at[1]),
        mark = furred ? 0 : 0.7 * sstep(0.52, 0.66, mottle(at[0] * 14, at[1] * 14, at[2] * 16));
      return blend(
        shade(palette.belly, 0.9 + 0.2 * mottle(at[0] * 30, at[1] * 30, at[2] * 30)),
        blend(palette.back, shade(palette.back, 0.45), mark),
        over,
      );
    },
    body = furred
      ? [
          [0, 0.022, 0.5, 0.028, 0.026, 0.02],
          [0, 0.028, 0.46, 0.058, 0.048, 0.04],
          [0, 0.04, 0.38, 0.1, 0.095, 0.085],
          [0, 0.03, 0.29, 0.1, 0.1, 0.09],
          [0, 0.01, 0.18, 0.155, 0.12, 0.13],
          [0, 0, 0, 0.145, 0.11, 0.12],
          [0, 0, -0.2, 0.115, 0.09, 0.095],
          [0, 0, -0.42, 0.055, 0.045, 0.045],
          [0, 0, -0.5, 0.015, 0.015, 0.015],
        ]
      : [
          [0, 0.01, 0.5, 0.012, 0.012, 0.012],
          [0, 0.012, 0.475, 0.045, 0.03, 0.03],
          [0, 0.018, 0.4, 0.075, 0.05, 0.045],
          [0, 0.018, 0.33, 0.078, 0.052, 0.045],
          [0, 0.01, 0.27, 0.055, 0.045, 0.04],
          [0, 0.005, 0.17, 0.09, 0.062, 0.065],
          [0, 0, 0, 0.095, 0.06, 0.07],
          [0, 0, -0.25, 0.075, 0.05, 0.055],
          [0, 0, -0.45, 0.042, 0.036, 0.036],
          [0, 0.01, -0.8, 0.024, 0.022, 0.022],
          [...form.tail, 0.003, 0.003, 0.003],
        ];
  builder.loft(body, {
    sides: far ? 6 : 16,
    steps: far ? 1 : furred ? 3 : 4,
    // indent the bat's head gently at the eye sockets so `socketEye` sits recessed into the skull
    swell:
      furred && !far
        ? (row, a) => {
            const dz = Math.abs(row[2] - BAT_EYE[2]);
            if (dz > 0.055) return 0;
            const ang = a * Math.PI * 2,
              px = Math.abs(Math.cos(ang) * row[3]),
              py = row[1] + Math.sin(ang) * (Math.sin(ang) > 0 ? row[4] : row[5]),
              d = Math.hypot(px - BAT_EYE[0], py - BAT_EYE[1], dz);
            return -0.24 * sstep(0.04, 0.01, d);
          }
        : undefined,
    color: (u, a, at) => paint(at),
    hide: (u, a, at) =>
      coat ?? (at[2] > 0.3 ? [a * 10, (0.5 - at[2]) * 40, HIDE.scales, 0.3] : [a * 30, (0.5 - at[2]) * 62, HIDE.scales, 0.3]),
  });
  const headField = furred && !far ? batHeadField(body) : null;
  if (furred && !far) batMouth(builder, palette);
  for (const side of [-1, 1]) {
    if (furred) {
      batSideOfHead({ far, side, builder, headField, paint, coat, palette });
    } else {
      if (!far)
        builder.eye({
          at: [side * 0.058, 0.04, 0.4],
          r: 0.02,
          face: unit([side, 0.35, 0.35]),
          iris: palette.eye,
          pupil: PUPIL.upright,
          disc: 1.1,
          sides: 10,
          rings: 4,
        });
      if (!far)
        builder.ball([side * 0.018, 0.03, 0.485], [0.004, 0.003, 0.005], {
          sides: 5,
          rings: 3,
          color: [0.01, 0.01, 0.01],
          hide: [1, 0, HIDE.slick, 0.2],
        });
    }
    // the hind leg, at the skin's trailing corner, with its hooked toes
    const foot = [side * form.foot[0], -0.01, form.foot[1]],
      leg = { sides: far ? 3 : 6, steps: far ? 1 : 2, color: palette.bone, hide: [40, 0.5, HIDE.slick, 0.2] };
    chain(builder, [[side * 0.05, -0.01, -0.38], [side * 0.13, 0.02, -0.55], foot], [0.03, 0.018, 0.012], leg);
    if (!far)
      for (let t = -1; t <= 1; t++)
        builder.bristle(foot, [foot[0] + side * t * 0.03, foot[1] - 0.02, foot[2] - 0.075], 0.006, shade(palette.bone, 0.6));
  }
  if (furred && !far) {
    batHairs(builder, palette);
  }

  bothWings(builder, form, palette, far);
  return builder.parts({ skinned: false, limbs: true });
}
