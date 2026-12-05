import { lerp, sstep } from '../math/scalar.js';
import { C } from './primitives.js';
import { EYE_TAG, tube } from './animal-skin.js';
import { almondEye } from './animal-eye.js';
import { earShell } from './animal-ear.js';
import { noseLeather } from './animal-nose.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A house cat's head (geometry/animal-cat-body.js builds the body), laid out from a real cat's skull, side and front, in
//  withers heights from the poll with its face along +z. The head is 0.35 long (a fifth of the nose-to-rump length) and 0.33 wide
//  across the cheeks (zygomatic arches), so it is broader than the face is long and a rounded wedge, not a dog's taper; its
//  muzzle is short (a quarter of its length from the eyes), ending in two rounded whisker pads each 0.07 wide, a philtrum and a
//  small triangular nose leather; its eyes are each 0.09 wide, their centres 0.14 apart, set forward at 0.23 of its length and
//  facing 20 degrees out from straight ahead, under a clear brow; and its ears stand 0.22 tall and 0.2 wide at the base on the
//  top corners of the skull, their centres 0.17 apart, tilted 15 degrees out and open to the front.
// ════════════════════════════════════════════════════════════════════════
const NOSE = [0.56, 0.31, 0.3], // the nose leather: a muted brick pink
  LIP = [0.1, 0.075, 0.07],
  RIM = [0.07, 0.055, 0.05],
  PUPIL = [0.015, 0.012, 0.012],
  EAR_IN = [0.52, 0.4, 0.38], // the bottom of the ear's cup: a dusky pink-grey
  WHISKER = [0.88, 0.86, 0.82],
  IRIS_DEFAULT = [0.3, 0.27, 0.1, 0.62, 0.53, 0.22, 0.8, 0.7, 0.36], // amber-green: the edge, the middle, the centre
  WET = 1.6,
  SLEEK = 0.52,
  NEAR_DETAIL = 2, // the detail (0 far, 1 middle, 2 near) from which the head has its brow whiskers
  // each part's tube at each detail, far to near: [points round a ring, rings to a span between stations]
  RINGS = {
    skull: [
      [8, 2],
      [14, 2],
      [18, 3],
    ],
    muzzle: [
      [6, 1],
      [8, 2],
      [12, 2],
    ],
    jaw: [
      [6, 1],
      [8, 2],
      [10, 2],
    ],
  };

// The skull from the back of the head to the face's front, each station [height, along the head, half-width, up, down]:
// rounded cranium, broad soft cheeks, gentle brow and smooth nasal bridge flowing directly into the short feline muzzle.
const SKULL = [
  [-0.105, -0.045, 0, 0, 0, 0],
  [-0.115, 0.0, 0.104, 0.096, 0.088, 0, 2.1],
  [-0.125, 0.056, 0.144, 0.12, 0.102, 0, 2.15], // ear base
  [-0.135, 0.114, 0.156, 0.12, 0.1, 0, 2.2], // widest cheeks
  [-0.146, 0.168, 0.142, 0.104, 0.09, 0, 2.15], // temples & brow
  [-0.158, 0.214, 0.114, 0.076, 0.068, 0, 2.15], // orbital plane
  [-0.17, 0.252, 0.076, 0.048, 0.044, 0, 2.1], // smooth nasal bridge into muzzle
  [-0.178, 0.278, 0, 0, 0, 0],
];
// The muzzle: short, compact feline wedge with soft paired whisker pads, projecting cleanly ahead of the eyes to a neat nose.
const MUZZLE = [
  [-0.172, 0.188, 0, 0, 0, 0.3],
  [-0.175, 0.228, 0.072, 0.044, 0.036, 0.5, 2.15],
  [-0.178, 0.272, 0.068, 0.036, 0.034, 0.8, 2.2], // soft paired whisker pads
  [-0.182, 0.304, 0.05, 0.025, 0.025, 1, 2.15],
  [-0.186, 0.32, 0.029, 0.014, 0.016, 1, 2.1], // front of lips
  [-0.188, 0.328, 0, 0, 0, 1],
];
// The lower jaw and neat chin, closed snugly under the muzzle with no hanging gap.
const JAW = [
  [-0.224, 0.095, 0, 0, 0, 0],
  [-0.221, 0.132, 0.046, 0.018, 0.02, 0.3],
  [-0.214, 0.195, 0.046, 0.018, 0.02, 1],
  [-0.207, 0.26, 0.038, 0.016, 0.016, 1],
  [-0.202, 0.296, 0.025, 0.011, 0.011, 1],
  [-0.2, 0.31, 0, 0, 0, 1],
];

/**
 * The cat head's landmarks in its own frame (withers heights from the poll, nose to +z), in fractions of the head's length.
 * @param {number} [size=1] Head scale relative to a standard house cat.
 */
function catHeadPlan(size = 1) {
  const k = size;
  return {
    size: k,
    length: 0.35 * k,
    droop: 0.06, // carried level, nose gently poised
    eye: {
      at: [0.058 * k, -0.118 * k, 0.237 * k],
      face: [0.27, 0.22, 0.937],
      wide: 0.045 * k,
      high: 0.027 * k,
      dome: 0.01 * k,
      iris: 0.022 * k,
    },
    ear: { base: [0.072 * k, -0.052 * k, 0.062 * k], height: 0.155 * k, width: 0.138 * k },
    nose: [0, -0.164 * k, 0.32 * k],
    hinge: [0, -0.198, 0.085].map(v => v * k),
    lip: [0, -0.186 * k, 0.265 * k],
  };
}

// A fine whisker: a two-ribbon strand from the root along dir, drooping a little, bright whichever way it is seen.
function whisker(b, root, dir, drop, len, width, bone) {
  const mx = root[0] + dir[0] * len * 0.55,
    my = root[1] + dir[1] * len * 0.55 - drop * 0.35,
    mz = root[2] + dir[2] * len * 0.55,
    tx = root[0] + dir[0] * len,
    ty = root[1] + dir[1] * len - drop,
    tz = root[2] + dir[2] * len,
    h0 = width * 0.5,
    h1 = width * 0.32,
    h2 = width * 0.1,
    v = (x, y, z) => [x, y, z, 0, 0.92, 0.38, WHISKER[0], WHISKER[1], WHISKER[2]],
    // both windings, with a normal turned up to the light, so a single-sided material never loses a whisker
    quad = (A, B, C, D) => {
      for (const P of [A, B, C, A, C, D, A, C, B, A, D, C]) b.raw(P[0], P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[8], bone, bone, 1);
    };
  quad(v(root[0], root[1] + h0, root[2]), v(mx, my + h1, mz), v(mx, my - h1, mz), v(root[0], root[1] - h0, root[2]));
  quad(v(mx, my + h1, mz), v(tx, ty + h2, tz), v(tx, ty - h2, tz), v(mx, my - h1, mz));
}

/**
 * Builds the house cat's head on the builder `b` (whose matrix `b.M` is already set to the head's frame).
 * @param {object} b GeometryBuilder with bone arrays enabled.
 * @param {object} H Head plan from `catHeadPlan`.
 * @param {object} L Look options (`eye`, `pupil`, `c1`, `c2`, `c3`).
 * @param {(region: number) => Function} coat Coat painter from `catCoatOf` (animal-cat-body.js).
 * @param {number} detail Level of detail: 0 far, 1 middle, 2 near.
 */
function catHead(b, H, L, coat, detail) {
  const k = H.size,
    skin = coat(1),
    pale = (col, amount) => {
      for (let i = 0; i < 3; i++) col[i] = lerp(col[i], Math.min(0.92, col[i] * 0.5 + 0.42), amount);
    },
    dark = (col, c, amount) => {
      for (let i = 0; i < 3; i++) col[i] = lerp(col[i], c[i], amount);
    },
    // the face: gently paler over the whisker pads and chin, a delicate dark line along the lips and philtrum, and soft tabby cheek streaks
    face = (col, x, y, z, nx, ny, nz, a, v) => {
      skin(col, x, y, z, nx, ny, nz, a, v);
      pale(col, sstep(0.225 * k, 0.285 * k, z) * sstep(-0.13 * k, -0.18 * k, y) * 0.42);
      dark(
        col,
        LIP,
        Math.min(
          1,
          sstep(0.0022 * k, 0.0006 * k, Math.abs(y + 0.192 * k + (z - 0.215 * k) * 0.22)) *
            sstep(0.01 * k, 0.028 * k, Math.abs(x)) *
            sstep(0.215 * k, 0.235 * k, z) +
            sstep(0.0032 * k, 0.0, Math.abs(x)) * sstep(0.268 * k, 0.284 * k, z) * sstep(-0.165 * k, -0.19 * k, y),
        ),
      );
      col[3] = SLEEK;
    };
  const at = S => S.map(s => s.map(v => v * k));
  tube(b, at(SKULL), {
    chain: [BONE.head, BONE.lip],
    around: RINGS.skull[detail][0],
    sub: RINGS.skull[detail][1],
    coat: face,
    // gentle brow ridge over each eye and a subtle orbital plane so the lower lid sits flush without clipping into the cheek
    warp: (Q, q) => {
      const x = Q[q],
        y = Q[q + 1],
        z = Q[q + 2],
        brow = sstep(0.044 * k, 0.012 * k, Math.hypot(Math.abs(x) - 0.064 * k, (y + 0.068 * k) * 1.3, (z - 0.205 * k) * 0.8)),
        orbit = sstep(0.048 * k, 0.014 * k, Math.hypot(Math.abs(x) - 0.058 * k, (y + 0.12 * k) * 1.15, (z - 0.232 * k) * 0.9));
      Q[q + 1] += 0.004 * k * brow;
      Q[q + 2] += 0.006 * k * brow - 0.009 * k * orbit;
    },
  });
  // the muzzle: two soft whisker pads swell out of its sides, with a delicate philtrum down its front middle
  tube(b, at(MUZZLE), {
    chain: [BONE.head, BONE.lip],
    around: RINGS.muzzle[detail][0],
    sub: RINGS.muzzle[detail][1],
    coat: face,
    warp: (Q, q) => {
      const x = Q[q],
        y = Q[q + 1],
        z = Q[q + 2],
        pad = sstep(0.03 * k, 0.009 * k, Math.hypot(Math.abs(x) - 0.042 * k, (y + 0.188 * k) * 1.25, (z - 0.264 * k) * 1.5)),
        philtrum = sstep(0.0055 * k, 0, Math.abs(x)) * sstep(0.266 * k, 0.286 * k, z) * sstep(-0.162 * k, -0.19 * k, y);
      Q[q] += Math.sign(x) * 0.006 * k * pad;
      Q[q + 2] += 0.006 * k * pad - 0.007 * k * philtrum;
    },
  });
  // the lower jaw, softly pale at the chin
  tube(b, at(JAW), {
    chain: [BONE.head, BONE.jaw],
    around: RINGS.jaw[detail][0],
    sub: RINGS.jaw[detail][1],
    coat: (col, x, y, z, nx, ny, nz, a, v) => {
      skin(col, x, y, z, nx, ny, nz, a, v);
      pale(col, sstep(0.17 * k, 0.25 * k, z) * 0.5);
      col[3] = SLEEK;
    },
  });
  // the nose leather on the muzzle's front, where the nose bridge comes down to the lips
  b.bone = BONE.head;
  noseLeather(b, {
    at: H.nose,
    face: [0, 0.22, 0.975],
    up: [0, 0.975, -0.22],
    wide: 0.022 * k,
    high: 0.016 * k,
    depth: 0.008 * k,
    colour: L.nose ?? NOSE,
    tag: WET,
    bone: BONE.head,
    segments: [6, 8, 12][detail],
  });
  // the eyes: a vertical slit pupil in a warm amber-green iris, outer corners raised symmetrically on both sides
  const { eye, ear } = H,
    // the iris from its edge to its centre: the look's one colour (a hex, or linear) with its shade and its light, or the default's
    given = L.eye === undefined ? null : [L.eye].flat().flatMap(v => (v > 1 ? C(v) : v)),
    irisColours = given
      ? [given.map(v => v * 0.5), given, given.map(v => Math.min(1, v * 1.25))]
      : [IRIS_DEFAULT.slice(0, 3), IRIS_DEFAULT.slice(3, 6), IRIS_DEFAULT.slice(6, 9)];
  [-1, 1].forEach(s => {
    almondEye(b, {
      at: [s * eye.at[0], eye.at[1], eye.at[2]],
      face: [s * eye.face[0], eye.face[1], eye.face[2]],
      up: [-s * 0.06, 0.975, -0.215],
      turn: s * 0.16,
      wide: eye.wide,
      high: eye.high,
      dome: eye.dome,
      iris: eye.iris,
      rim: RIM,
      irisColours,
      pupil: PUPIL,
      pupilSize: L.pupil === false ? [0.002 * k, 0.002 * k] : [0.0055 * k, 0.019 * k],
      glint: 0.14,
      segments: [6, 10, 16][detail],
      tag: EYE_TAG,
      lidTag: SLEEK,
      bone: BONE.head,
    });
    // whiskers from the pad, fanning out and back, and two above the eye
    if (detail >= 1) {
      b.bone = BONE.head;
      b.tv = SLEEK;
      const n = detail === NEAR_DETAIL ? 4 : 3;
      for (let w = 0; w < n; w++) {
        const u = w / (n - 1) - 0.5,
          root = [s * (0.044 + 0.004 * u) * k, (-0.178 + 0.02 * u) * k, (0.29 - 0.005 * Math.abs(u)) * k],
          dir = [s * (0.93 - Math.abs(u) * 0.1), 0.1 - 0.22 * u, -0.22 - 0.08 * Math.abs(u)],
          dl = Math.hypot(dir[0], dir[1], dir[2]);
        whisker(b, root, [dir[0] / dl, dir[1] / dl, dir[2] / dl], 0.02 * k, (0.19 + 0.028 * (w % 2)) * k, 0.0032 * k, BONE.head);
      }
      if (detail === NEAR_DETAIL)
        for (let w = 0; w < 2; w++)
          whisker(
            b,
            [s * (0.062 + 0.018 * w) * k, (-0.068 + 0.007 * w) * k, 0.195 * k],
            [s * (0.55 + 0.25 * w), 0.6, -0.45],
            0.01 * k,
            0.09 * k,
            0.0028 * k,
            BONE.head,
          );
    }
    // the ear: a thin cupped triangular shell seated cleanly into the top corner of the cranium; across = front × up points
    // toward -x on both sides, so slope and tilt are signed by s to keep left and right ears mirror-symmetric.
    const base = [s * ear.base[0], ear.base[1], ear.base[2]],
      up = [s * 0.23, 0.968, 0.09],
      front = [s * 0.24, 0.1, 0.965],
      across = [front[1] * up[2] - front[2] * up[1], front[2] * up[0] - front[0] * up[2], front[0] * up[1] - front[1] * up[0]], // front × up
      unit = v => {
        const l = Math.hypot(v[0], v[1], v[2]) || 1;
        return [v[0] / l, v[1] / l, v[2] / l];
      },
      root = [0, 0, 0, 0];
    skin(root, base[0], base[1] + 0.04 * k, base[2], s * 0.3, 0.9, 0.2);
    const outer = root.slice(0, 3);
    earShell(b, {
      base,
      up: unit(up),
      across: unit(across),
      front: unit(front),
      height: ear.height,
      width: ear.width,
      cup: 0.24,
      lean: 0.05,
      tilt: -s * 0.06,
      slope: s * 0.32,
      thick: 0.014 * k,
      inner: [lerp(outer[0], EAR_IN[0], 0.65), lerp(outer[1], EAR_IN[1], 0.65), lerp(outer[2], EAR_IN[2], 0.65)],
      outer,
      tag: SLEEK,
      bone: s < 0 ? BONE.earL : BONE.earR,
      rows: [3, 4, 6][detail],
      cols: [2, 3, 4][detail],
    });
  });
}

export { catHead, catHeadPlan };
