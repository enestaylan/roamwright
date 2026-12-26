/**
 * A horse's build as the parts of a field (creature-field.js): its bones where they show, the muscle groups that lie over them, and the
 * hollows between, in withers heights (a horse a metre and a half at the withers is 1 high), hooves at y = 0 and nose to +z. The limbs are
 * in horse-limbs.js, the head in horse-skull.js.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, QUADRUPED_BONES } from '../../motion/animals/quadruped-rig.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { EYE, NOSTRIL, dockLine, headFrame, horseLandmarks } from './horse-landmarks.js';
import { foreLeg, hindLeg } from './horse-limbs.js';
import { skull } from './horse-skull.js';
import { mirrorBone } from './quadruped-bones.js';

function trunk(A, p) {
  const girth = p.girth,
    chestGirth = p.chest ?? 1,
    { hips, chest } = BONE,
    // top of the back, underline, half-width, height of the widest place, squareness above and below
    ring = (z, top, low, w, mid, above = 2, below = 2.2) => [
      mid,
      z,
      top - mid,
      mid - (mid - low) * lerp(1, girth, 0.35),
      w * girth,
      above,
      below,
    ];
  return [
    {
      loft: [
        ring(-0.46, 0.885, 0.76, 0.03, 0.83),
        ring(-0.42, 0.927, 0.68, 0.08, 0.82),
        ring(-0.34, 0.944, 0.62, 0.13, 0.8, 2),
        ring(-0.23, 0.966, 0.6, 0.152, 0.79, 2),
        ring(-0.151, 0.964, 0.59, 0.156, 0.78, 2),
        ring(-0.077, 0.947, 0.57, 0.163, 0.76, 2.1),
        ring(0.01, 0.931, 0.545, 0.175, 0.74, 2.1),
        ring(0.11, 0.934, 0.53, 0.179 * lerp(1, chestGirth, 0.3), 0.725, 1.9),
        ring(0.2, 0.966, 0.525, 0.168 * lerp(1, chestGirth, 0.6), 0.715, 1.7),
        ring(0.28, 0.99, 0.532, 0.146 * chestGirth, 0.71, 1.55),
        ring(0.36, 0.975, 0.55, 0.122 * chestGirth, 0.71, 1.7),
        ring(0.44, 0.9, 0.57, 0.096 * chestGirth, 0.71, 2),
        ring(0.478, 0.82, 0.61, 0.055 * chestGirth, 0.71, 2),
      ].map(([mid, z, up, down, w, a, b]) => [mid, z, up, mid - down, w, a, b]),
      bone: [hips, hips, hips, hips, hips, BONE.root, BONE.root, BONE.ribs, BONE.ribs, chest, chest, chest, chest],
    },
    // the hollow of the flank before the hip, wide and shallow, and the last ribs under the skin
    { swell: [0.15 * girth, 0.83, -0.09], r: [0.09, 0.085, 0.09], by: -0.003 },
    ...[0, 1, 2, 3].map(i => ({ swell: [0.17 * girth, 0.72, -0.02 + i * 0.045], r: [0.05, 0.13, 0.021], tilt: -0.2, by: 0.0014 })),
    // the flat muscle that fills between the withers and the top of the blade
    {
      muscle: [
        [0.035, 0.915, 0.14, 0.03],
        [0.04, 0.945, 0.24, 0.034],
        [0.04, 0.945, 0.34, 0.034],
      ],
      k: 0.05,
      bone: chest,
    },
    // the withers' ridge, and the back's muscle either side of the spine
    {
      muscle: [
        [0, 0.908, 0.03, 0.02],
        [0, 0.94, 0.12, 0.026],
        [0, 0.972, 0.21, 0.03],
        [0, 0.98, 0.29, 0.032],
        [0, 0.95, 0.39, 0.036],
      ],
      k: 0.055,
      bone: chest,
    },
    {
      muscle: [
        [0.045, 0.908, -0.142, 0.045],
        [0.05, 0.886, 0, 0.045],
        [0.05, 0.9, 0.14, 0.038],
      ],
      k: 0.04,
      bone: [hips, BONE.root, chest],
    },
  ];
}

// What shows once the flesh is gone from under the hide: the ribs, the ridge of the spine, the point of the hip and the blade's
// spine stand out of it, and the flank and the belly fall in between them.
function wasted(p) {
  const girth = p.girth,
    { hips, chest, ribs, scapula } = BONE;
  return [
    { swell: [0.15 * girth, 0.72, -0.2], r: [0.09, 0.15, 0.1], by: -0.03 * p.withered },
    { swell: [0, 0.57, -0.13], r: [0.2, 0.09, 0.22], by: -0.05 * p.withered },
    ...Array.from({ length: 9 }, (_, i) => {
      const z = -0.1 + i * 0.042,
        w = (0.165 + 0.012 * Math.sin((i / 8) * Math.PI)) * girth;
      return {
        muscle: [
          [0.6 * w, 0.905, z + 0.012, 0.007],
          [0.985 * w, 0.81, z, 0.0105],
          [1.015 * w, 0.71, z - 0.014, 0.0105],
          [0.72 * w, 0.6, z - 0.02, 0.007],
        ],
        k: 0.009,
        bone: ribs,
      };
    }),
    {
      muscle: [
        [0, 0.95, -0.36, 0.012],
        [0, 0.973, -0.16, 0.013],
        [0, 0.945, 0.02, 0.013],
        [0, 0.99, 0.24, 0.015],
      ],
      k: 0.014,
      bone: [hips, hips, BONE.root, chest],
    },
    { ball: [0.105 * girth, 0.915, -0.215], r: [0.026, 0.03, 0.038], k: 0.02, bone: hips },
    {
      muscle: [
        [0.075 * girth, 0.925, 0.26, 0.012],
        [0.128 * girth, 0.8, 0.37, 0.013],
        [0.13 * girth, 0.71, 0.43, 0.015],
      ],
      k: 0.014,
      bone: scapula,
    },
  ];
}

// The bones and flesh of the tail, bare of its hair.
function dockOf(A) {
  const [y, z] = A.dock;
  return [
    {
      muscle: [[0, y - 0.022, z + 0.06, 0.03], ...dockLine(A).map(([a, b, r]) => [0, a, b, r])],
      k: 0.03,
      bone: [BONE.hips, BONE.tail, BONE.tail, BONE.tail + 1, BONE.tail + 2],
    },
  ];
}

function neckAndCrest(A, p) {
  const t = p.neck[1],
    { chest, neck, neck2, neck3, head } = BONE,
    [y0, z0] = A.neck,
    [y1, z1] = A.poll,
    at = (u, bow = 0) => {
      const l = Math.hypot(y1 - y0, z1 - z0);
      return [lerp(y0, y1, u) + (bow * (z1 - z0)) / l, lerp(z0, z1, u) - (bow * (y1 - y0)) / l];
    };
  const station = (u, bow, up, down, w, a = 1.8, b = 2) => [...at(u, bow), up * lerp(1, t, 0.7), down * lerp(1, t, 0.6), w * t, a, b];
  return [
    {
      loft: [
        station(-0.16, 0, 0.13, 0.188, 0.092),
        station(0.05, 0, 0.152, 0.202, 0.092),
        station(0.28, 0.006, 0.146, 0.174, 0.079),
        station(0.52, 0.012, 0.126, 0.132, 0.066),
        station(0.76, 0.01, 0.106, 0.09, 0.053),
        station(0.95, 0, 0.074, 0.066, 0.042),
        station(1.03, -0.004, 0.03, 0.05, 0.03),
      ],
      k: 0.09,
      bone: [chest, chest, neck, neck2, neck3, head, head],
    },
    // the crest's firm edge, the splenius and the long muscle from jaw to arm that borders the jugular's groove
    {
      muscle: [
        [0, ...at(0.1, 0.13), 0.022],
        [0, ...at(0.4, 0.124), 0.024],
        [0, ...at(0.75, 0.088), 0.02],
      ],
      k: 0.04,
      bone: [neck, neck2, neck3],
    },
    {
      muscle: [
        [0.045, ...at(0.12, 0.05), 0.055],
        [0.036, ...at(0.5, 0.03), 0.045],
        [0.024, ...at(0.86, 0.016), 0.028],
      ],
      k: 0.05,
      bone: [neck, neck2, neck3],
    },
    {
      muscle: [
        [0.024, ...at(0.92, -0.022), 0.02],
        [0.04, ...at(0.55, -0.055), 0.036],
        [0.064, ...at(0.16, -0.07), 0.05],
        [0.088, 0.735, 0.45, 0.05],
      ],
      k: 0.035,
      bone: [neck3, neck2, neck, BONE.scapula],
    },
    { swell: [0.066, ...at(0.42, -0.1)], r: [0.06, 0.036, 0.25], tilt: -0.75, by: -0.012 },
  ].map(part => ({ ...part }));
}

/**
 * A horse of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 * @param {object} build The build.
 * @returns {import('./creature-skin.js').CreaturePlan & { landmarks: object }}
 */
function horsePlan(build) {
  const A = horseLandmarks(build),
    field = createCreatureField([
      ...trunk(A, build),
      ...(build.withered ? wasted(build) : []),
      ...neckAndCrest(A, build),
      ...foreLeg(A, build),
      ...hindLeg(A, build),
      ...dockOf(A),
      ...skull(A, build),
    ]),
    head = headFrame(A, build),
    noseZ = head(0, 0, 0.4)[2],
    noseY = head(0, 0, 0.42)[1],
    eyeAt = head(EYE[0], EYE[1], EYE[2]),
    noseAt = head(...NOSTRIL),
    lipsAt = head(0, -0.05, 0.4),
    fine = 0.0036,
    high = 0.0062,
    body = 0.013;
  return {
    field,
    landmarks: A,
    bones: QUADRUPED_BONES,
    mirror: mirrorBone,
    spacing: {
      x: x => (x < 0.12 ? 0.0085 : 0.011),
      y: y => (y < 0.34 ? 0.0095 : y > noseY - 0.04 ? lerp(body, high, sstep(noseY - 0.04, noseY, y)) : body),
      // close over the head, and where the cannons stand, or the groove before the tendons comes out as a row of dents
      z: z =>
        Math.min(
          lerp(body, fine, sstep(A.poll[1] - 0.09, A.poll[1] - 0.03, z) * sstep(noseZ + 0.2, noseZ + 0.1, z)),
          lerp(0.0075, body, sstep(0.045, 0.07, Math.min(Math.abs(z - A.fetlock[1] + 0.008), Math.abs(z - A.hindFetlock[1] + 0.018)))),
        ),
    },
    // widest at the neck's root, which bends the most, wide over the shoulder, the stifle and the neck; a finger's breadth at the knee and below; none in the head
    supple: (x, y, z) =>
      z > A.poll[1] - 0.02 && y > 0.75
        ? 0.012
        : y < 0.5
          ? lerp(0.008, 0.02, sstep(0.34, 0.5, y))
          : lerp(0.02, 0.045, clamp((y - 0.5) / 0.14, 0, 1)) + 0.04 * sstep(0.12, 0.3, z) * sstep(0.72, 0.86, y),
    fine: (x, y, z) => (z > A.poll[1] - 0.02 && y > noseY - 0.05 ? 0.0016 : y < 0.42 ? 0.0021 : 0.005),
    care: (x, y, z) => {
      const eye = Math.hypot(x - eyeAt[0], y - eyeAt[1], z - eyeAt[2]),
        nose = Math.hypot(x - noseAt[0], y - noseAt[1], z - noseAt[2]),
        mouth = Math.hypot(y - lipsAt[1], z - lipsAt[2]);
      return Math.max(
        z > A.poll[1] - 0.04 && y > noseY - 0.05 ? 40 : y < 0.42 ? 14 : 1 + 2 * sstep(0.14, 0.07, Math.hypot(y - 0.8, z - 0.38)), // and before the shoulder, where a lowered neck folds
        260 * sstep(0.055, 0.03, Math.min(eye, nose)),
        160 * sstep(0.07, 0.04, mouth),
      );
    },
  };
}

export { horsePlan };
