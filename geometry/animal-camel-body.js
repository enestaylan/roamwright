import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { tube } from './animal-skin.js';
import { haunchStations } from './animal-haunch.js';
import { CALLUS, HIDE_TAG, PAD, PAD_TAG, camelHead } from './animal-camel-head.js';
import { camelPack } from './animal-camel-pack.js';
import { BONE, LEGS } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A dromedary camel built on the four-legged skeleton (motion/quadruped.js): nose to +z, feet at y = 0, laid out in withers
//  heights (1.85 m). Deep chest and tucked flank over narrow sloping hips, one fat hump over the ribcage, convex sloping croup
//  with a thin tufted tail to the hock, low U-curved neck rising to a level head (animal-camel-head.js), long thighs joined high
//  under a flank fold, paired stifle-hock hind legs, calloused kneeling pads (brisket, elbows, knees, stifles), and broad flat
//  soft two-toed foot pads with small front nails. Near-white base coat so an instance colour tints sand, cream or brown.
// ════════════════════════════════════════════════════════════════════════
const WITHERS = 1.85, // metres at the shoulder; the hump crown stands ~33 cm higher
  COAT = [0.88, 0.84, 0.77], // near white: the herd's tint gives the colour
  zF = 0.33, // where the fore feet stand along the body,
  zH = -0.4, // and the hind ones
  GRAZE_BEND = [0.85, 0.75, -0.95], // neck lowered from base, upper half and head bent to scrub (motion/animal-bearing.js)
  GIRTH = 1,
  BONE_W = 1;

// How a camel's legs go, and its gaits (motion/quadruped.js): walks and paces with the two legs of one side swinging near together.
// Hind legs use paired stifle/hock linkage so the hock stays cleanly behind the stifle and never buckles or splays.
const HABITS = {
  fore: { follow: 0.9, heel3: 0.08, fold3: 1.15, heel4: 0.55, fold4: 0.65, sink: 0.06, glide: 0.12 },
  hind: { follow: 0.65, heel3: 0.18, fold3: 0.25, heel4: 0.55, fold4: 0.5, sink: 0.06, glide: 0, paired: true, thigh: 0.45 },
  crouch: 0.015,
  gaits: [
    [0.1, 0.6, 0.72, [0.12, 0.62, 0, 0.5], 0.008, 0.06, 0.015],
    [1.0, 0.85, 0.62, [0.12, 0.62, 0, 0.5], 0.012, 0.1, 0.02],
    [1.4, 0.9, 0.46, [0.03, 0.53, 0, 0.5], 0.03, 0.12, 0.02],
    [2.2, 0.95, 0.38, [0, 0.5, 0, 0.5], 0.05, 0.15, 0.03],
  ],
};

/** The squareness of the rump's sections: gently full so the narrow camel quarters round smoothly into the lean thighs. */
const RUMP_SQUARE = 2.6;

// Where the joints are, in withers heights: [y, z] in the body's upright plane. Real proportions of a dromedary: the hip joint
// 0.87, the stifle 0.54 (free of the body, below the flank's floor, 0.13 ahead of the hip), the hock 0.37 (0.06 behind the hip),
// the elbow 0.59 and the knee 0.35; the hind legs set close together (0.075 to each side of the midline, the fore ones 0.115).
const A = {
  sx: 0.115 * GIRTH,
  hx: 0.075 * GIRTH,
  shoulder: [0.89, zF - 0.01],
  elbow: [0.59, zF - 0.05],
  knee: [0.35, zF - 0.005],
  fetlock: [0.095, zF + 0.005],
  hoof: [0, zF + 0.055],
  hip: [0.87, zH + 0.02],
  stifle: [0.55, zH + 0.115],
  hock: [0.37, zH - 0.068],
  hindFetlock: [0.095, zH - 0.015],
  hindHoof: [0, zH + 0.035],
  neck: [0.78, zF + 0.14], // neck root low on the chest front
  bow: [0.76, zF + 0.32], // low point of the U-curve
  poll: [1.14, zF + 0.56],
  dock: [0.795, zH - 0.115], // tail root set cleanly in the sloping convex croup
  // the rump's section at the hips (the ring over them in trunkStations), for the thigh to hang inside (geometry/animal-haunch.js)
  rump: { y: 0.775, h: 0.145, w: 0.115 * GIRTH, n: RUMP_SQUARE },
};

// The bones' joints and the feet, in metres (as cattle's, animal-cattle-body.js).
function jointsAt(K, headAt) {
  const at = (x, q) => [x * K, q[0] * K, q[1] * K],
    joints = [];
  joints[BONE.root] = at(0, [0.88, -0.04]);
  joints[BONE.hips] = at(0, [0.89, -0.2]);
  joints[BONE.chest] = at(0, [0.94, 0.12]);
  joints[BONE.neck] = at(0, A.neck);
  joints[BONE.neck2] = at(0, A.bow);
  joints[BONE.head] = at(0, A.poll);
  joints[BONE.jaw] = headAt(0, -0.03, 0.08);
  joints[BONE.earL] = headAt(-0.045, 0.03, -0.01);
  joints[BONE.earR] = headAt(0.045, 0.03, -0.01);
  joints[BONE.lip] = headAt(0, -0.03, 0.29);
  [-1, 1].forEach((s, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[f] = at(s * A.sx, A.shoulder);
    joints[f + 1] = at(s * A.sx, A.elbow);
    joints[f + 2] = at(s * A.sx, A.knee);
    joints[f + 3] = at(s * A.sx, A.fetlock);
    joints[h] = at(s * A.hx, A.hip);
    joints[h + 1] = at(s * A.hx, A.stifle);
    joints[h + 2] = at(s * A.hx, A.hock);
    joints[h + 3] = at(s * A.hx, A.hindFetlock);
  });
  joints[BONE.tail] = at(0, A.dock);
  joints[BONE.tail + 1] = at(0, [A.dock[0] - 0.18, A.dock[1] - 0.025]);
  joints[BONE.tail + 2] = at(0, [A.dock[0] - 0.35, A.dock[1] - 0.03]);
  joints[BONE.crest] = at(0, [1.15, 0.02]);
  return { joints, feet: [at(-A.sx, A.hoof), at(A.sx, A.hoof), at(-A.hx, A.hindHoof), at(A.hx, A.hindHoof)] };
}

// Coat shading: paler belly and inner legs, subtle dust low down, calloused brisket and elbows, value-noise mottling.
const hideWith = vnoise => (col, x, y, z, nx, ny) => {
  const under = 0.07 * sstep(-0.3, -0.9, ny),
    dust = 0.09 * sstep(0.28, 0.05, y),
    mottle = 0.055 * (vnoise(x * 19 + z * 7, y * 23, 391) - 0.5),
    brisket = sstep(0.085, 0.03, Math.hypot(x * 0.75, y - 0.505, (z - 0.21) * 0.65)),
    elbow = sstep(0.042, 0.014, Math.hypot(Math.abs(x) - A.sx - 0.025, y - A.elbow[0], z - A.elbow[1] + 0.025)),
    pad = Math.max(brisket, elbow);
  for (let i = 0; i < 3; i++) col[i] = lerp(COAT[i] * (1 + under - dust + mottle), CALLUS[i], pad);
  col[3] = lerp(HIDE_TAG, PAD_TAG, pad);
};

// The hump: a single mass of fat seated over the middle ribcage, narrower than the barrel, its crown about a fifth of the withers
// height above the back line.
const HUMP = { rise: 0.23, z: -0.04, long: 0.205, half: 0.15 };
function humpLift(x, y, z, pad = 0) {
  const across = Math.max(0, 1 - (Math.abs(x) / (HUMP.half + pad)) ** 2),
    along = (z - HUMP.z) / HUMP.long;
  return HUMP.rise * Math.exp(-(along * along) * (0.65 + along * along)) * across ** 0.72 * sstep(0.76, 0.92, y);
}

// Trunk stations from a narrow rump, a short slope behind the hump, tucked flank, deep chest and low-U neck to poll. Real
// proportions, in withers heights: the back line 0.98 under the hump, falling over a short rump to the tail root at 0.80; the
// floor rising from the belly (0.50) to the flank (0.60) and the rump's floor (0.68), so the stifle (0.54) hangs free; the hips
// (0.11 to each side) the widest point of the hindquarters, the buttocks flat (fuller sections), the ribs the widest of all (0.17).
// Station 0's y (0.745) sits monotonically below station 1's center (0.748) and station 2's (0.763) so the rear spline closes
// into a smooth convex sloping croup with no pit or dimple under the tail root.
function trunkStations() {
  const ring = (z, top, bottom, w, bone, sq = 2.3) => [(top + bottom) / 2, z, w * GIRTH, (top - bottom) / 2, (top - bottom) / 2, bone, sq],
    neck = (y, z, w, up, bone, low = up) => [y, z, w, up, low, bone, 2.1];
  return [
    [0.745, zH - 0.142, 0, 0, 0, 0],
    ring(zH - 0.11, 0.805, 0.69, 0.058, 0, 2.25),
    ring(zH - 0.045, 0.865, 0.66, 0.092, 0, 2.45),
    [A.rump.y, zH + 0.05, A.rump.w, A.rump.h, A.rump.h, 0.12, A.rump.n], // the rump's section the thigh hangs inside
    ring(zH + 0.18, 0.955, 0.6, 0.14, 0.38, 2.8),
    ring(-0.08, 0.98, 0.545, 0.16, 0.6, 2.6),
    ring(0.06, 0.985, 0.51, 0.17, 0.85, 2.5),
    ring(0.19, 0.98, 0.5, 0.165, 1.0, 2.5),
    ring(0.29, 0.96, 0.53, 0.15, 1.0, 2.3),
    ring(zF + 0.06, 0.925, 0.6, 0.122, 1.35, 2.1),
    neck(0.77, zF + 0.14, 0.092, 0.112, 1.9, 0.125),
    neck(0.755, zF + 0.23, 0.075, 0.088, 2.35, 0.095),
    neck(0.765, zF + 0.32, 0.064, 0.074, 2.8, 0.08),
    neck(0.825, zF + 0.405, 0.057, 0.066, 3.2, 0.07),
    neck(0.925, zF + 0.475, 0.052, 0.06, 3.55, 0.062),
    neck(1.035, zF + 0.525, 0.049, 0.056, 3.85, 0.056),
    neck(1.115, zF + 0.552, 0.047, 0.052, 4.0, 0.052),
    [A.poll[0] + 0.02, A.poll[1] + 0.005, 0.036, 0.034, 0.04, 4],
    [A.poll[0] + 0.04, A.poll[1] + 0.015, 0, 0, 0, 4],
  ];
}

// Sculpted anatomy under the hide: hump, brisket pedestal pad, shoulder blades, hip hooks, hollow flank, spine ridge.
function bodyWarp(Q, q) {
  const x = Q[q],
    y = Q[q + 1],
    z = Q[q + 2],
    ax = Math.abs(x),
    blade = sstep(0.09, 0.0, Math.hypot(ax - 0.13, y - 0.87, (z - zF + 0.01) * 0.6)),
    hook = sstep(0.065, 0.0, Math.hypot(ax - 0.085, y - 0.88, z - zH - 0.04)),
    flank = sstep(0.12, 0.02, Math.hypot(y - 0.76, (z - zH - 0.22) * 0.7)) * sstep(0.07, 0.14, ax),
    brisketPad = sstep(0.09, 0.02, Math.hypot(ax * 0.9, y - 0.505, (z - 0.2) * 0.75)) * sstep(0.55, 0.505, y),
    spine =
      sstep(0.03, 0, ax) *
      sstep(0.92, 0.98, y) *
      (sstep(-0.42, -0.3, z) * sstep(-0.18, -0.26, z) + sstep(0.18, 0.24, z) * sstep(0.36, 0.3, z));
  Q[q] += Math.sign(x) * (0.014 * blade + 0.014 * hook - 0.016 * flank);
  Q[q + 1] += 0.008 * blade + 0.01 * hook + 0.008 * spine - 0.018 * brisketPad + (z < 0.4 ? humpLift(x, y, z) : 0);
}

// Subtle woollier coat on the hump crown and upper shoulders (fine locks that blend without jagged dark triangles on the throat).
const shagWith = vnoise => (out, x, y, z, nx, ny) => {
  const hump = sstep(1.07, 1.16, y) * sstep(-0.18, -0.07, z) * sstep(0.16, 0.07, z),
    throat = sstep(-0.5, -0.9, ny) * sstep(zF + 0.2, zF + 0.28, z) * sstep(zF + 0.42, zF + 0.35, z),
    grow = Math.max(hump * 0.75, throat * 0.42);
  if (grow < 0.24) return false;
  out[0] = grow * 0.013 * (0.85 + 0.3 * vnoise(x * 50, z * 50, 393));
  out[1] = 0.1 + 0.1 * hump;
  out[2] = 0.02;
  out[3] = 1;
  out[4] = 1.02;
  return true;
};

// A hind leg's thigh as rounded slices (geometry/animal-haunch.js): height, front edge, back edge, half-width, lean, squareness,
// level. A dromedary's thigh is lean, rounded and high-set: it emerges tangentially from the narrow sloping rump, carries the
// stifle clear below the tucked flank, and tapers cleanly back along the tibia to a crisp backward-pointing hock.
const THIGH = [
  [0.87, A.hip[1] + 0.05, A.hip[1] - 0.06, 0, -0.032, 2], // closed inside the upper rump
  [0.79, A.hip[1] + 0.08, A.hip[1] - 0.09, 0.042, -0.022, 2], // rounded upper thigh
  [0.68, A.hip[1] + 0.105, A.hip[1] - 0.095, 0.044, -0.012, 2], // lean muscular mid-thigh flush-tangent with narrow rump
  [A.stifle[0], A.stifle[1] + 0.03, lerp(A.hip[1] - 0.09, A.stifle[1] - 0.08, 0.42), 0.035, -0.004, 2], // free rounded stifle
  [
    lerp(A.stifle[0], A.hock[0], 0.42),
    lerp(A.stifle[1], A.hock[1], 0.45) + 0.026,
    lerp(A.stifle[1] - 0.085, A.hock[1] - 0.042, 0.56),
    0.026,
    0,
    2,
  ], // slender backward-sloping camel gaskin
  [lerp(A.stifle[0], A.hock[0], 0.76), lerp(A.stifle[1], A.hock[1], 0.8) + 0.022, A.hock[1] - 0.038, 0.023, 0, 2], // Achilles
];

// A leg from shoulder or high muscular thigh to fetlock, then sloping pastern and broad flat soft two-toed foot pad.
function leg(b, q, s, hind, hide) {
  const t = BONE_W,
    i = (hind ? 2 : 0) + (s > 0 ? 1 : 0),
    f = LEGS[i],
    mix = (P, R, k, dz = 0) => [P[0] + (R[0] - P[0]) * k, P[1] + (R[1] - P[1]) * k + dz],
    at = (P, w, front, back, bone, lean = 0, level = 0) => [P[0], P[1], w * t, front * t, back * t, bone, 2.2, lean, level],
    pad = hind ? A.stifle : A.knee,
    coat = (col, x, y, z, nx, ny) => {
      hide(col, x, y, z, nx, ny);
      const callus = sstep(0.048, 0.018, Math.hypot(y - pad[0], z - pad[1] - (hind ? 0.018 : 0.024)));
      for (let k = 0; k < 3; k++) col[k] = lerp(col[k], CALLUS[k], callus);
      col[3] = lerp(col[3], PAD_TAG, callus);
    };
  const S = hind
    ? [
        // the rounded lean thigh & gaskin (above), then the crisp backward camel hock and slender cannon to the fetlock
        ...haunchStations(THIGH, { x: A.hx, hip: A.hip[0], stifle: A.stifle[0], hock: A.hock[0] }, A.rump, q === 0),
        at(A.hock, 0.024, 0.025, 0.044, 2.5, 0, 1),
        at(mix(A.hock, A.hindFetlock, 0.3), 0.018, 0.019, 0.023, 3, 0, 0.4),
        at(mix(A.hock, A.hindFetlock, 0.82), 0.017, 0.018, 0.021, 3),
        at(A.hindFetlock, 0.022, 0.023, 0.026, 3),
        [A.hindFetlock[0] - 0.018, A.hindFetlock[1] + 0.01, 0, 0, 0, 3],
      ]
    : [
        [0.9, zF - 0.03, 0, 0, 0, 0, 2, -0.06],
        [0.855, zF - 0.025, 0.04, 0.064, 0.074, 0.2, 2.1, -0.048],
        at(mix(A.shoulder, A.elbow, 0.3), 0.045, 0.064, 0.076, 0.65, -0.026),
        at(mix(A.shoulder, A.elbow, 0.68), 0.041, 0.054, 0.065, 1.05, -0.01),
        at(A.elbow, 0.037, 0.044, 0.054, 1.5, 0.002),
        at(mix(A.elbow, A.knee, 0.3), 0.031, 0.036, 0.038, 2),
        at(mix(A.elbow, A.knee, 0.82), 0.022, 0.024, 0.025, 2),
        at(A.knee, 0.026, 0.032, 0.026, 2.5),
        at(mix(A.knee, A.fetlock, 0.25), 0.018, 0.019, 0.022, 3),
        at(mix(A.knee, A.fetlock, 0.82), 0.017, 0.018, 0.021, 3),
        at(A.fetlock, 0.022, 0.023, 0.026, 3),
        [A.fetlock[0] - 0.018, A.fetlock[1] + 0.01, 0, 0, 0, 3],
      ];
  const x = s * (hind ? A.hx : A.sx),
    F = hind ? A.hindFetlock : A.fetlock,
    H = hind ? A.hindHoof : A.hoof;
  tube(b, S, {
    x,
    side: s,
    chain: [hind ? BONE.hips : BONE.chest, f, f + 1, f + 2],
    around: [6, 8, 10][q],
    sub: [1, 2, 3][q],
    coat,
    droop: 0.6,
  });
  // Sloping pastern joining the fetlock cleanly down into the top of the foot pad.
  tube(
    b,
    [
      [F[0] + 0.012, F[1] - 0.005, 0, 0, 0, 0],
      [F[0], F[1], 0.022 * t, 0.023 * t, 0.025 * t, 0.3],
      [0.056, lerp(F[1], H[1], 0.45), 0.022 * t, 0.023 * t, 0.024 * t, 0.9],
      [0.028, lerp(F[1], H[1], 0.82), 0.028 * t, 0.028 * t, 0.026 * t, 1],
      [0.014, H[1] - 0.002, 0, 0, 0, 1],
    ],
    {
      x,
      side: s,
      chain: [f + 2, f + 3],
      around: [6, 8, 10][q],
      sub: [1, 1, 2][q],
      coat: hide,
    },
  );
  // Broad soft two-toed camel foot pad: lofted horizontally along +z with a flat sole on y = 0, a gentle front toe cleft, and
  // two small dark nails sitting on the front edge of the two toes (never an upturned hoof cup).
  const foot = (col, px, py, pz, nx, ny) => {
    hide(col, px, py, pz, nx, ny);
    const sole = sstep(0.016, 0.005, py),
      dx = Math.abs(px - x),
      nail = sstep(H[1] + 0.038, H[1] + 0.056, pz) * sstep(0.005, 0.024, dx) * sstep(0.036, 0.026, dx) * sstep(0.03, 0.01, py);
    for (let k = 0; k < 3; k++) col[k] = lerp(lerp(col[k], PAD[k], sole * 0.85), PAD[k] * 0.42, nail);
    col[3] = lerp(col[3], PAD_TAG, Math.max(sole, nail));
  };
  tube(
    b,
    [
      [0.018, H[1] - 0.048, 0, 0, 0, 0],
      [0.018, H[1] - 0.042, 0.032 * t, 0.017 * t, 0.018 * t, 0, 2.1],
      [0.018, H[1] - 0.016, 0.048 * t, 0.022 * t, 0.018 * t, 0, 2.2],
      [0.018, H[1] + 0.018, 0.053 * t, 0.021 * t, 0.018 * t, 0, 2.2],
      [0.015, H[1] + 0.048, 0.046 * t, 0.016 * t, 0.015 * t, 0, 2.1],
      [0.012, H[1] + 0.062, 0.026 * t, 0.01 * t, 0.012 * t, 0, 2.0],
      [0.012, H[1] + 0.068, 0, 0, 0, 0],
    ],
    {
      x,
      side: s,
      chain: [f + 3],
      around: [6, 8, 12][q],
      sub: [1, 1, 2][q],
      coat: foot,
      warp: (Q, k) => {
        const cleft = sstep(0.011, 0, Math.abs(Q[k] - x)) * sstep(H[1] + 0.022, H[1] + 0.062, Q[k + 2]);
        Q[k + 2] -= 0.016 * cleft;
        Q[k + 1] = Math.max(0, Q[k + 1] - 0.005 * cleft);
      },
    },
  );
}

// Thin round tail rooted cleanly into the sloping croup, hanging down to the hock and ending in a soft dark hair tuft.
function tail(b, q, hide) {
  const D = A.dock,
    hair = (col, x, y, z, nx, ny) => {
      hide(col, x, y, z, nx, ny);
      const tuft = sstep(0.56, 0.47, y);
      for (let i = 0; i < 3; i++) col[i] = lerp(col[i], COAT[i] * 0.42, tuft);
      col[3] = lerp(HIDE_TAG, 0.3, tuft);
    };
  tube(
    b,
    [
      [D[0] + 0.02, D[1] + 0.035, 0, 0, 0, 0],
      [D[0] - 0.005, D[1] + 0.005, 0.018, 0.018, 0.018, 0.5],
      [D[0] - 0.075, D[1] - 0.026, 0.013, 0.013, 0.013, 1],
      [D[0] - 0.19, D[1] - 0.036, 0.01, 0.01, 0.01, 1.5],
      [D[0] - 0.3, D[1] - 0.036, 0.012, 0.012, 0.012, 2.2],
      [D[0] - 0.39, D[1] - 0.032, 0.018, 0.018, 0.018, 2.9],
      [D[0] - 0.45, D[1] - 0.028, 0, 0, 0, 3],
    ],
    {
      chain: [BONE.hips, BONE.tail, BONE.tail + 1, BONE.tail + 2],
      around: [5, 6, 8][q],
      sub: [1, 2, 2][q],
      coat: hair,
      lay: 1,
      fur:
        q > 0 &&
        ((out, x, y) => {
          if (y > D[0] - 0.3) return false;
          out[0] = 0.055;
          out[1] = 0.08;
          out[2] = 0.014;
          out[3] = q > 1 ? 2 : 1;
          out[4] = 0.78;
          return true;
        }),
    },
  );
}

const HEAD_DIP = 0.3; // radians the face slopes down from level
/** Where the head hangs from the poll, carried near level: a matrix from the head's own frame to the body's, in metres. */
function headMatrix(K) {
  return new THREE.Matrix4()
    .makeTranslation(0, A.poll[0] * K, A.poll[1] * K)
    .multiply(new THREE.Matrix4().makeRotationX(HEAD_DIP))
    .multiply(new THREE.Matrix4().makeScale(K, K, K));
}

/**
 * The arrays of one version of a camel's skinned mesh, as `GeometryBuilder.build(true)` gives them, standing at the origin with
 * its nose to +z. Its coat is near white, for an instance's colour to tint.
 * @param {number} q Its detail: 0 far, 1 between, 2 near.
 * @param {boolean} packed With a pack camel's load.
 * @param {(x: number, y: number, seed: number) => number} vnoise Value noise for its coat's mottling and long hair (math/noise.js).
 * @param {{ blanket?: number[], rugs?: number[][] }} [colours] The load's blanket and rugs, linear [r, g, b].
 */
function camelMesh(q, packed, vnoise, colours) {
  const b = new GB(),
    K = WITHERS,
    hide = hideWith(vnoise);
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  b.M = new THREE.Matrix4().makeScale(K, K, K);
  tube(b, trunkStations(), {
    chain: [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    around: [12, 16, 22][q],
    sub: [2, 3, 3][q],
    coat: hide,
    warp: bodyWarp,
    fur: q > 0 && shagWith(vnoise),
    droop: 0.5,
  });
  for (const s of [-1, 1]) {
    leg(b, q, s, false, hide);
    leg(b, q, s, true, hide);
  }
  tail(b, q, hide);
  if (packed) camelPack(b, q, humpLift, colours);
  b.M = headMatrix(K);
  camelHead(b, q, hide);
  b.M = null;
  return b.build(true);
}

export { GRAZE_BEND, HABITS, WITHERS, camelMesh, headMatrix, jointsAt };
