import { hashNumber } from '../math/random.js';
import * as THREE from 'three';
import { lerp } from '../math/scalar.js';
import { C } from './primitives.js';
import { eye, tube } from './animal-skin.js';
import { triangle } from './figure-sculpt.js';

// ════════════════════════════════════════════════════════════════════════
//  A large corvid (a raven, a crow, a rook), built as one is: a body clad in contour feathers, a head that flows into the neck
//  with a heavy wedge of a bill, the bristles over its nostrils and the shaggy hackles of its throat, a graduated wedge of a tail,
//  and scaled legs with three toes forward and one back. Sizes are in metres for a bird about a metre tall (scale it by its
//  height), nose to +z. Everything is drawn into a GeometryBuilder (`GB`) as weighted vertices with no bones, tagged for a figure
//  material: glossy plumage, smooth horn, the eyes. The wings are in `flier-corvid-wings.js`.
// ════════════════════════════════════════════════════════════════════════
export const FEATHER_TAG = 1.6; // a figure material's tag of glossy plumage: between skin (1) and an eye (2)
export const HORN_TAG = 1; // smooth horn: the bill, the legs' scutes and the claws
export const NO_BONES = [0];
/** Metres the body is drawn below where its parts are laid out, so that it sits low on its short legs. */
export const CORVID_SIT = 0.07;
/** Where the head turns (its pivot), at a height of 1. */
export const CORVID_NECK = [0, 0.86 - CORVID_SIT, 0.215];
/** The wings' shoulders (x either side), at a height of 1. */
export const CORVID_SHOULDER = [0.13, 0.69 - CORVID_SIT, 0.13];
/** The bird's height at a scale of 1: its crown over its feet, in metres. */
export const CORVID_TALL = 0.95;
const FOOT = [0.078, 0, 0.03];

/**
 * A corvid's look: `feathers` its plumage and `horn` its bill and legs (hex, sRGB), `shade` a share that makes one bird of a roost a
 * little darker or lighter than the next, and `height` its size (1: about a metre tall). An optional `collar` is a second
 * plumage colour; `collarBody` and `collarHead` give its y range on the body and on the head's own frame. The default is a dark
 * grey bird with a slate bill and no collar.
 */
export const CORVID_LOOK = { feathers: 0x303238, horn: 0x383532, shade: 1, height: 1 };

const _at = new THREE.Matrix4();
/** Puts what the builder draws next at `local` within the frame F the caller draws the bird in (either may be null). */
export function placeIn(b, F, local = null) {
  b.M = F && local ? _at.multiplyMatrices(F, local) : local || F;
}

// Plumage, from the look's colour: blue and violet in the gloss of what faces up, a little lighter at the feathers' tips.
function plumage(c) {
  const sheen = [c[0] * 0.92, c[1] * 1.02, c[2] * 1.32];
  return (col, x, y, z, nx, ny) => {
    const up = Math.max(0, ny),
      grain = 0.86 + 0.28 * hashNumber(x * 91.7 + y * 57.3 + z * 33.1);
    for (let i = 0; i < 3; i++) col[i] = lerp(c[i], sheen[i], up) * grain;
    col[3] = FEATHER_TAG;
  };
}

/**
 * The colours a corvid is drawn in, from its look: `coat` (the plumage's colour by the point, a coat function as `tube` reads
 * one), `horn` (linear) and `tip` (the feathers' tips, linear).
 *
 * @param {typeof CORVID_LOOK} [look=CORVID_LOOK]
 */
export function corvidPalette(look = CORVID_LOOK) {
  const feathers = C(look.feathers).map(v => v * (look.shade ?? 1)),
    plain = plumage(feathers),
    tip = [feathers[0] * 1.08, feathers[1] * 1.14, feathers[2] * 1.38];
  if (look.collar === undefined) return { coat: plain, horn: C(look.horn), tip };
  const collar = C(look.collar),
    bodyBand = look.collarBody ?? [0.47, 0.64],
    headBand = look.collarHead ?? [-0.085, -0.025],
    within = (y, [from, to]) => (y >= from && y <= to ? 1 : 0),
    coat = (col, x, y, z, nx, ny) => {
      plain(col, x, y, z, nx, ny);
      const share = Math.max(within(y, bodyBand), within(y, headBand));
      if (share) for (let i = 0; i < 3; i++) col[i] = lerp(col[i], collar[i], share);
    };
  return { coat, horn: C(look.horn), tip };
}

/**
 * One feather: a vane along a curve from a, bowed towards m, to b, its upper face to `out`, `half` wide at its broadest, raised
 * along its shaft, coloured from col at the quill to end at the tip and darker down its trailing edge where the next lies over it.
 */
export function feather(gb, a, m, b, out, half, col, end, rows = 4) {
  let prev = null;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows,
      v = 1 - u,
      p = [0, 1, 2].map(k => v * v * a[k] + 2 * u * v * m[k] + u * u * b[k]),
      d = [0, 1, 2].map(k => v * (m[k] - a[k]) + u * (b[k] - m[k])),
      s = [d[1] * out[2] - d[2] * out[1], d[2] * out[0] - d[0] * out[2], d[0] * out[1] - d[1] * out[0]],
      sl = Math.hypot(s[0], s[1], s[2]) || 1,
      wide = half * (u < 0.35 ? 0.55 + (0.45 * u) / 0.35 : 1 - 0.78 * ((u - 0.35) / 0.65) ** 2),
      rib = half * 0.22 * (1 - u),
      c = [0, 1, 2].map(k => lerp(col[k], end[k], u * u)),
      point = (k, lift, shade) => [
        p[0] + (s[0] / sl) * wide * k + out[0] * lift,
        p[1] + (s[1] / sl) * wide * k + out[1] * lift,
        p[2] + (s[2] / sl) * wide * k + out[2] * lift,
        out[0] * 0.85 + (s[0] / sl) * 0.5 * k,
        out[1] * 0.85 + (s[1] / sl) * 0.5 * k,
        out[2] * 0.85 + (s[2] / sl) * 0.5 * k,
        c.map(x => x * shade),
      ],
      row = [point(-1, 0, 0.78), point(0, rib, 1), point(1, 0, 1)];
    if (prev) {
      triangle(gb, prev[0], prev[1], row[1], c, 0);
      triangle(gb, prev[0], row[1], row[0], c, 0);
      triangle(gb, prev[1], prev[2], row[2], c, 0);
      triangle(gb, prev[1], row[2], row[1], c, 0);
    }
    prev = row;
  }
}
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const unit = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

/**
 * The body, in the frame F (null: the builder's own): breast, belly and back from the root of the tail to the neck, under contour
 * feathers that lie back towards the tail and stand out shaggier on the belly and the front of the neck; the feathered thighs; the
 * tail; the legs and toes. Without `fine` the contour feathers are left to the surface's colour (a bird seen from further off).
 */
export function corvidBody(b, coat, horn, tip, F, fine) {
  const sit = new THREE.Matrix4().makeTranslation(0, -CORVID_SIT, 0);
  placeIn(b, F, sit);
  tube(
    b,
    [
      [0.36, -0.36, 0, 0, 0, 0],
      [0.38, -0.31, 0.07, 0.05, 0.06, 0],
      [0.42, -0.21, 0.13, 0.11, 0.13, 0],
      [0.47, -0.09, 0.17, 0.15, 0.18, 0],
      [0.54, 0.03, 0.18, 0.16, 0.2, 0],
      [0.63, 0.13, 0.16, 0.13, 0.17, 0],
      [0.73, 0.19, 0.115, 0.09, 0.12, 0],
      [0.83, 0.22, 0.088, 0.078, 0.085, 0],
      [0.92, 0.23, 0.07, 0.066, 0.07, 0],
      [0.97, 0.235, 0, 0, 0, 0],
    ],
    {
      chain: NO_BONES,
      around: 18,
      sub: 3,
      coat,
      lay: -1,
      droop: 0.15,
      fur:
        fine &&
        ((out, x, y, z, nx, ny, nz, a, v) => {
          const belly = ny < -0.3 && v > 0.2 && v < 0.62 ? 1 : 0,
            throat = v > 0.66 && nz > 0.25 ? 1 : 0;
          out[0] = (ny > 0.3 ? 0.026 : 0.034) + 0.022 * belly + 0.034 * throat;
          out[1] = 0.02 + 0.1 * belly + 0.18 * throat;
          out[2] = out[0] * (throat ? 0.4 : 0.7);
          out[3] = 2;
          out[4] = 1.05;
        }),
    },
  );
  for (const s of [-1, 1]) {
    // the thighs, feathered to the heel
    placeIn(b, F, sit);
    tube(
      b,
      [
        [0.44, 0.02, 0, 0, 0, 0],
        [0.4, 0.02, 0.058, 0.06, 0.06, 0],
        [0.31, 0.0, 0.05, 0.05, 0.055, 0],
        [0.23, -0.01, 0.034, 0.034, 0.034, 0],
        [0.2, -0.01, 0, 0, 0, 0],
      ],
      {
        chain: NO_BONES,
        x: s * 0.085,
        side: s,
        around: 10,
        sub: 2,
        coat,
        lay: 1,
        droop: 0.4,
        fur:
          fine &&
          (out => {
            out[0] = 0.05;
            out[1] = 0.12;
            out[2] = 0.03;
            out[3] = 2;
            out[4] = 1.05;
          }),
      },
    );
    leg(b, s, horn, F);
  }
  placeIn(b, F, sit);
  tail(b, coat, tip);
  placeIn(b, F);
}

// A leg below the feathers: the tarsus in its scutes, three toes forward and one back, each ending in a hooked claw.
function leg(b, s, horn, F) {
  placeIn(b, F);
  const scutes = (col, x, y) => {
    const band = 0.82 + 0.3 * Math.abs(Math.sin(y * 170));
    for (let i = 0; i < 3; i++) col[i] = horn[i] * band;
    col[3] = HORN_TAG;
  };
  tube(
    b,
    [
      [0.012, 0.03, 0, 0, 0, 0],
      [0.02, 0.03, 0.019, 0.019, 0.021, 0],
      [0.09, 0.022, 0.017, 0.017, 0.019, 0],
      [0.15, 0.01, 0.019, 0.02, 0.021, 0],
      [0.2, 0.0, 0.026, 0.027, 0.027, 0],
      [0.22, -0.002, 0, 0, 0, 0],
    ],
    { chain: NO_BONES, x: s * FOOT[0], side: s, around: 8, sub: 2, coat: scutes },
  );
  const M = new THREE.Matrix4(),
    claw = horn.map(x => x * 0.55);
  for (const [turn, len] of [
    [-0.38, 0.062],
    [0, 0.078],
    [0.38, 0.062],
    [Math.PI, 0.046],
  ]) {
    placeIn(b, F, M.makeRotationY(turn * s).setPosition(s * FOOT[0], FOOT[1], FOOT[2]));
    const toe = (col, x, y, z) => {
      const c = z > len ? claw : horn,
        knuckle = 0.85 + 0.25 * Math.abs(Math.sin(z * 120));
      for (let i = 0; i < 3; i++) col[i] = c[i] * knuckle;
      col[3] = HORN_TAG;
    };
    tube(
      b,
      [
        [0.012, -0.005, 0, 0, 0, 0],
        [0.012, 0, 0.009, 0.008, 0.007, 0],
        [0.011, len * 0.5, 0.008, 0.007, 0.007, 0],
        [0.009, len, 0.006, 0.006, 0.005, 0],
        [0.006, len + 0.018, 0.0035, 0.0035, 0.003, 0],
        [-0.002, len + 0.032, 0.0015, 0.0015, 0.001, 0],
        [-0.006, len + 0.036, 0, 0, 0, 0],
      ],
      { chain: NO_BONES, around: 7, sub: 2, coat: toe },
    );
  }
  placeIn(b, F);
}

// The tail: twelve feathers in a graduated wedge, the middle pair longest, angled down behind the perch, with coverts over its root.
function tail(b, coat, tip) {
  const col = [0, 0, 0, 0],
    dir = unit(0, -0.5, -0.866),
    out = unit(0, 0.866, -0.5);
  for (let i = 0; i < 12; i++) {
    const k = (i - 5.5) / 5.5, // -1 the outer feather on the left, 1 on the right
      len = 0.5 - 0.14 * k * k,
      root = [k * 0.05, 0.37 + 0.004 * (1 - Math.abs(k)), -0.31],
      end = [root[0] + k * 0.1 + dir[0] * len, root[1] + dir[1] * len + 0.006 * (1 - Math.abs(k)), root[2] + dir[2] * len];
    coat(col, root[0], root[1], root[2], 0, 1, 0);
    feather(b, root, lerp3(root, end, 0.5), end, out, 0.036, col, tip);
  }
  for (let i = 0; i < 5; i++) {
    const k = (i - 2) / 2,
      root = [k * 0.05, 0.42, -0.25],
      end = [k * 0.07, 0.34, -0.42];
    coat(col, root[0], root[1], root[2], 0, 1, 0);
    feather(b, root, lerp3(root, end, 0.5), end, out, 0.04, col, tip, 3);
  }
}

/**
 * The head, about its pivot at the top of the neck (`CORVID_NECK`): the skull with its flat crown and deep throat under short
 * feathers and the long lanceolate hackles; the eyes; the bill, deep and pressed from the sides, its ridge curving down to a
 * hooked tip, with the line of the gape; the bristles lying forward over the nostrils.
 */
export function corvidHead(b, coat, horn, tip) {
  tube(
    b,
    [
      [0.07, -0.085, 0, 0, 0, 0],
      [0.072, -0.07, 0.045, 0.045, 0.06, 0, 2.3],
      [0.075, -0.04, 0.066, 0.06, 0.085, 0, 2.3],
      [0.078, 0.0, 0.07, 0.062, 0.085, 0, 2.3],
      [0.078, 0.035, 0.062, 0.058, 0.07, 0, 2.2],
      [0.074, 0.065, 0.048, 0.05, 0.055, 0, 2.1],
      [0.07, 0.09, 0.034, 0.04, 0.04, 0, 2],
      [0.068, 0.105, 0, 0, 0, 0],
    ],
    {
      chain: NO_BONES,
      around: 16,
      sub: 3,
      coat,
      lay: -1,
      droop: 0.5,
      fur: (out, x, y, z, nx, ny, nz, a, v) => {
        const throat = ny < -0.25 && v < 0.75 ? 1 : 0;
        if (!throat && v > 0.8) return false; // the face before the eyes is smooth
        out[0] = throat ? 0.085 : 0.022;
        out[1] = throat ? 0.3 : 0.05;
        out[2] = throat ? 0.026 : 0.016;
        out[3] = throat ? 3 : 2;
        out[4] = throat ? 1.25 : 1.1;
      },
    },
  );
  for (const s of [-1, 1]) eye(b, s * 0.056, 0.088, 0.035, 0.012, 0.012, 0.012, [0.035, 0.022, 0.016]);
  const bill = (col, x, y, z, nx, ny, nz, a) => {
    const gape = Math.abs(Math.sin(a) + 0.22) < 0.09 && z < 0.215 ? 0.35 : 1; // the line where the mandibles meet
    for (let i = 0; i < 3; i++) col[i] = horn[i] * gape * (0.9 + 0.2 * Math.max(0, ny));
    col[3] = HORN_TAG;
  };
  tube(
    b,
    [
      [0.066, 0.07, 0.028, 0.034, 0.03, 0, 2.6],
      [0.064, 0.1, 0.025, 0.031, 0.027, 0, 2.6],
      [0.06, 0.14, 0.02, 0.026, 0.021, 0, 2.4],
      [0.054, 0.18, 0.014, 0.02, 0.014, 0, 2.2],
      [0.045, 0.215, 0.008, 0.014, 0.007, 0, 2],
      [0.032, 0.24, 0.0035, 0.007, 0.002, 0, 2],
      [0.022, 0.25, 0, 0, 0, 0],
    ],
    { chain: NO_BONES, around: 12, sub: 3, coat: bill },
  );
  const col = [0, 0, 0, 0];
  for (let i = 0; i < 9; i++) {
    const around = lerp(-1.2, 1.2, i / 8),
      out = [Math.sin(around), Math.cos(around), 0],
      root = [out[0] * 0.032, 0.066 + out[1] * 0.036, 0.085],
      end = [out[0] * 0.024, 0.066 + out[1] * 0.03, 0.14 - Math.abs(around) * 0.012];
    coat(col, root[0], root[1], root[2], out[0], out[1], 0);
    feather(b, root, lerp3(root, end, 0.5), end, out, 0.011, col, tip, 2);
  }
}
