import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { C } from './primitives.js';
import { GB, geometryOf } from './builder.js';
import { indexParts } from './index-parts.js';
import { NO_ANIMAL_OPTIONS, animalNoise, presetOf } from './animal-options.js';
import { tube } from './animal-skin.js';
import { haunchStations } from './animal-haunch.js';
import { closeHorseEyes, ear, eyeWithLids } from './animal-horse-face.js';
import { MEALY, SLEEK, coatOf, codedCoat, skinOf } from './animal-horse-coat.js';
import { forelock, hair } from './animal-horse-hair.js';
import { bard, tackUp } from './animal-horse-tack.js';
import { EYE, MOUTH, boneUnder, closeCheekAt, closeHeadLength, headSkin, headStations } from './animal-horse-head.js';
import { BONE, LEGS } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse, built on the four-legged skeleton (motion/quadruped.js): nose to +z, hooves at y 0. The body is laid out in
//  withers heights (the withers at 1) and scaled to its size: a riding horse stands 1.5 m at the withers, a noble's taller and
//  finer, a draught horse heavy, with feathered heels, a mule smaller with long ears; a world adds builds of its own (a hardy
//  pony of the steppe, say) as rows of the same numbers. Its coat's colours are worked out in animal-horse-coat.js, its mane and
//  tail in animal-horse-hair.js. Arithmetic only, so a pool's workers can build a rider's horse ahead of need;
//  rendering/animal-horse-figure.js puts it on its bones.
// ════════════════════════════════════════════════════════════════════════
const WITHERS = 1.5, // a riding horse's withers, metres
  SEAT = 1.02, // the saddle's seat, in withers heights
  HORN = [0.05, 0.045, 0.04],
  CLOSED_NOSTRIL = { hole: 0, wing: 0 },
  DARK = [0.03, 0.026, 0.024],
  SMOOTH = 1,
  zF = 0.36, // where the fore hooves stand along the body,
  zH = -0.42; // and the hind ones

// Lengths in withers heights. size: against a riding horse; girth, bone: the barrel's and the legs' thickness; neck: [length,
// thickness, carriage 0 level to 1 upright]; head, ear: their size; mane, tail: the hair's length; feather: hair at the heels; a mule
// also has chest: the breast's width against a horse's; upright: a short mane standing up off the crest; tuft: a thin tail with its
// long hair only below; mealy: pale points (muzzle, eyes, belly).
/** The horse builds the kit knows, by name: `riding`, `fine`, `draught` and `mule`; a world passes rows of its own in
 * `horseBuilds` (geometry/animal-options.js), each the same numbers. A build may give the mane and tail
 * an sRGB `hairColour`, omit the saddle and cloth with `seatless`, and shorten the stirrup leathers by
 * `stirrupLift` (withers heights). These trappings are only built when requested. */
export const HORSE_BUILDS = {
  riding: { size: 1, girth: 1, bone: 1, neck: [1, 1, 0.52], head: 1.1, ear: 1.15, mane: 1, tail: 1, feather: 0 },
  fine: { size: 1.05, girth: 0.94, bone: 0.9, neck: [1.08, 0.9, 0.72], head: 1.02, ear: 1.1, mane: 0.9, tail: 1.1, feather: 0 },
  draught: { size: 1.08, girth: 1.22, bone: 1.4, neck: [0.95, 1.32, 0.48], head: 1.24, ear: 1.1, mane: 1.25, tail: 1, feather: 1.3 },
  mule: {
    ...{ size: 0.9, girth: 0.94, bone: 0.92, neck: [0.95, 0.92, 0.42], head: 1.22, ear: 2.1, mane: 1, tail: 0.85, feather: 0 },
    ...{ chest: 0.84, upright: 1, tuft: 1, mealy: 1 },
  },
};

// How a horse's legs go, and its gaits: [speed against leg length, stance travel, duty, footfalls (fore left, fore right, hind left,
// hind right), rise, lift, flex] (motion/quadruped.js): a walk of four beats, a trot on the diagonals, a canter of three beats on the right
// lead, a gallop of four with one flight.
const HABITS = {
  fore: { follow: 1, heel3: 0.12, fold3: 1.2, heel4: 0.85, fold4: 0.7, sink: 0.2, glide: 0.12 },
  // paired: the stifle and hock bend together, the cannon kept about parallel to the thigh, which swings at most thigh radians
  // forward of its rest (motion/quadruped.js pairedLeg)
  hind: { follow: 0.62, heel3: 0.3, fold3: 0.2, heel4: 0.8, fold4: 0.6, sink: 0.18, glide: 0, paired: true, thigh: 0.55 },
  crouch: 0.03,
  gaits: [
    [0.08, 0.55, 0.68, [0.25, 0.75, 0, 0.5], 0.015, 0.06, 0.02],
    [0.5, 0.78, 0.62, [0.25, 0.75, 0, 0.5], 0.02, 0.09, 0.02],
    [0.7, 0.78, 0.46, [0.5, 0, 0, 0.5], 0.07, 0.12, 0.02],
    [1.15, 0.88, 0.38, [0.5, 0, 0, 0.5], 0.09, 0.16, 0.03],
    [1.4, 0.88, 0.36, [0.28, 0.56, 0, 0.28], 0.1, 0.17, 0.12],
    [2.1, 0.95, 0.32, [0.28, 0.56, 0, 0.28], 0.11, 0.2, 0.18],
    [2.6, 0.93, 0.27, [0.38, 0.52, 0, 0.12], 0.1, 0.22, 0.24],
    [3.8, 0.97, 0.22, [0.38, 0.52, 0, 0.12], 0.1, 0.24, 0.3],
  ],
};

// Where the joints are, in withers heights: [y, z] in the body's upright plane; how much narrower than the barrel the breast is;
// and the rump's section at the hips (the ring over them in trunkStations), for the thigh to hang inside (geometry/animal-haunch.js).
function anatomy(p) {
  const carriage = lerp(0.35, 1.05, p.neck[2]),
    reach = 0.5 * p.neck[0],
    neck = [0.86, zF + 0.14];
  return {
    sx: 0.105 * p.girth * (p.chest ?? 1),
    hx: 0.11 * p.girth,
    shoulder: [0.67, zF + 0.13],
    elbow: [0.57, zF - 0.02],
    knee: [0.31, zF],
    fetlock: [0.105, zF],
    hoof: [0, zF + 0.048],
    // the stifle high against the flank, a little ahead of the hoof; the gaskin sloping back from it to a hock under the
    // buttock at about the front knee's height; the cannon near upright and the pastern sloping forward to the hoof
    hip: [0.8, zH + 0.02],
    stifle: [0.62, zH + 0.14],
    hock: [0.37, zH - 0.115],
    hindFetlock: [0.105, zH - 0.065],
    hindHoof: [0, zH - 0.02],
    neck,
    poll: [neck[0] + reach * Math.sin(carriage), neck[1] + reach * Math.cos(carriage)],
    dock: [0.95, zH - 0.19],
    hands: [1.09, zF - 0.05], // where a rider's hands hold the reins, over the withers
    breast: z => lerp(1, p.chest ?? 1, sstep(zF - 0.3, zF, z)), // a mule narrow at the breast
    rump: { y: 0.785, h: 0.207, w: 0.172 * p.girth, n: RUMP_SQUARE }, // the mule's narrow breast is forward of the hips
  };
}
/** The squareness of the rump's sections (the rings from the croup to the loin): gently fuller than the barrel's so the rump's
 * side flows smoothly into the thigh without flattening the rounded equine croup. */
const RUMP_SQUARE = 2.65;

// The bones' joints and the hooves, in metres.
function jointsAt(A, p, K, headAt) {
  const at = (x, q) => [x * K, q[0] * K, q[1] * K],
    k = p.head,
    joints = [];
  joints[BONE.root] = at(0, [0.88, -0.04]);
  joints[BONE.hips] = at(0, [0.9, -0.14]);
  joints[BONE.chest] = at(0, [0.9, 0.02]);
  joints[BONE.neck] = at(0, A.neck);
  joints[BONE.neck2] = at(0, [(A.neck[0] + A.poll[0]) / 2, (A.neck[1] + A.poll[1]) / 2]);
  joints[BONE.head] = at(0, A.poll);
  joints[BONE.jaw] = headAt(0, -0.05 * k, 0.1 * k);
  joints[BONE.earL] = headAt(-0.04 * k, 0.045 * k, 0.012 * k);
  joints[BONE.earR] = headAt(0.04 * k, 0.045 * k, 0.012 * k);
  joints[BONE.lip] = headAt(0, -0.02 * k, 0.37 * k);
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
  joints[BONE.tail + 1] = at(0, [A.dock[0] - 0.1, A.dock[1] - 0.07]);
  joints[BONE.tail + 2] = at(0, [A.dock[0] - 0.34, A.dock[1] - 0.1]);
  joints[BONE.crest] = at(0, A.hands); // the horse has no crest to raise: this bone carries the reins' ends, in the rider's hands
  return { joints, feet: [at(-A.sx, A.hoof), at(A.sx, A.hoof), at(-A.hx, A.hindHoof), at(A.hx, A.hindHoof)] };
}

// The trunk's stations, from the buttocks over the croup, the loin and the barrel to the withers, then up the neck to the poll.
function trunkStations(A, p) {
  const g = p.girth,
    nt = p.neck[1],
    breast = A.breast, // a mule narrow at the breast
    ring = (z, top, bottom, w, bone, sq = 2.25) => [
      (top + bottom) / 2,
      z,
      w * g * breast(z),
      (top - bottom) / 2,
      (top - bottom) / 2,
      bone,
      sq,
    ],
    mid = [(A.neck[0] + A.poll[0]) / 2 + 0.01, (A.neck[1] + A.poll[1]) / 2 - 0.01];
  return [
    [0.828, zH - 0.228, 0, 0, 0, 0],
    // the rump's sections stay smoothly rounded while carrying enough depth at the flank for the thigh to emerge cleanly
    ring(zH - 0.185, 0.955, 0.7, 0.092, 0, 2.4),
    ring(zH - 0.08, 0.988, 0.615, 0.158, 0, 2.6),
    [A.rump.y, zH + 0.06, A.rump.w, A.rump.h, A.rump.h, 0, A.rump.n], // the rump's section the thigh hangs inside
    ring(zH + 0.22, 0.958, 0.582, 0.164, 0.5, 2.5),
    ring(zH + 0.4, 0.938, 0.548, 0.174, 0.9),
    ring(zF - 0.2, 0.945, 0.54, 0.17, 1),
    ring(zF - 0.09, 0.985, 0.548, 0.158, 1),
    ring(zF, 1, 0.585, 0.136, 1),
    ring(zF + 0.1, 0.985, 0.645, 0.11, 1.3, 2),
    [A.neck[0] + 0.01, A.neck[1] + 0.03, 0.1 * nt, 0.17 * nt, 0.19 * nt, 2],
    [mid[0], mid[1], 0.074 * nt, 0.13 * nt, 0.13 * nt, 3],
    [lerp(mid[0], A.poll[0], 0.72), lerp(mid[1], A.poll[1], 0.72), 0.056 * nt ** 0.6, 0.094 * nt ** 0.6, 0.092 * nt ** 0.6, 3.7],
    [A.poll[0] - 0.01, A.poll[1] - 0.012, 0.046, 0.06, 0.068, 4],
    [A.poll[0] - 0.012, A.poll[1] + 0.03, 0, 0, 0, 4],
  ];
}

// A hind leg's thigh, from the croup down to just above the hock, as level slices (geometry/animal-haunch.js): height, front edge,
// back edge, half-width, lean. Real proportions, in withers heights: the hip joint 0.80, the stifle 0.63 (at the flank fold,
// 0.11 ahead of the hip), the hock 0.37 (a third of the leg, 0.12 behind the hip); the buttock 0.19 behind the hip; the gaskin
// sweeps cleanly back along the tibia from the stifle to the point of the hock so the thigh never overhangs below the belly.
function thighOf(p) {
  const g = p.girth ** 0.75,
    t = p.bone ** 0.6;
  return [
    [0.94, zH + 0.06, zH - 0.13, 0, -0.06 * g, 2], // closed inside the upper croup
    [0.85, zH + 0.1, zH - 0.17, 0.062 * g, -0.04 * g, 2], // upper quarter tucked smoothly inside croup
    [0.74, zH + 0.142, zH - 0.185, 0.074 * g, -0.016 * g, 2], // rounded equine quarter flush-tangent with croup
    [0.62, zH + 0.172, zH - 0.12, 0.063 * g, -0.006 * g, 2], // rounded stifle forward at the flank fold
    [0.52, zH + 0.085, zH - 0.12, 0.044 * g, 0, 2], // muscular upper gaskin sloping back along the tibia
    [0.44, zH - 0.025, zH - 0.14, 0.033 * t, 0, 2], // tapered lower gaskin / Achilles tendon above the hock
  ];
}

// A leg from the shoulder blade or the quarter down to the fetlock, then the pastern and the hoof.
function leg(b, A, p, coat, q, s, hind) {
  const t = p.bone,
    i = (hind ? 2 : 0) + (s > 0 ? 1 : 0),
    f = LEGS[i],
    skin = skinOf(coat, i),
    mix = (P, Q, k, dz = 0) => [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k + dz],
    at = (P, w, front, back, bone, lean = 0, level = 0) => [P[0], P[1], w * t, front * t, back * t, bone, 2.2, lean, level];
  const S = hind
    ? [
        // the rounded quarter & gaskin (above), then the crisp backward-pointing hock and near-vertical cannon to the fetlock
        ...haunchStations(thighOf(p), { x: A.hx, hip: A.hip[0], stifle: A.stifle[0], hock: A.hock[0] }, A.rump, q === 0),
        at(A.hock, 0.03, 0.034, 0.052, 2.5, 0, 1),
        at(mix(A.hock, A.hindFetlock, 0.3), 0.022, 0.024, 0.029, 3, 0, 0.4),
        at(mix(A.hock, A.hindFetlock, 0.8), 0.019, 0.021, 0.028, 3),
        at(A.hindFetlock, 0.026, 0.028, 0.034, 3),
        [A.hindFetlock[0] + 0.01, A.hindFetlock[1] - 0.025, 0, 0, 0, 3],
      ]
    : [
        [0.95, zF - 0.02, 0, 0, 0, 0, 2, -0.074 * p.girth],
        [0.85, zF + 0.02, 0.046, 0.076, 0.084, 0.15, 2.05, -0.048 * p.girth],
        at([0.72, zF + 0.052], 0.054, 0.06, 0.088, 0.55, -0.024 * p.girth),
        at([0.625, zF + 0.024], 0.052, 0.056, 0.082, 1, -0.012 * p.girth),
        at(A.elbow, 0.044, 0.052, 0.068, 1.5, -0.004),
        at(mix(A.elbow, A.knee, 0.28), 0.04, 0.05, 0.052, 2),
        at(mix(A.elbow, A.knee, 0.78), 0.027, 0.029, 0.031, 2),
        at(A.knee, 0.031, 0.035, 0.033, 2.5),
        at(mix(A.knee, A.fetlock, 0.25), 0.021, 0.023, 0.027, 3),
        at(mix(A.knee, A.fetlock, 0.8), 0.019, 0.021, 0.027, 3),
        at(A.fetlock, 0.026, 0.028, 0.034, 3),
        [A.fetlock[0] - 0.025, A.fetlock[1] + 0.01, 0, 0, 0, 3],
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
    coat: skin,
    lay: 1,
  });
  // the pastern slopes down to the coronet, and the hoof stands under it
  const pale = coat.socks[i] > 0,
    horn = pale ? [0.3, 0.26, 0.2] : HORN,
    foot = (col, px, py, pz, nx, ny) => {
      skin(col, px, py, pz, nx, ny);
      const hard = sstep(0.058, 0.05, py);
      for (let k = 0; k < 3; k++) col[k] += (horn[k] - col[k]) * hard;
      col[3] = lerp(SLEEK, SMOOTH + 0.2, hard);
    };
  tube(
    b,
    [
      [F[0] + 0.018, F[1] - 0.005, 0, 0, 0, 0],
      [F[0], F[1], 0.025 * t, 0.027 * t, 0.031 * t, 0.35],
      [0.076, lerp(F[1], H[1], 0.44), 0.023 * t, 0.024 * t, 0.025 * t, 0.95],
      [0.054, lerp(F[1], H[1], 0.78), 0.031 * t, 0.033 * t, 0.03 * t, 1, 2.25],
      [0.028, H[1] - 0.004, 0.037 * t, 0.044 * t, 0.035 * t, 1, 2.45],
      [0.003, H[1] + 0.002, 0.042 * t, 0.05 * t, 0.039 * t, 1, 2.5],
      [0, H[1], 0, 0, 0, 1],
    ],
    {
      x,
      side: s,
      chain: [f + 2, f + 3],
      around: [6, 8, 10][q],
      sub: [1, 1, 2][q],
      coat: foot,
      lay: 1,
      // feather: long hair at the heels of a heavy horse
      fur:
        q > 0 &&
        p.feather > 0 &&
        ((out, px, py, pz, nx, ny, nz, a) => {
          const len = 0.05 * p.feather * sstep(0.05, 0.075, py) * (0.5 + 0.5 * sstep(0.2, -0.6, Math.sin(a)));
          if (len < 0.015) return false;
          out[0] = len;
          out[1] = 0.25;
          out[2] = len * 0.3;
          out[3] = 3;
          return true;
        }),
    },
  );
}

// The head: a long skull from the poll to the muzzle, deep at the jaw, with eyes, nostrils and ears; the lower lip and chin
// follow the jaw's bone.
function head(b, p, coat, q) {
  const close = q === 2,
    k = p.head,
    skin = skinOf(coat),
    eye = EYE.map(v => v * k),
    // the mouth's line runs from its corner, low on the muzzle's side, forward and a little up to the front, where the upper lip
    // overhangs the lower
    lipLine = z => (MOUTH[0] + (MOUTH[1] - MOUTH[0]) * sstep(MOUTH[2], 0.405, z / k)) * k,
    lipAt = (y, z) => {
      const reach = sstep(MOUTH[2] - 0.02, MOUTH[2] + 0.01, z / k),
        d = (y - lipLine(z)) / k;
      return {
        groove: reach * sstep(0.008, 0.0015, Math.abs(d)),
        over: reach * sstep(0.35, 0.4, z / k) * sstep(0.016, 0.002, Math.abs(d - 0.01)),
      };
    },
    // Use material coordinates for both the fold and its colour: a sunken vertex still lines the same nostril.
    // Along the muzzle the wing curls towards the bridge, widening at the front and pinching to a tail behind.
    nostrilAt = (angle, ring) => {
      const length = close ? closeHeadLength(ring) : ring;
      if (length < 0.55 || length > 0.96) return CLOSED_NOSTRIL;
      const along = (length - 0.755) / 0.112,
        elevation = Math.asin(Math.sin(angle)),
        centre = 0.52 - 0.26 * along + 0.21 * along * along,
        across = (elevation - centre) / (0.48 + 0.13 * Math.max(-1, Math.min(1, along))),
        radius = Math.hypot(along, across);
      return {
        hole: sstep(1.1, 0.52, radius),
        wing: sstep(0.72, 1.03, radius) * sstep(1.7, 1.15, radius) * sstep(-0.65, 0.12, across),
      };
    },
    face = (col, x, y, z, nx, ny, nz, angle, length) => {
      skin(col, x, y, z, nx, ny);
      // a dark, bare muzzle, dark round the eyes and in the nostrils; a blaze down the face
      const bare = Math.max(
          sstep(0.3 * k, 0.37 * k, z) * 0.75,
          close ? 0 : sstep(0.022 * k, 0.011 * k, Math.hypot(Math.abs(x) - eye[0], y - eye[1], z - eye[2])),
        ),
        hole = Math.max(nostrilAt(angle, length).hole, 0.85 * lipAt(y, z).groove),
        white =
          coat.blaze *
          sstep(0.02 * k * (0.5 + coat.blaze), 0.008 * k, Math.abs(x)) *
          sstep(0.3, 0.7, ny) *
          sstep(0.03 * k, 0.07 * k, z) *
          sstep(0.36 * k, 0.3 * k * coat.blaze, z);
      // a mule's muzzle and the rings round its eyes pale instead
      const mealy = coat.mealy
        ? Math.max(
            sstep(0.25 * k, 0.32 * k, z),
            sstep(0.045 * k, 0.03 * k, Math.hypot(Math.abs(x) - eye[0], y - eye[1], z - eye[2])) *
              sstep(0.012 * k, 0.02 * k, Math.hypot(Math.abs(x) - eye[0], y - eye[1], z - eye[2])),
          )
        : 0;
      for (let i = 0; i < 3; i++) {
        col[i] += (coat.white[i] - col[i]) * white;
        col[i] += (DARK[i] * 2 - col[i]) * bare * (1 - white) * (1 - mealy);
        col[i] += (MEALY[i] - col[i]) * mealy * 0.85;
        col[i] += (DARK[i] * 0.15 - col[i]) * hole;
      }
      col[3] = lerp(col[3], SMOOTH, Math.max(bare * 0.6, hole));
    };
  const stations = headStations(k, close),
    around = [8, 10, 24][q],
    sub = close ? 3 : 2;
  let loftPoints;
  tube(b, stations, {
    chain: [BONE.head, BONE.jaw],
    around,
    sub,
    coat: face,
    // sockets for the eyes under a bony brow, and the hollows of the nostrils
    warp: (Q, q, angle, length) => {
      // The close lids use the same scratch grid before the next tube takes it.
      if (q === 0) loftPoints = Q;
      const x = Q[q],
        y = Q[q + 1],
        z = Q[q + 2],
        { hole, wing } = nostrilAt(angle, length),
        lip = lipAt(y, z),
        cleft = sstep(0.386, 0.401, z / k) * sstep(0.012, 0, Math.abs(x) / k) * sstep(-0.033, -0.018, y / k),
        chin =
          sstep(0.022 * k, 0.006 * k, Math.hypot(y - MOUTH[3] * k, z - MOUTH[4] * k)) * sstep(MOUTH[0] * k, MOUTH[0] * k - 0.01 * k, y);
      // At the centre of the rounded muzzle the mouth folds back, with no sideways pull across the seam.
      const lipInset = close ? 0.0045 * sstep(0, 0.016, Math.abs(x) / k) : 0.0045;
      Q[q] += Math.sign(x) * (boneUnder(x, y, z, k, close) + 0.005 * k * wing - 0.009 * k * hole - lipInset * k * lip.groove);
      Q[q + 1] -= 0.006 * k * chin - 0.003 * k * wing;
      Q[q + 2] +=
        0.003 * k * wing - 0.007 * k * hole - 0.0045 * k * lip.groove + 0.005 * k * lip.over + 0.004 * k * chin - 0.0035 * k * cleft;
    },
    // the lower lip and the chin are the jaw's, below the line of the mouth
    bind: (bw, x, y, z) => {
      bw[0] = BONE.head;
      bw[1] = BONE.jaw;
      bw[2] = 1 - sstep(0.22 * k, 0.29 * k, z) * sstep(lipLine(z) + 0.003 * k, lipLine(z) - 0.004 * k, y);
    },
  });
  // the eyes under their lids, and the ears, on the skin
  const shape = headSkin(k),
    root = [0, 0, 0, 0],
    brow = [0, 0, 0, 0];
  skin(root, 0.04 * k, 0.04 * k, 0.012 * k, 0, 1);
  skin(brow, eye[0], eye[1] + 0.03 * k, eye[2], 1, 0);
  // Bare lid margins darken with the coat. A lighter margin would stand out on a dark horse.
  const lid = [0, 1, 2].map(i => (close ? Math.min(brow[i] * 0.72, DARK[i]) : lerp(brow[i], DARK[i] * 2, 0.85)));
  if (close) {
    const surface = headSkin(k, true),
      rings = (stations.length - 1) * sub + 1,
      cheek = (z, y) => {
        const point = surface.side(z, y, 1);
        const x = closeCheekAt(loftPoints, rings, around, point[1], point[2], 0.012 * k);
        if (Number.isFinite(x)) point[0] = x + 0.00055 * k;
        return point;
      };
    closeHorseEyes(b, cheek, k, lid, SLEEK, BONE.head, face);
  }
  for (const s of [-1, 1]) {
    if (!close) eyeWithLids(b, shape, k, s, lid, SMOOTH, BONE.head, q);
    ear(b, shape, k, s, p.ear, root, DARK, SLEEK, s < 0 ? BONE.earL : BONE.earR, q);
  }
  if (!p.upright) forelock(b, shape, k, p, coat.hair, q); // a mule's brush has none
}

/**
 * The arrays of one version of a horse's skinned mesh, as `GeometryBuilder.parts` gives them (positions, normals, colours, tags,
 * bone indices and weights), standing at the origin with its nose to +z.
 * @param {number | number[] | null} hex Its coat's colour (sRGB hex, or linear [r, g, b]); null for a coded coat (`codedCoat`),
 *   to be coloured after it is cast.
 * @param {number} cloth The saddle cloth's colour (sRGB hex).
 * @param {boolean} tack Saddled and bridled.
 * @param {object} p Its build (`buildOf`).
 * @param {number} q Its detail: 0 far, 1 between, 2 near.
 * @param {boolean | number} marked With the white socks and blaze its colour gives it; a number picks which.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] The world's noise for a grey's dapples.
 * @param {number | null} [barding] A warhorse's armour, its plates' colour (sRGB hex): crupper, peytral, crinet and chanfron; null
 *   for none.
 */
function horseParts(hex, cloth, tack, p, q, marked, options = NO_ANIMAL_OPTIONS, barding = null) {
  const b = new GB(),
    K = WITHERS * p.size,
    A = anatomy(p),
    coat = { ...(hex === null ? codedCoat(marked) : coatOf(hex, marked)), mealy: p.mealy, fbm: animalNoise(options).fbm },
    S = trunkStations(A, p),
    HM = headMatrix(A, K);
  if (p.hairColour != null) coat.hair = C(p.hairColour);
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  b.M = new THREE.Matrix4().makeScale(K, K, K);
  tube(b, S, {
    chain: [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    around: [10, 14, 20][q],
    sub: [2, 2, 3][q],
    coat: skinOf(coat),
    // the muscle under the hide: a hollow in the flank before the stifle, the two rounds of the croup with the spine's channel
    // between them, the breast's two pillars
    warp: (Q, q) => {
      const x = Q[q],
        y = Q[q + 1],
        z = Q[q + 2],
        flank = sstep(0.11, 0.02, Math.hypot(y - 0.72, (z - zH - 0.32) * 0.8)),
        channel = sstep(0.05, 0, Math.abs(x)) * sstep(0.9, 0.96, y) * sstep(zH + 0.36, zH + 0.2, z) * sstep(zH - 0.2, zH - 0.08, z),
        breast = sstep(0.03, 0, Math.abs(x)) * sstep(zF + 0.02, zF + 0.1, z) * sstep(0.86, 0.72, y) * sstep(0.56, 0.66, y);
      Q[q] -= Math.sign(x) * 0.014 * flank * p.girth;
      Q[q + 1] -= 0.012 * channel;
      Q[q + 2] -= 0.014 * breast;
    },
  });
  for (const s of [-1, 1]) {
    leg(b, A, p, coat, q, s, false);
    leg(b, A, p, coat, q, s, true);
  }
  hair(b, A, p, coat, q);
  if (tack) tackUp(b, S, A, p, C(cloth), q, HM, K);
  if (barding !== null && barding !== undefined) bard(b, S, A, p, C(barding), q, HM);
  b.M = HM;
  head(b, p, coat, q);
  b.M = null;
  return b.parts(true);
}

// The head hangs from the poll, its face sloping down.
function headMatrix(A, K) {
  return new THREE.Matrix4()
    .makeTranslation(0, A.poll[0] * K, A.poll[1] * K)
    .multiply(new THREE.Matrix4().makeRotationX(0.92))
    .multiply(new THREE.Matrix4().makeScale(K, K, K));
}

/**
 * The numbers of a horse build by name: the world's own (`options.horseBuilds`), else the kit's (`HORSE_BUILDS`), else a riding horse.
 * @param {string} build
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
const buildOf = (build, options = NO_ANIMAL_OPTIONS) => presetOf(build, options.horseBuilds, HORSE_BUILDS, 'riding');
/**
 * A rider's horse, near and far, as a figure's look gives it: the arrays of both skins (`horseParts` at detail 2 and 0), saddled
 * and bridled unless the look rides it bareback, and barded when the look names its barding's colour.
 * @param {{ horse: number | number[], saddle: number, steed?: string, bareback?: boolean, barding?: number }} L The coat's
 *   colour, the saddle cloth's, the build, whether it is ridden with no saddle or bridle, and the barding's colour.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
const riderHorseParts = (L, options = NO_ANIMAL_OPTIONS) =>
  [2, 0].map(q => horseParts(L.horse, L.saddle, !L.bareback, buildOf(L.steed, options), q, true, options, L.barding ?? null));

/**
 * A horse standing, as one plain indexed geometry with no markings of its own: for a picket line or a team in harness, which a
 * crowd draws many times over.
 * @param {number | number[]} hex Its coat's colour.
 * @param {number} [cloth] The saddle cloth's colour (sRGB hex).
 * @param {boolean} [tack] Saddled and bridled.
 * @param {string} [build] Its build's name (`buildOf`).
 * @param {boolean} [far] The lightest version, for a herd of hundreds.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function horseGeometry(hex, cloth = 0x6a2a26, tack = true, build = 'riding', far = false, options = NO_ANIMAL_OPTIONS) {
  return geometryOf(indexParts(horseParts(hex, cloth, tack, buildOf(build, options), far ? 0 : 1, false, options)));
}

export { HABITS, SEAT, WITHERS, anatomy, buildOf, headMatrix, horseGeometry, horseParts, jointsAt, riderHorseParts };
