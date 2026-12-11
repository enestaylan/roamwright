import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { TRS } from './primitives.js';
import { SHAPES } from './animal-shapes.js';
import { tube } from './animal-skin.js';
import { haunchStations } from './animal-haunch.js';
import { LIMB, TAIL, TRUNK, breedOf, coatOf, hair } from './animal-canine-breeds.js';
import { BLACK, SMOOTH, head, headPlan } from './animal-canine-head.js';
import { BONE, LEGS, makeRig } from '../motion/quadruped.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from './animal-options.js';
import { catBodies, catRig } from './animal-cat-body.js';

// ════════════════════════════════════════════════════════════════════════
//  A canine's body (rendering/animal-canine-figure.js puts it together): its plan from the look, where its joints are, and the arrays of its near and far
//  meshes. Arithmetic only, so a pool's workers can build it ahead of need.
// ════════════════════════════════════════════════════════════════════════
const WITHERS = 1.42, // a canine's withers in model units, before the figure's own size
  NEAR = 2, // the details of a canine's skins: 2 near (its coat's locks, teeth and claws), 1 middle (finer rings, bare), 0 far
  // each part's tube at each detail, far to near: [points round a ring, rings to a span between stations]
  RINGS = {
    trunk: [
      [10, 2],
      [18, 2],
      [20, 3],
    ],
    leg: [
      [6, 1],
      [8, 2],
      [10, 3],
    ],
    tail: [
      [5, 1],
      [6, 2],
      [8, 2],
    ],
  };

// How a canine's legs go, and its gaits: [speed against leg length, stance travel, duty, footfalls (fore left, fore right, hind left,
// hind right), rise, lift, flex] (motion/quadruped.js). A walk in lateral sequence, a trot on the diagonals, a gallop with both flights.
const HABITS = {
  fore: { follow: 0.85, heel3: 0.35, fold3: 0.85, heel4: 0.7, fold4: 0.9, sink: 0, glide: 0.14 },
  hind: { follow: 0.55, heel3: 0.35, fold3: 0.28, heel4: 0.65, fold4: 0.75, sink: 0, glide: 0, paired: true, thigh: 0.52 },
  crouch: 0.05,
  gaits: [
    [0.1, 0.42, 0.7, [0.25, 0.75, 0, 0.5], 0.02, 0.07, 0.03],
    [0.55, 0.62, 0.62, [0.25, 0.75, 0, 0.5], 0.03, 0.09, 0.04],
    [0.78, 0.62, 0.48, [0.5, 0, 0, 0.5], 0.07, 0.12, 0.05],
    [1.35, 0.7, 0.4, [0.5, 0, 0, 0.5], 0.09, 0.15, 0.08],
    [1.75, 0.72, 0.3, [0.5, 0.62, 0, 0.1], 0.12, 0.22, 0.4],
    [3.2, 0.8, 0.23, [0.5, 0.62, 0, 0.1], 0.14, 0.26, 0.5],
  ],
};

// Where the joints are, in withers heights: [y, z] in the body's upright plane; and the rump's section at the hips, for the thigh
// to hang inside (geometry/animal-haunch.js).
const RUMP_SQUARE = 2.6; // gently full rump so the muscular canine thigh merges smoothly without looking boxy
function anatomy(p) {
  const e = p.leg,
    low = Math.max(0, 0.42 - e), // short-legged breeds (such as a rat) drop their belly closer to the ground
    zF = 0.4 * p.long,
    zH = -0.56 * p.long,
    carriage = lerp(0.2, 1.1, p.neck[2]),
    reach = 0.4 * p.neck[0],
    neck = [0.87 - low * 1.1, zF + 0.09],
    tailSlope = lerp(0.35, 2.5, p.tail[1]), // from hanging to carried over the back
    tailLen = 0.46 * p.tail[0],
    floor = Math.max(0.18, 1 - 0.47 * p.depth - low * 2.1),
    rumpFloor = Math.max(floor + 0.01, 0.65 + p.croup - low * 2.0),
    rumpY = Math.min(0.94 + p.croup - low * 0.9 - 0.05, Math.max(rumpFloor + 0.05, 0.87 - low * 1.15));
  return {
    zF,
    zH,
    low,
    croup: p.croup,
    sx: 0.08 * p.girth,
    hx: 0.08 * p.girth,
    shoulder: [e + 0.19 - low * 0.35, zF + 0.11],
    elbow: [e, zF - 0.045],
    wrist: [0.3 * e, zF - 0.012],
    knuckle: [0.052, zF + 0.02],
    pad: [0, zF + 0.05],
    hip: [0.84 + p.croup - low * 1.35, zH + 0.15],
    stifle: [e - 0.01 + low * 0.4, zH + 0.27 - low * 0.3],
    hock: [p.hock * e, zH - 0.065 + low * 0.18],
    heel: [0.052, zH - 0.005],
    hindPad: [0, zH + 0.03],
    neck,
    poll: [neck[0] + reach * Math.sin(carriage), neck[1] + reach * Math.cos(carriage)],
    tail: [0.895 + p.croup - low * 1.1, zH - 0.05],
    tailDir: [-Math.cos(tailSlope), -Math.sin(tailSlope)],
    tailLen,
    chestFloor: floor,
    rump: { y: rumpY, h: rumpY - rumpFloor, w: 0.118 * p.girth, n: low > 0.05 ? 2.15 : RUMP_SQUARE },
  };
}

// The bones' joints and the feet, in model units.
function jointsAt(A, H, headAt) {
  const K = WITHERS,
    at = (x, p) => [x * K, p[0] * K, p[1] * K],
    mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    joints = [];
  joints[BONE.root] = at(0, [0.82, (A.zF + A.zH) / 2]);
  joints[BONE.hips] = at(0, [0.86 + A.croup, A.zH + 0.36]);
  joints[BONE.chest] = at(0, [0.86, A.zF - 0.3]);
  joints[BONE.neck] = at(0, A.neck);
  joints[BONE.neck2] = at(0, mid(A.neck, A.poll, 0.5));
  joints[BONE.head] = at(0, A.poll);
  joints[BONE.jaw] = headAt(...H.hinge);
  joints[BONE.earL] = headAt(-H.ear[0], H.ear[1], H.ear[2]);
  joints[BONE.earR] = headAt(...H.ear);
  joints[BONE.lip] = headAt(...H.lip);
  [-1, 1].forEach((s, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[f] = at(s * A.sx, A.shoulder);
    joints[f + 1] = at(s * A.sx, A.elbow);
    joints[f + 2] = at(s * A.sx, A.wrist);
    joints[f + 3] = at(s * A.sx, A.knuckle);
    joints[h] = at(s * A.hx, A.hip);
    joints[h + 1] = at(s * A.hx, A.stifle);
    joints[h + 2] = at(s * A.hx, A.hock);
    joints[h + 3] = at(s * A.hx, A.heel);
  });
  for (let i = 0; i < 3; i++)
    joints[BONE.tail + i] = at(0, [A.tail[0] + (A.tailDir[0] * A.tailLen * i) / 3, A.tail[1] + (A.tailDir[1] * A.tailLen * i) / 3]);
  joints[BONE.crest] = at(0, [1, A.zF]);
  const feet = [at(-A.sx, A.pad), at(A.sx, A.pad), at(-A.hx, A.hindPad), at(A.hx, A.hindPad)];
  return { joints, feet };
}

// The trunk and neck: croup, loin, ribcage, shoulders, and the neck up to the poll, as one skin.
function trunk(b, A, p, coat, detail) {
  const g = p.girth,
    up = p.croup,
    low = A.low,
    nt = p.neck[1],
    { zF, zH } = A,
    floor = A.chestFloor,
    tuck = floor + 0.15 * p.tuck,
    // Keep the trunk centerline high near the neck root so rise stays small and z - ty * rise never reverses at the withers. The
    // rump's rings are fuller than the barrel's, their sides near vertical down to the rump's floor, where a thigh leaves the rump
    // in a fold (geometry/animal-haunch.js)
    spine = 0.87 - low * 1.1,
    band = (z, top, bottom, w, bone, sq = 2.15) => {
      const y = Math.min(top - 0.05, Math.max(bottom + 0.05, spine));
      return [y, z, w, top - y, y - bottom, bone, sq];
    },
    n0 = [lerp(spine, A.neck[0], 0.55), lerp(zF + 0.12, A.neck[1] + 0.08, 0.5)],
    n1 = [lerp(A.neck[0], A.poll[0], 0.52), lerp(A.neck[1] + 0.06, A.poll[1], 0.52)];
  const rumpTop = 0.94 + up * 0.8 - low * 0.9,
    backTop = 0.96 + up * 0.45 - low * 0.95,
    shoulderTop = 0.995 + p.hump - low * 1.15,
    rump = A.rump,
    rSq = rump.n;
  const S = [
    [0.82 + up * 0.5 - low * 1.25, zH - 0.115, 0, 0, 0, 0],
    band(zH - 0.075, 0.89 + up * 0.6 - low * 1.0, Math.max(floor + 0.04, 0.7 + up - low * 1.9), 0.076 * g, 0, Math.min(2.4, rSq)),
    band(zH + 0.04, rumpTop, rump.y - rump.h, rump.w, 0, rSq),
    band(zH + 0.18, rumpTop + 0.015, tuck - 0.01, 0.12 * g, 0, Math.min(2.5, rSq)),
    band(zH + 0.36, backTop, tuck, 0.102 * g ** 0.8, 0.5, 2.3),
    band(zH + 0.56, lerp(backTop, shoulderTop, 0.4), lerp(tuck, floor, 0.62), 0.116 * g, 0.85),
    band(zF - 0.22, lerp(backTop, shoulderTop, 0.72), floor + 0.01, 0.122 * g, 1),
    band(zF - 0.06, shoulderTop - p.hump * 0.4, floor - 0.005, 0.12 * g, 1),
    band(zF + 0.07, shoulderTop, floor + 0.035, 0.112 * g, 1),
    [spine + 0.005 + p.hump * 0.2, zF + 0.155, 0.096 * g * nt ** 0.45, 0.115 * nt ** 0.5, Math.max(0.14, spine - floor - 0.08), 1.55, 2.05],
    [n0[0] + 0.015, Math.max(zF + 0.21, n0[1]), 0.084 * nt, 0.098 * nt, 0.132 * nt, 2.1, 2.05],
    [n1[0], Math.max(zF + 0.26, n1[1]), 0.076 * nt, 0.088 * nt, 0.1 * nt, 3, 2.05],
    [A.poll[0] - 0.012, A.poll[1] - 0.014, 0.068 * nt ** 0.7, 0.075 * nt ** 0.7, 0.082 * nt ** 0.7, 3.8],
    [A.poll[0] - 0.018, A.poll[1] + 0.045, 0.048, 0.048, 0.048, 4],
    [A.poll[0] - 0.022, A.poll[1] + 0.075, 0, 0, 0, 4],
  ];
  tube(b, S, {
    chain: [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    around: RINGS.trunk[detail][0],
    sub: RINGS.trunk[detail][1],
    coat: coat(TRUNK),
    // a keel: the ribcage narrows towards the breastbone
    warp: (Q, q, a, v) => {
      const under = Math.max(0, -Math.sin(a));
      Q[q] *= 1 - 0.28 * under * under * sstep(0.08, 0.3, v) * (1 - sstep(0.6, 0.7, v));
    },
    // the coat: a ruff round the neck, hackles along the spine, feathering under the belly, shorter locks on the flanks
    fur:
      detail === NEAR &&
      ((out, x, y, z, nx, ny, nz, a, v) => {
        const r = hair(x, y + 1, z),
          ruff = sstep(0.6, 0.72, v) * (1 - sstep(0.9, 0.97, v)) * p.ruff,
          spine = sstep(0.7, 0.95, ny) * (1 - ruff),
          belly = sstep(-0.55, -0.9, ny) * sstep(0.2, 0.3, v) * (1 - sstep(0.55, 0.62, v)),
          len = p.fur * (0.03 + 0.016 * r + 0.034 * ruff + 0.018 * spine + 0.022 * belly);
        if (len < 0.02) return false;
        out[0] = len;
        out[1] = 0.1 + 0.16 * ruff + 0.05 * spine;
        out[2] = len * 0.3;
        out[3] = 2 + (ruff > 0.3 || spine > 0.5 ? 1 : 0);
        out[4] = ny > 0.2 ? 0.75 : 1.1; // dark-tipped guard hairs along the back
        if (spine > 0.5 && v > 0.4 && v < 0.66) out[5] = BONE.crest; // the hackles, over the shoulders
        return true;
      }),
  });
}

// A hind leg's thigh as rounded slices (geometry/animal-haunch.js): height, front edge, back edge, half-width, lean, squareness,
// level. Real proportions of a dog, in withers heights: hip 0.84, stifle 0.55 forward under the waist, hock 0.26 well behind the
// heel; the plump rounded thigh grows smoothly out of the rump's side and tapers into a backward-sloping muscular gaskin and
// slender Achilles curve above the hock. Plantigrade breeds (rat, bear) keep naturally low hocks and compact rounded haunches.
function thighOf(A, p) {
  const h = A.hip,
    s = A.stifle,
    k = A.hock,
    g = p.girth ** 0.7, // a broad breed's thigh grows more slowly than its girth
    b = p.bone ** 0.65,
    hs = Math.max(0.12, h[0] - s[0]),
    compact = A.low > 0.05 ? 0.72 : 1; // short-legged breeds (such as a rat) keep a compact rounded haunch
  return [
    [h[0] + 0.08 * hs, h[1] + 0.04 * compact, h[1] - 0.11 * compact, 0, -0.055 * g, 2], // closed inside the upper rump
    [h[0] - 0.08 * hs, h[1] + 0.085 * compact, h[1] - 0.155 * compact, 0.058 * g, -0.034 * g, 2], // upper haunch under tail root
    [h[0] - 0.45 * hs, lerp(h[1] + 0.09 * compact, s[1] + 0.035 * b, 0.55), h[1] - 0.15 * compact, 0.06 * g, -0.02 * g, 2], // plump rounded mid-thigh & buttock merging tangentially with rump
    [s[0], s[1] + 0.034 * b, lerp(h[1] - 0.135 * compact, s[1] - 0.085 * compact, 0.46), 0.046 * g, -0.006 * g, 2], // rounded stifle forward under waist, curving cleanly into the tibia
    [lerp(s[0], k[0], 0.4), lerp(s[1], k[1], 0.44) + 0.03 * b, lerp(s[1] - 0.105 * compact, k[1] - 0.042 * b, 0.52), 0.033 * b, 0, 2], // muscular upper gaskin sloping clearly back along the tibia
    [lerp(s[0], k[0], 0.76), lerp(s[1], k[1], 0.78) + 0.025 * b, k[1] - 0.036 * b, 0.025 * b, 0, 2], // slender Achilles above hock
  ];
}

// A leg from the shoulder blade or the rump to the knuckle, then the paw: pads, toes and claws.
function leg(b, A, p, coat, detail, s, hind, shortened = false) {
  const t = p.bone,
    f = LEGS[(hind ? 2 : 0) + (s > 0 ? 1 : 0)],
    mix = (P, Q, k, dz = 0) => [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k + dz],
    at = (P, w, front, back, bone, dz = 0, level = 0) => [P[0], P[1] + dz, w * t, front * t, back * t, bone, 2, 0, level];
  const S = hind
    ? [
        // the rounded thigh & backward-sloping gaskin (above), then the crisp backward-pointing hock and near-vertical cannon
        ...haunchStations(thighOf(A, p), { x: A.hx, hip: A.hip[0], stifle: A.stifle[0], hock: A.hock[0] }, A.rump, detail === 0),
        at(A.hock, 0.026, 0.026, 0.044, 2.5, 0, 1),
        at(mix(A.hock, A.heel, 0.52), 0.023, 0.023, 0.026, 3, 0, 0.4),
        at(A.heel, 0.029, 0.029, 0.029, 3),
        [A.heel[0] - 0.025, A.heel[1] + 0.004, 0, 0, 0, 3],
      ]
    : [
        [A.shoulder[0] + 0.215, A.zF, 0, 0, 0, 0, 2, -0.052 * p.girth],
        [A.shoulder[0] + 0.16, A.zF + 0.01, 0.03 * t, 0.07, 0.068, 0.15, 2, -0.038 * p.girth],
        [...at(mix(A.shoulder, A.elbow, -0.15), 0.04, 0.072, 0.082, 0.55, -0.016), 2, -0.018 * p.girth],
        at(mix(A.shoulder, A.elbow, 0.52), 0.045, 0.062, 0.088, 1),
        at(A.elbow, 0.04, 0.048, 0.06, 1.5),
        at(mix(A.elbow, A.wrist, 0.28), 0.036, 0.04, 0.045, 2),
        at(mix(A.elbow, A.wrist, 0.76), 0.028, 0.029, 0.031, 2),
        at(A.wrist, 0.029, 0.03, 0.034, 2.5),
        at(mix(A.wrist, A.knuckle, 0.5), 0.027, 0.026, 0.027, 3),
        at(A.knuckle, 0.03, 0.029, 0.029, 3),
        [A.knuckle[0] - 0.025, A.knuckle[1] + 0.004, 0, 0, 0, 3],
      ];
  if (shortened) {
    // Close the remaining upper arm above the elbow, under its own coat.
    S.splice(4, S.length, at(mix(A.shoulder, A.elbow, 0.75), 0.038, 0.046, 0.05, 1), at(mix(A.shoulder, A.elbow, 0.81), 0, 0, 0, 1));
  }
  tube(b, S, {
    x: s * (hind ? A.hx : A.sx),
    side: s,
    chain: [hind ? BONE.hips : BONE.chest, f, f + 1, f + 2],
    around: RINGS.leg[detail][0],
    sub: RINGS.leg[detail][1],
    coat: coat(LIMB),
    lay: 1,
    // feathering down the back of the leg, breeches on the thigh
    fur:
      detail === NEAR &&
      ((out, x, y, z, nx, ny, nz, a) => {
        const back = sstep(-0.3, -0.8, Math.sin(a)),
          len = p.fur * (0.016 + 0.03 * back * sstep(0.15, 0.45, y) + 0.012 * hair(x, y, z));
        if (len < (hind ? 0.026 : 0.024) || y < 0.12) return false;
        out[0] = len;
        out[1] = 0.2;
        out[2] = len * 0.3;
        out[3] = 2;
        return true;
      }),
  });
  if (!shortened) paw(b, A, p, coat, detail, s, hind, f + 3);
}

function paw(b, A, p, coat, detail, s, hind, bone) {
  const k = 1.0 * p.bone ** 0.55 * p.paw,
    P = hind ? A.heel : A.knuckle,
    x = s * (hind ? A.hx : A.sx),
    z = P[1],
    S = [
      [0.034, z - 0.026 * k, 0, 0, 0, 0],
      [0.034, z - 0.01 * k, 0.03 * k, 0.028, 0.032, 0],
      [0.03, z + 0.024 * k, 0.036 * k, 0.03, 0.03, 0],
      [0.022, z + 0.05 * k, 0.033 * k, 0.022, 0.022, 0],
      [0.018, z + 0.062 * k, 0, 0, 0, 0],
    ];
  tube(b, S, {
    x,
    side: s,
    chain: [bone],
    around: RINGS.leg[detail][0],
    sub: RINGS.leg[detail][1],
    coat: coat(LIMB),
    // the toes: the fore part of the paw is parted into four
    warp: (Q, q, a, v) => {
      const toe = Math.abs(Math.sin(((Q[q] - x) / (0.036 * k)) * Math.PI * 1.5)),
        part = sstep(0.45, 0.8, v) * (1 - toe) * 0.28;
      Q[q + 1] = Math.max(0, Q[q + 1] - (Q[q + 1] - 0.008) * part);
      Q[q + 2] -= part * 0.01 * k;
    },
  });
  if (detail < NEAR) return;
  b.bone = bone;
  b.tv = SMOOTH;
  for (let i = 0; i < 4; i++) {
    const cx = x + (i - 1.5) * 0.016 * k;
    b.add(SHAPES.cone6, BLACK, TRS(cx, 0.014, z + (0.054 - 0.006 * Math.abs(i - 1.5)) * k, 0.006 * k, 0.016 * k, 0.006 * k, 0, 1.35));
  }
}

function tail(b, A, p, coat, detail) {
  const r = 0.035 * p.tail[2] * p.bone ** 0.45,
    // Gentle organic arch/droop along the tail so it never reads as a straight wooden stick.
    curve = u => Math.sin(Math.PI * u) * (p.tail[1] > 0.35 ? 0.06 : -0.04) * A.tailLen,
    at = (u, k, bone) => [
      A.tail[0] + A.tailDir[0] * A.tailLen * u + curve(u),
      A.tail[1] + A.tailDir[1] * A.tailLen * u,
      r * k,
      r * k,
      r * k,
      bone,
    ];
  tube(b, [at(-0.04, 0, 0.5), at(0.03, 0.78, 0.7), at(0.3, 0.95, 1.4), at(0.65, 0.92, 2.5), at(0.92, 0.55, 3), at(1, 0, 3)], {
    chain: [BONE.hips, BONE.tail, BONE.tail + 1, BONE.tail + 2],
    around: RINGS.tail[detail][0],
    sub: RINGS.tail[detail][1],
    coat: coat(TAIL),
    lay: 1,
    fur:
      detail === NEAR &&
      ((out, x, y, z) => {
        const len = Math.min(0.048, p.fur * p.tail[2] * (0.025 + 0.02 * hair(x, y, z)));
        if (len < 0.02) return false;
        out[0] = len;
        out[1] = 0.2;
        out[2] = len * 0.28;
        out[3] = 3;
        return true;
      }),
  });
}

// One version of the mesh, at a detail (NEAR, middle or far); twoFaced: its ears drawn on both faces.
function canineParts(L, p, A, H, HM, detail, twoFaced, options) {
  const b = new GB(),
    coat = coatOf(L, p, H, animalNoise(options).fbm);
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  b.M = new THREE.Matrix4().makeScale(WITHERS, WITHERS, WITHERS);
  trunk(b, A, p, coat, detail);
  for (const s of [-1, 1]) {
    leg(b, A, p, coat, detail, s, false, L.missingForeleg === s);
    leg(b, A, p, coat, detail, s, true);
  }
  tail(b, A, p, coat, detail);
  b.M = HM;
  head(b, H, p, L, coat, detail, twoFaced);
  b.M = null;
  return b.parts(true);
}

// A canine's plan from its look: its breed, the body's proportions, the head's plan, and where the head stands on the body.
function caninePlan(L, options) {
  const p = breedOf(L, options),
    A = anatomy(p),
    H = headPlan(p),
    HM = new THREE.Matrix4()
      .makeTranslation(0, A.poll[0] * WITHERS, A.poll[1] * WITHERS)
      .multiply(new THREE.Matrix4().makeRotationX(H.droop))
      .multiply(new THREE.Matrix4().makeScale(WITHERS, WITHERS, WITHERS));
  return { p, A, H, HM };
}
/**
 * A canine's skeleton from its look, with its plan's head and where the joints stand (rendering/animal-canine-figure.js puts a
 * figure on it; a herd's canines are cast on it, motion/animal-canine-cast.js).
 * @param {{ breed?: string }} L Its look (`breedOf` of animal-canine-breeds.js).
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @returns {{ rig: object, H: object, HM: THREE.Matrix4, joints: number[][] }} The rig (its breed's numbers on `rig.breed`), the
 *   head's plan, the head's matrix, and the joints at rest.
 */
function canineRig(L, options = NO_ANIMAL_OPTIONS) {
  if (L?.breed === 'cat') return catRig(L);
  const { p, A, H, HM } = caninePlan(L, options),
    headAt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(HM).toArray(),
    { joints, feet } = jointsAt(A, H, headAt),
    rig = makeRig(joints, feet, HABITS);
  rig.breed = p;
  return { rig, H, HM, joints };
}
/**
 * The arrays of a canine's two meshes, [far, near], as `geometryOf` (geometry/builder.js) takes them, the near one at detail
 * `near`: 2 a figure's, 1 the middle skin a herd's nearest few wear (motion/animal-canine-cast.js), 0 the far arrays standing for
 * both (a rat of a swarm is never seen near). Arithmetic only, so a pool's workers can build them.
 * @param {{ breed?: string, missingForeleg?: number }} L Its look, optional missing foreleg (-1 or +1), and its colours c1, c2 and c3 (sRGB hex).
 * @param {number} [near] The near mesh's detail.
 * @param {boolean} [twoFaced] For a material that shows only the side a triangle faces (a herd's), the ears drawn on both faces.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function canineBodies(L, near = NEAR, twoFaced = false, options = NO_ANIMAL_OPTIONS) {
  if (L?.breed === 'cat') return catBodies(L, near, options);
  const { p, A, H, HM } = caninePlan(L, options),
    far = canineParts(L, p, A, H, HM, 0, twoFaced, options);
  return [far, near ? canineParts(L, p, A, H, HM, near, twoFaced, options) : far];
}

export { WITHERS, canineBodies, canineRig };

/**
 * Append the head of a canine to a geometry builder at its poll, facing +z. Uses the same
 * skull, ears, lips, teeth and coat as the living figure. Dimensions are in the kit's
 * model metres before its withers and display scales. The caller supplies its transform.
 * @param {GB} builder Destination (can be rigid or skinned).
 * @param {object} look Breed and coat options.
 * @param {object} [options] The world's animal kit options.
 * @param {number} [detail] 0 for the distant mesh, 2 for the near.
 */
export function appendCanineHead(builder, look, options = NO_ANIMAL_OPTIONS, detail = NEAR) {
  const breed = breedOf(look, options),
    plan = headPlan(breed);
  head(builder, plan, breed, look, coatOf(look, breed, plan, animalNoise(options).fbm), detail);
}
