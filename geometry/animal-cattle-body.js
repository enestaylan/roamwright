import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { tube } from './animal-skin.js';
import { haunchStations } from './animal-haunch.js';
import { COAT, HARD, SHORT } from './animal-cattle-coat.js';
import { cattleHead } from './animal-cattle-head.js';
import { BONE, LEGS } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  Cattle and sheep built on the four-legged skeleton (motion/quadruped.js): nose to +z, hooves at y = 0. Laid out in withers
//  heights: a farm cow stands 1.32 m at the withers, an ox taller and heavier with wider horns, a sheep 0.73 m under a rounded
//  fleece. Level back, deep firm barrel, modest brisket dewlap, smooth thigh-to-croup transition with paired stifle-hock hind
//  legs, slender tendon-backed cannons, dark downward-tucked dewclaws, and angled cloven hooves resting flush on y = 0.
// ════════════════════════════════════════════════════════════════════════
const WITHERS = 1.32, // a cow's withers, metres
  HOOF = [0.06, 0.05, 0.045],
  zF = 0.42, // where the fore hooves stand along the body,
  zH = -0.5, // and the hind ones
  GRAZE_BEND = [1.15, 0.25, -0.25], // neck, upper neck and head bent to graze (motion/animal-bearing.js)
  WOOL_DEPTH = 0.16, // how much of the fleece's thickening a sheep's upper leg takes fore-and-aft (keeps thighs flush in the fleece)
  SHEEP_GRAZE = [0.94, 0.64, -0.6], // a sheep's short thick neck bends along its length so the fleece does not fold at the withers
  WOOL_ROUND = 2.15; // rounder body sections for a fleeced sheep

/** The cattle builds the kit knows, by name: `cow`, `ox` and `sheep`; a world passes rows of its own in `cattleBuilds`
 * (geometry/animal-options.js). */
export const CATTLE_BUILDS = {
  cow: {
    ...{ size: 1, girth: 1, bone: 1, neck: 1, head: 1, narrow: 1, ear: 1, horn: [0.19, 0.75, 0.55], dewlap: 1, udder: 1, tail: 1 },
    ...{ dip: 1.02, carry: [0, 0], belly: 0 },
  },
  ox: {
    ...{ size: 1.12, girth: 1.12, bone: 1.15, neck: 1.18, head: 1.08, narrow: 1, ear: 1, horn: [0.3, 0.65, 0.65], dewlap: 1.35, udder: 0 },
    ...{ tail: 1, dip: 1.02, carry: [0, 0], belly: 0 },
  },
  sheep: {
    ...{ size: 0.55, girth: 1.24, bone: 0.93, neck: 1.3, head: 1.1, narrow: 0.72, ear: 0.85, horn: null, dewlap: 0, udder: 0, tail: 0.4 },
    ...{ wool: 1, woolLine: 0.44, bare: [0.23, 0.18, 0.14], dip: 0.77, carry: [0.06, 0.05], belly: 0.02, grazeBend: SHEEP_GRAZE },
  },
};

// Four-beat walk and diagonal trot. Paired hind stifle/hock linkage prevents human-knee forward buckling at the hock.
const HABITS = {
  fore: { follow: 1, heel3: 0.1, fold3: 1.1, heel4: 0.7, fold4: 0.6, sink: 0.12, glide: 0.1 },
  hind: { follow: 0.6, heel3: 0.22, fold3: 0.25, heel4: 0.65, fold4: 0.45, sink: 0.12, glide: 0, paired: true, thigh: 0.45 },
  crouch: 0.02,
  gaits: [
    [0.08, 0.5, 0.7, [0.25, 0.75, 0, 0.5], 0.012, 0.05, 0.02],
    [0.45, 0.68, 0.64, [0.25, 0.75, 0, 0.5], 0.016, 0.075, 0.02],
    [0.75, 0.72, 0.5, [0.5, 0, 0, 0.5], 0.05, 0.1, 0.02],
    [1.3, 0.82, 0.4, [0.5, 0, 0, 0.5], 0.07, 0.13, 0.03],
  ],
};

// Where the joints are, in withers heights: [y, z] in the body's upright plane; and the rump's section at the hips (the ring over
// them in trunkStations), for the thigh to hang inside (geometry/animal-haunch.js).
function anatomy(p) {
  const top = 0.995 + humpAt(p, zH + 0.02),
    bottom = 0.56 - p.belly * 0.5;
  return {
    sx: 0.125 * p.girth,
    hx: (p.wool ? 0.112 : 0.125) * p.girth,
    shoulder: [0.68, zF + 0.1],
    elbow: [0.51, zF - 0.02],
    knee: [0.275, zF],
    fetlock: [0.092, zF + 0.005],
    hoof: [0, zF + 0.038],
    hip: [0.83, zH - 0.02],
    stifle: p.wool ? [0.56, zH + 0.09] : [0.56, zH + 0.115],
    hock: p.wool ? [0.32, zH - 0.08] : [0.35, zH - 0.098],
    hindFetlock: [0.092, zH - (p.wool ? 0.045 : 0.035)],
    hindHoof: [0, zH + (p.wool ? 0.0 : 0.012)],
    neck: [0.71, zF + 0.1],
    poll: [0.93 + p.carry[0], zF + 0.46 + p.carry[1]],
    dock: [0.945, zH - 0.19],
    rump: {
      y: (top + bottom) / 2,
      h: (top - bottom) / 2,
      w: 0.19 * p.girth * narrowAt(p, zH + 0.02),
      n: p.wool ? WOOL_ROUND : RUMP_SQUARE,
    },
  };
}
/** The squareness of a cow's rump (the rings from the pins to the loin): flat-sided down to the flank so the thighs merge
 * cleanly without looking slab-sided. A fleece stays round. */
const RUMP_SQUARE = 3.2;
// A humped beast's shoulders: how much the back rises at z (a bison's hump, forward of the ribs).
const humpAt = (p, z) => (p.hump || 0) * Math.exp(-(((z - zF + 0.1) / 0.24) ** 2));
// How much a build's rump is narrower than its barrel (1: not), easing into the barrel behind the flank.
const narrowAt = (p, z) => lerp(p.rump || 1, 1, sstep(zH - 0.1, 0.25, z));

// The bones' joints and the hooves, in metres (as a horse's, animal-horse-body.js).
function jointsAt(A, p, K, headAt) {
  const at = (x, q) => [x * K, q[0] * K, q[1] * K],
    k = p.head,
    joints = [];
  joints[BONE.root] = at(0, [0.86, -0.04]);
  joints[BONE.hips] = at(0, [0.9, -0.22]);
  joints[BONE.chest] = at(0, [0.9, 0.1]);
  joints[BONE.neck] = at(0, A.neck);
  joints[BONE.neck2] = at(0, [(A.neck[0] + A.poll[0]) / 2, (A.neck[1] + A.poll[1]) / 2]);
  joints[BONE.head] = at(0, A.poll);
  joints[BONE.jaw] = headAt(0, -0.07 * k, 0.12 * k);
  joints[BONE.earL] = headAt(-0.08 * k, 0.0, 0.05 * k);
  joints[BONE.earR] = headAt(0.08 * k, 0.0, 0.05 * k);
  joints[BONE.lip] = headAt(0, -0.06 * k, 0.38 * k);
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
  joints[BONE.tail + 1] = at(0, [A.dock[0] - 0.24, A.dock[1] - 0.025]);
  joints[BONE.tail + 2] = at(0, [A.dock[0] - 0.48, A.dock[1] - 0.03]);
  joints[BONE.crest] = at(0, [1, zF]);
  return { joints, feet: [at(-A.sx, A.hoof), at(A.sx, A.hoof), at(-A.hx, A.hindHoof), at(A.hx, A.hindHoof)] };
}

// The trunk's stations, from the pin bones over the rump, the loin and the firm barrel to the withers, then along the neck to the poll.
function trunkStations(A, p) {
  const g = p.girth,
    n = p.neck,
    lift = p.carry[0],
    sag = p.belly,
    round = p.wool ? WOOL_ROUND : Infinity,
    wool = p.wool ? 1 : 0,
    neckGirth = p.wool ? 1 / Math.sqrt(g) : 1,
    narrow = z => narrowAt(p, z),
    ring = (z, top, bottom, w, bone, sq = 2.4) => {
      const t = top + humpAt(p, z);
      return [(t + bottom) / 2, z, w * g * narrow(z), (t - bottom) / 2, (t - bottom) / 2, bone, Math.min(sq, round)];
    };
  return [
    [0.8, zH - 0.248, 0, 0, 0, 0],
    ring(zH - 0.195, 0.93, 0.68, 0.084, 0, 3.4),
    ring(zH - 0.115, 0.98, p.wool ? 0.64 : 0.61, 0.148, 0, 4.0),
    [A.rump.y, zH + 0.02, A.rump.w, A.rump.h, A.rump.h, 0, A.rump.n], // the rump's section the thigh hangs inside
    ring(zH + 0.16, 0.99, 0.515 - sag, 0.212, 0.4, 3.0),
    ring(zH + 0.34, 0.985, 0.46 - sag, 0.24, 0.8, 2.45),
    ring(0.02, 0.985, 0.445 - sag, 0.248, 1),
    ring(0.2, 0.99, 0.46 - sag, 0.23, 1),
    ring(zF - 0.04, 1.0, 0.48 - sag, 0.196, 1),
    ring(zF + 0.08, 0.982 + lift * 0.2, 0.5 - sag * 0.5, 0.16, p.wool ? 1.08 : 1.3, 2.25),
    ring(zF + 0.19, 0.97 + 0.08 * (n - 1) + lift * (p.wool ? 0.22 : 0.45), 0.555 - 0.12 * (n - 1), 0.13 * n * neckGirth, 2, 2.2),
    ring(zF + 0.31 + lift * 0.35, 0.955 + 0.04 * (n - 1) + lift * 0.78, 0.65 - 0.14 * (n - 1) + lift * 0.65, 0.108 * n * neckGirth, 3, 2.1),
    ring(
      A.poll[1] - 0.06,
      0.948 + lift - 0.035 * wool,
      0.73 - 0.08 * (n - 1) + lift + 0.05 * wool,
      0.092 * n ** (p.wool ? 0.45 : 1) * neckGirth,
      3.7,
      2.1,
    ),
    [A.poll[0] - 0.04, A.poll[1] - 0.01, 0.072, 0.058, 0.076, 4],
    [A.poll[0] - 0.04, A.poll[1] + 0.03, 0, 0, 0, 4],
  ];
}

// Anatomical relief under the hide: hip hooks, pin bones, hollow flank, spine ridge, modest midline dewlap fold, and tucked udder.
function bodyWarp(p, vnoise) {
  return (Q, q, a, v) => {
    const x = Q[q],
      under = sstep(-0.65, -0.96, Math.sin(a)),
      y = Q[q + 1],
      z = Q[q + 2],
      ax = Math.abs(x),
      hook = sstep(0.08, 0.0, Math.hypot(ax - 0.185 * p.girth, y - 0.945, (z - zH - 0.1) * 0.8)),
      pin = sstep(0.06, 0.0, Math.hypot(ax - 0.07, y - 0.895, z - zH + 0.165)),
      flank = sstep(0.11, 0.02, Math.hypot(y - 0.78, (z - zH - 0.32) * 0.7)) * sstep(0.1, 0.19, ax),
      spine = sstep(0.04, 0, ax) * sstep(0.9, 0.97, y) * sstep(zH - 0.1, zH + 0.1, z) * sstep(zF + 0.1, zF - 0.05, z),
      // Modest vertical skin fold under the throat and brisket (never a bloated prow bulging ahead of the forelegs).
      fold = under * sstep(0.11, 0.03, ax) * sstep(zF - 0.02, zF + 0.12, z) * sstep(zF + 0.46, zF + 0.34, z),
      // Firm cow udder tucked cleanly between the hind thighs (never hanging loose ahead of the stifle).
      udder = p.udder * under * sstep(0.1, 0.015, Math.hypot(x * 0.85, z - zH - 0.1));
    Q[q] += Math.sign(x) * (0.026 * hook + 0.014 * pin - 0.016 * flank) * p.girth - x * 0.48 * fold;
    Q[q + 1] += 0.022 * hook + 0.01 * pin + 0.008 * spine - 0.04 * p.dewlap * fold - 0.042 * udder;
    if (p.wool) {
      const lump =
        p.wool *
        sstep(0.97, 0.84, v) *
        (0.046 * (vnoise(z * 6 + 3, x * 7 + y * 4, 371) - 0.4) + 0.028 * (vnoise(z * 17 + x * 8, y * 14, 373) - 0.5));
      Q[q] += Math.cos(a) * lump;
      Q[q + 1] += Math.sin(a) * lump;
    }
  };
}

// A hind leg's thigh as rounded slices (geometry/animal-haunch.js): height, front edge, back edge, half-width, lean, squareness,
// level. Real proportions of a cow, in withers heights: hip 0.83, stifle 0.56 forward at the flank fold, hock 0.35 clearly back
// behind the fetlock. The full rounded bovine thigh emerges tangentially from the rump's side (never a flat clamped plank),
// curves smoothly forward to the stifle, and sweeps back through a muscular gaskin and Achilles hollow to the point of hock.
function thighOf(A, p) {
  const w = p.girth * (p.rump ?? 1),
    s = A.stifle,
    k = A.hock,
    h = A.hip[1];
  const cow = [
    [0.95, h + 0.07, h - 0.12, 0, -0.062, 2], // closed inside the upper rump
    [0.84, h + 0.11, h - 0.15, 0.064, -0.042, 2], // upper haunch under the pins
    [0.7, h + 0.148, h - 0.155, 0.072, -0.026, 2], // rounded bovine round flush-tangent with the rump wall
    [s[0], s[1] + 0.038, lerp(h - 0.142, s[1] - 0.09, 0.42), 0.058, -0.01, 2], // smooth rounded stifle at the flank fold
    [lerp(s[0], k[0], 0.42), lerp(s[1], k[1], 0.44) + 0.035, lerp(s[1] - 0.11, k[1] - 0.045, 0.6), 0.042, 0, 2], // muscular gaskin
    [lerp(s[0], k[0], 0.76), lerp(s[1], k[1], 0.8) + 0.028, k[1] - 0.042, 0.03, 0, 2], // Achilles hollow above the hock
  ];
  // a fleece wraps a thigh without showing it: a sheep's slices stay within its fleece, narrower and leaning inboard, until
  // the leg emerges cleanly below the wool line
  return p.wool
    ? cow.map(([y, front, back, wide, lean, sq]) => [
        y,
        lerp(front, back, 0.1),
        lerp(back, front, 0.1),
        wide * w * 0.76,
        (lean - 0.02) * w,
        sq,
      ])
    : cow.map(([y, front, back, wide, lean, sq]) => [y, front, back, wide * w, lean * w, sq]);
}

// A leg from the shoulder or thigh to the fetlock, then seamless pastern, dark tucked dewclaws, and angled cloven hoof.
function leg(b, A, p, q, s, hind) {
  const t = p.bone,
    i = (hind ? 2 : 0) + (s > 0 ? 1 : 0),
    f = LEGS[i],
    mix = (P, Q, k, dz = 0) => [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k + dz],
    fleece = y => (p.wool ? 1 + 0.48 * p.wool * sstep(p.woolLine - 0.04, p.woolLine + 0.05, y) : 1),
    at = (P, w, front, back, bone, lean = 0, level = 0) => {
      const fl = fleece(P[0]),
        deep = t * (1 + (fl - 1) * WOOL_DEPTH);
      return [P[0], P[1], w * t * fl, front * deep, back * deep, bone, 2.2, lean, level];
    };
  const S = hind
    ? [
        // the rounded thigh & backward-sloping gaskin (above), then the crisp backward-pointing hock and near-vertical cannon
        ...haunchStations(thighOf(A, p), { x: A.hx, hip: A.hip[0], stifle: A.stifle[0], hock: A.hock[0] }, A.rump, q === 0),
        at(A.hock, 0.028, 0.028, 0.048, 2.5, 0, 1),
        at(mix(A.hock, A.hindFetlock, 0.3), 0.02, 0.022, 0.027, 3, 0, 0.4),
        at(mix(A.hock, A.hindFetlock, 0.8), 0.019, 0.021, 0.026, 3),
        at(A.hindFetlock, 0.025, 0.025, 0.03, 3),
        [A.hindFetlock[0] - 0.022, A.hindFetlock[1] + 0.01, 0, 0, 0, 3],
      ]
    : [
        [0.92, zF - 0.04, 0, 0, 0, 0, 2, -0.085 * p.girth],
        [0.86, zF - 0.025, 0.036, 0.072, 0.076, 0.15, 2.1, -0.062 * p.girth],
        at(mix(A.shoulder, A.elbow, -0.05), 0.046, 0.066, 0.082, 0.55, -0.038 * p.girth),
        at(mix(A.shoulder, A.elbow, 0.55), 0.05, 0.064, 0.078, 1.0, -0.022 * p.girth),
        at(A.elbow, 0.045, 0.054, 0.064, 1.5, -0.008),
        at(mix(A.elbow, A.knee, 0.32), 0.04, 0.046, 0.048, 2),
        at(mix(A.elbow, A.knee, 0.8), 0.026, 0.028, 0.029, 2),
        at(A.knee, 0.031, 0.034, 0.031, 2.5),
        at(mix(A.knee, A.fetlock, 0.26), 0.02, 0.022, 0.026, 3),
        at(mix(A.knee, A.fetlock, 0.8), 0.019, 0.021, 0.025, 3),
        at(A.fetlock, 0.026, 0.026, 0.032, 3),
        [A.fetlock[0] - 0.022, A.fetlock[1] + 0.01, 0, 0, 0, 3],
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
    coat: p.hide,
    fur: q > 0 && !hind && p.furs?.chaps?.(p, A.knee[0]),
    droop: 0.6,
  });
  // Seamless sloping pastern and cloven hoof: angled dorsal wall (~52 deg), flat sole on y = 0, dark horn from the coronet down,
  // and a crisp central cleft parting the two toes.
  const foot = (col, px, py, pz, nx, ny) => {
    p.hide(col, px, py, pz, nx, ny);
    const hard = sstep(0.058, 0.046, py);
    for (let k = 0; k < 3; k++) col[k] += (HOOF[k] - col[k]) * hard;
    col[3] = lerp(SHORT, HARD, hard);
  };
  tube(
    b,
    [
      [F[0] + 0.016, F[1] - 0.005, 0, 0, 0, 0],
      [F[0], F[1], 0.025 * t, 0.026 * t, 0.03 * t, 0.35],
      [0.064, lerp(F[1], H[1], 0.42), 0.022 * t, 0.023 * t, 0.024 * t, 0.95],
      [0.048, lerp(F[1], H[1], 0.72), 0.028 * t, 0.03 * t, 0.026 * t, 1, 2.3],
      [0.024, H[1] - 0.004, 0.034 * t, 0.038 * t, 0.028 * t, 1, 2.5],
      [0.003, H[1] + 0.003, 0.037 * t, 0.042 * t, 0.03 * t, 1, 2.6],
      [0, H[1] + 0.002, 0, 0, 0, 1],
    ],
    {
      x,
      side: s,
      chain: [f + 2, f + 3],
      around: [6, 8, 12][q],
      sub: [1, 1, 2][q],
      coat: foot,
      warp: (Q, k) => {
        const cleft = sstep(0.011 * t, 0, Math.abs(Q[k] - x)) * sstep(H[1] - 0.008, H[1] + 0.026, Q[k + 2]) * sstep(0.056, 0.026, Q[k + 1]);
        Q[k + 2] -= 0.026 * t * cleft;
        if (Q[k + 1] < 0) Q[k + 1] = 0;
      },
    },
  );
  // Small dark-horned dewclaws tucked cleanly downward behind the fetlock (never white horizontal spurs).
  if (q > 0) {
    const hornCoat = col => {
      col[0] = HOOF[0] * 1.1;
      col[1] = HOOF[1] * 1.1;
      col[2] = HOOF[2] * 1.1;
      col[3] = HARD;
    };
    for (const side of [-1, 1])
      tube(
        b,
        [
          [F[0] - 0.006, F[1] - 0.018, 0, 0, 0, 0],
          [F[0] - 0.014, F[1] - 0.024, 0.006 * t, 0.007 * t, 0.007 * t, 0],
          [F[0] - 0.027, F[1] - 0.027, 0.005 * t, 0.005 * t, 0.005 * t, 0],
          [F[0] - 0.032, F[1] - 0.027, 0, 0, 0, 0],
        ],
        { x: x + side * 0.013 * t, side: s, chain: [f + 3], around: 5, sub: 1, coat: hornCoat },
      );
  }
}

// Tail rooted smoothly into the high tailhead over the pin bones, tapering cleanly to a soft dark switch at hock level.
function tail(b, A, p, q) {
  const D = A.dock,
    L = p.tail,
    switchCol = COAT.map(v => v * 0.48),
    w = 1 + 0.65 * (p.wool || 0),
    t = p.wool ? w * 0.65 : 1,
    hair = (col, x, y) => {
      p.hide(col, x, y, 0, 0, 0);
      if (p.wool) return;
      const tuft = sstep(0.5, 0.4, y);
      for (let i = 0; i < 3; i++) col[i] = lerp(col[i], switchCol[i], tuft);
      col[3] = lerp(SHORT, 0.3, tuft);
    };
  tube(
    b,
    [
      [D[0] - 0.04, D[1] + 0.06, 0, 0, 0, 0],
      [D[0] - 0.01, D[1] + 0.01, 0.028, 0.028, 0.028, 0.5],
      [D[0] - 0.07 * L, D[1] - 0.04, 0.022 * w, 0.022 * w, 0.022 * w, 1],
      [D[0] - 0.16 * L, D[1] - 0.052, 0.017 * w, 0.017 * w, 0.017 * w, 1.3],
      [D[0] - 0.3 * L, D[1] - 0.052, 0.014 * w, 0.014 * w, 0.014 * w, 1.9],
      [D[0] - 0.48 * L, D[1] - 0.054, 0.012 * w, 0.012 * w, 0.012 * w, 2.5],
      [D[0] - 0.57 * L, D[1] - 0.054, 0.026 * t, 0.026 * t, 0.026 * t, 3],
      [D[0] - 0.68 * L, D[1] - 0.05, 0.014 * t, 0.014 * t, 0.014 * t, 3],
      [D[0] - 0.72 * L, D[1] - 0.046, 0, 0, 0, 3],
    ],
    {
      chain: [BONE.hips, BONE.tail, BONE.tail + 1, BONE.tail + 2],
      around: [4, 6, 8][q],
      sub: [1, 2, 2][q],
      coat: hair,
      lay: 1,
      fur:
        q > 0 &&
        ((o, x, y) => {
          if (p.wool || y > D[0] - 0.45) return false;
          o[0] = 0.075;
          o[1] = 0.06;
          o[2] = 0.018;
          o[3] = q > 1 ? 3 : 2;
          o[4] = 0.82;
          return true;
        }),
    },
  );
}

/**
 * The arrays of one version of a beast's skinned mesh, as `GeometryBuilder.build(true)` gives them, standing at the origin with
 * its nose to +z.
 * @param {object} p Its build's row (CATTLE_BUILDS), with `hide` and `bareHide`: its coat's paint for the body and the head.
 * @param {number} q Its detail: 0 far, 1 between, 2 near.
 * @param {(x: number, y: number, seed: number) => number} vnoise Value noise for a fleece's lumps (math/noise.js).
 */
function cattleMesh(p, q, vnoise) {
  const b = new GB(),
    K = WITHERS * p.size,
    A = anatomy(p);
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  b.M = new THREE.Matrix4().makeScale(K, K, K);
  tube(b, trunkStations(A, p), {
    chain: [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    around: (p.wool ? [12, 18, 30] : [12, 16, 22])[q],
    sub: (p.wool ? [2, 3, 5] : [2, 2, 3])[q],
    coat: p.hide,
    warp: bodyWarp(p, vnoise),
    fur: q > 0 && p.furs?.trunk?.(p),
    droop: 0.5,
  });
  for (const s of [-1, 1]) {
    leg(b, A, p, q, s, false);
    leg(b, A, p, q, s, true);
  }
  tail(b, A, p, q);
  b.M = headMatrix(A, K, p.dip);
  cattleHead(b, p, q);
  b.M = null;
  return b.build(true);
}

/** Where the head hangs from the poll, its face steeply down: a matrix from the head's own frame to the body's, in metres. */
function headMatrix(A, K, dip) {
  return new THREE.Matrix4()
    .makeTranslation(0, A.poll[0] * K, A.poll[1] * K)
    .multiply(new THREE.Matrix4().makeRotationX(dip))
    .multiply(new THREE.Matrix4().makeScale(K, K, K));
}

/** Withers heights to metres for a build: a cow's withers, metres, by the build's size. */
const withersOf = p => WITHERS * p.size;

export { GRAZE_BEND, HABITS, anatomy, cattleMesh, headMatrix, jointsAt, withersOf };
