/**
 * An ape's build as the parts of a field (creature-field.js), in withers heights, its knuckles and its soles at y = 0 and its face to +z: a chimpanzee
 * of 72 cm at the shoulders as it stands on its knuckles, its upper arm 30 cm, its forearm 28, its thigh 29, its shank 25 and its foot 25, its trunk
 * falling some 25 degrees from the shoulders to the hips, its skull 21 cm from the nape to the lips. Where the flesh lies between those is an
 * estimate by eye from photographs. A build's `great` runs from a small ape with a round skull over a short face (0) to a big one whose muzzle juts (1).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { beastPlan, tailCurve, tailPart } from './beast-plan.js';
import { beastSkull } from './beast-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { primateHead } from './primate-head.js';

/**
 * Where an ape's joints and landmarks are, [height, place along the body] each, in withers heights.
 *
 * @param {object} build The animal's build.
 * @returns {object} The landmarks by name.
 */
function primateLandmarks(build) {
  const fore = 0.3 * build.long,
    hind = -0.32 * build.long,
    neck = [0.92, fore + 0.04];
  return {
    fore,
    hind,
    paw: build.paw,
    floor: 0.52,
    sx: 0.215 * build.girth,
    hx: 0.135 * build.girth,
    blade: [0.96, fore - 0.06],
    shoulder: [0.87, fore + 0.03],
    elbow: [0.5, fore - 0.045],
    // the hand stands upright on the middle bones of its fingers
    wrist: [0.165, fore - 0.005],
    knuckle: [0.07, fore + 0.03],
    pad: [0, fore + 0.03],
    hip: [0.64, hind + 0.03],
    stifle: [0.385, hind + 0.19],
    hock: [0.085, hind + 0.03],
    heel: [0.032, hind + 0.19],
    hindPad: [0, hind + 0.23],
    neck,
    poll: [0.955 + 0.3 * (build.neck[2] - 0.3), fore + 0.04 + 0.13 * build.neck[0]],
    dock: [0.66, hind - 0.1],
    root: [0.72, 0],
    loin: [0.7, hind + 0.14],
    back: [0.8, fore - 0.2],
    ribs: [0.72, fore - 0.14],
  };
}

/**
 * `p.tail`: [how long, how it hangs, how thick], a stub of nothing where it is 0.
 *
 * @param {object} A The body's landmarks.
 * @returns {number[][]} The tail's line.
 */
const primateTail = (A, p) => {
  const [long, up, thick] = p.tail;
  return tailCurve(A.dock, {
    long: 0.04 + long,
    slopes: long ? [-0.9, -0.7 + up, -0.1 + up, 0.6 + up, 1.1 + up] : [-1.2, -1.4],
    round: long ? [0.034, 0.024, 0.019, 0.017, 0.012].map(r => r * thick) : [0.05, 0.03, 0.012],
  });
};

function trunk(landmarks, build) {
  const { fore, hind } = landmarks,
    { hips, chest, root, ribs, scapula } = BONE,
    coat = 0.02 * build.fur,
    girth = build.girth,
    lean = build.gaunt, // starved: the belly gone up under the ribs, the loins narrow
    ring = (z, top, foot, half, mid, above = 2.1, below = 2.1) => [
      mid,
      z,
      top - mid + coat,
      mid - foot + coat,
      half * girth + coat,
      above,
      below,
    ];
  return [
    {
      loft: [
        ring(hind - 0.13, 0.66, 0.53, 0.05, 0.6),
        ring(hind - 0.09, 0.725, 0.47, 0.13, 0.6),
        ring(hind - 0.01, 0.785, 0.44, 0.175, 0.61),
        ring(hind + 0.12, 0.825, 0.435 + 0.08 * lean, 0.185 - 0.03 * lean, 0.63),
        ring(hind + 0.24, 0.87, 0.445 + 0.13 * lean, 0.21 - 0.045 * lean, 0.65),
        ring(lerp(hind, fore, 0.56), 0.91, 0.465 + 0.09 * lean, 0.23 - 0.025 * lean, 0.67),
        ring(fore - 0.17, 0.955, 0.485, 0.24, 0.7),
        ring(fore - 0.06, 0.985, 0.525, 0.235, 0.735),
        ring(fore + 0.02, 0.985, 0.585, 0.205, 0.77),
        ring(fore + 0.08, 0.955, 0.66, 0.15, 0.8),
        ring(fore + 0.115, 0.9, 0.73, 0.08, 0.81),
      ],
      bone: [hips, hips, hips, hips, root, root, ribs, ribs, chest, chest, chest],
    },
    // the great muscles of the breast from the breast bone to the arm, and the cowl from the skull over the shoulders
    {
      muscle: [
        [0.05, 0.66, fore + 0.03, 0.07],
        [0.12, 0.73, fore + 0.045, 0.08],
        [landmarks.sx - 0.015, 0.82, fore + 0.035, 0.075],
      ],
      k: 0.05,
      bone: chest,
    },
    {
      muscle: [
        [0.04, 0.94, fore - 0.13, 0.05],
        [0.09, 0.955 + build.hump, fore - 0.03, 0.065],
        [0.16, 0.92, fore + 0.01, 0.07],
      ],
      k: 0.08,
      bone: scapula,
    },
    {
      muscle: [
        [0.05, 0.735, hind - 0.03, 0.05],
        [0.06, 0.8, hind + 0.18, 0.045],
        [0.07, 0.88, fore - 0.24, 0.05],
      ],
      k: 0.06,
      bone: [hips, root, chest],
    },
    // starved, its ribs and the points of its hips stand out
    ...(lean
      ? [
          ...[0, 1, 2, 3, 4].map(i => ({
            muscle: [
              [0.13 * girth, 0.86 - 0.02 * i, fore - 0.1 - 0.062 * i, 0.012],
              [0.222 * girth, 0.72 - 0.02 * i, fore - 0.09 - 0.062 * i, 0.016],
              [0.17 * girth, 0.57 - 0.005 * i, fore - 0.03 - 0.062 * i, 0.012],
            ],
            k: 0.028,
            bone: ribs,
          })),
          { ball: [0.12 * girth, 0.76, hind + 0.09], r: [0.045, 0.04, 0.05], k: 0.04, bone: hips },
        ]
      : []),
  ];
}

function neck(A, p) {
  const t = p.neck[1],
    { chest, neck: neck1, neck2, neck3, head } = BONE,
    [y0, z0] = A.neck,
    [y1, z1] = A.poll,
    S = (u, up, down, w, dy = 0) => [lerp(y0, y1, u) + dy, lerp(z0, z1, u), up * t, down * t, w * t];
  return [
    {
      loft: [
        S(-0.7, 0.09, 0.2, 0.15, -0.03),
        S(-0.1, 0.1, 0.17, 0.145, -0.02),
        S(0.4, 0.1, 0.14, 0.13, -0.01),
        S(0.85, 0.095, 0.12, 0.115),
        S(1.25, 0.075, 0.09, 0.09),
        S(1.5, 0.04, 0.05, 0.05),
      ],
      k: 0.09,
      bone: [chest, chest, neck1, neck2, neck3, head],
    },
  ];
}

// The fingers folded under the hand: from its knuckles forward and down to their middle bones, which bear the weight, and back.
function fist(x, A, i, m) {
  const [ky, kz] = A.knuckle,
    [wy, wz] = A.wrist,
    pawScale = m * A.paw;
  return [
    {
      muscle: [
        [x, wy - 0.01, wz + 0.004, 0.037 * pawScale],
        [x, lerp(wy, ky, 0.55), lerp(wz, kz, 0.5) - 0.002, 0.044 * pawScale],
        [x, ky + 0.018, kz - 0.008, 0.043 * pawScale],
      ],
      flat: 1.18,
      k: 0.02,
      bone: [i + 2, i + 2, i + 2],
    },
    ...[-1.5, -0.5, 0.5, 1.5].map(n => {
      const across = x + n * 0.0265 * pawScale,
        less = 1 - 0.05 * Math.abs(n - 0.3);
      return {
        muscle: [
          [across, ky + 0.014, kz + 0.004, 0.0175 * pawScale],
          [across, ky - 0.012, kz + 0.044 * less, 0.0178 * pawScale],
          [across, 0.019, kz + 0.052 * less, 0.0165 * pawScale],
          [across, 0.017, kz + 0.014, 0.0155 * pawScale],
        ],
        flat: 0.86,
        k: 0.006,
        paired: true,
        bone: i + 3,
      };
    }),
    // the thumb, short and held along the hand's inner edge
    {
      muscle: [
        [x - 0.038 * pawScale, lerp(wy, ky, 0.4), kz - 0.018, 0.016 * pawScale],
        [x - 0.056 * pawScale, ky + 0.012, kz + 0.004, 0.0145 * pawScale],
        [x - 0.052 * pawScale, ky - 0.018, kz + 0.02, 0.0115 * pawScale],
      ],
      k: 0.009,
      paired: true,
      bone: i + 2,
    },
  ];
}

function foreLeg(A, p) {
  const x = A.sx,
    i = LEGS[1],
    coat = 0.012 * p.fur,
    boneScale = p.bone,
    { scapula } = BONE,
    [ey, ez] = A.elbow,
    [sy, sz] = A.shoulder,
    [wy, wz] = A.wrist,
    [by, bz] = A.blade,
    down = (k, dz = 0) => [lerp(ey, wy, k), lerp(ez, wz, k) + dz];
  return [
    {
      muscle: [
        [x - 0.1, by - 0.03, bz - 0.04, 0.06],
        [x - 0.05, by - 0.08, bz - 0.01, 0.085 * boneScale],
        [x - 0.01, sy - 0.02, sz - 0.03, 0.08 * boneScale],
      ],
      flat: 0.8,
      k: 0.07,
      bone: scapula,
    },
    // the cap of the shoulder, the upper arm fore and aft, and the point of the elbow
    {
      ball: [x + 0.012, sy - 0.015, sz - 0.005],
      r: [0.076 * boneScale + coat, 0.095, 0.082 * boneScale + coat],
      k: 0.045,
      bone: [scapula, i],
    },
    {
      muscle: [
        [x + 0.008, sy - 0.07, sz + 0.012, 0.055 * boneScale + coat],
        [x + 0.004, lerp(sy, ey, 0.55), lerp(sz, ez, 0.5) + 0.02, 0.056 * boneScale + coat],
        [x + 0.002, ey + 0.045, ez + 0.026, 0.043 * boneScale + coat],
      ],
      k: 0.035,
      bone: i,
    },
    {
      muscle: [
        [x - 0.005, sy - 0.05, sz - 0.05, 0.056 * boneScale + coat],
        [x + 0.004, lerp(sy, ey, 0.5), lerp(sz, ez, 0.5) - 0.028, 0.054 * boneScale + coat],
        [x + 0.004, ey + 0.03, ez - 0.02, 0.04 * boneScale + coat],
      ],
      k: 0.035,
      bone: [i, i, i + 1],
    },
    { ball: [x + 0.002, ey + 0.004, ez - 0.026], r: [0.034 * boneScale, 0.04, 0.03], k: 0.03, bone: i + 1 },
    // the forearm, thickest a hand below the elbow
    {
      muscle: [
        [x + 0.004, ey + 0.01, ez + 0.012, 0.045 * boneScale + coat],
        [x + 0.006, ...down(0.25, 0.012), 0.053 * boneScale + coat],
        [x + 0.003, ...down(0.6, 0.006), 0.043 * boneScale + coat],
        [x, ...down(0.9, 0), 0.034 * boneScale + 0.6 * coat],
        [x, wy, wz, 0.034 * boneScale + 0.3 * coat],
      ],
      k: 0.035,
      bone: [i + 1, i + 1, i + 1, i + 1, i + 2],
    },
    ...fist(x, A, i, lerp(1, boneScale, 0.6)),
  ];
}

function hindLeg(A, p) {
  const x = A.hx,
    i = LEGS[3],
    coat = 0.011 * p.fur,
    boneScale = p.bone,
    pawScale = A.paw * lerp(1, boneScale, 0.6),
    { hips, root } = BONE,
    [hy, hz] = A.hip,
    [sy, sz] = A.stifle,
    [ky, kz] = A.hock,
    [, tz] = A.heel;
  return [
    { ball: [0.09, hy + 0.01, hz - 0.03], r: [0.08, 0.09, 0.1], k: 0.06, bone: hips },
    {
      muscle: [
        [x - 0.02, hy, hz + 0.005, 0.085 * boneScale],
        [x + 0.004, lerp(hy, sy, 0.45), lerp(hz, sz, 0.45), 0.08 * boneScale + coat],
        [x + 0.008, sy + 0.04, sz - 0.028, 0.06 * boneScale + coat],
        [x + 0.006, sy - 0.005, sz - 0.012, 0.046 * boneScale + coat],
      ],
      flat: 0.85,
      k: 0.05,
      bone: [hips, i, i, i + 1],
    },
    {
      muscle: [
        [0.075, hy - 0.05, hz - 0.045, 0.06],
        [x - 0.008, lerp(hy, sy, 0.6), lerp(hz, sz, 0.35) - 0.02, 0.055 * boneScale + coat],
        [x, sy - 0.01, sz - 0.055, 0.04 * boneScale + coat],
      ],
      k: 0.05,
      bone: [hips, i, i + 1],
    },
    {
      muscle: [
        [x, sy + 0.08, sz - 0.02, 0.055],
        [0.09, sy + 0.17, sz + 0.03, 0.065],
      ],
      flat: 0.6,
      k: 0.07,
      bone: [i, root],
    },
    // the shank, its small calf high up
    {
      muscle: [
        [x + 0.004, sy - 0.02, sz - 0.022, 0.044 * boneScale + coat],
        [x + 0.002, lerp(sy, ky, 0.3), lerp(sz, kz, 0.38), 0.048 * boneScale + coat],
        [x, lerp(sy, ky, 0.7), lerp(sz, kz, 0.75), 0.036 * boneScale + coat],
        [x, ky + 0.015, kz + 0.002, 0.033 * boneScale + 0.5 * coat],
      ],
      k: 0.035,
      bone: [i + 1, i + 1, i + 1, i + 2],
    },
    // the foot, a hand with a heel: its long sole, four toes, and the great toe standing off to the inside like a thumb
    { ball: [x, 0.034, kz - 0.02], r: [0.034 * pawScale, 0.034, 0.042], k: 0.03, bone: i + 2 },
    {
      muscle: [
        [x, 0.05, kz + 0.012, 0.034 * pawScale],
        [x + 0.002, 0.042, lerp(kz, tz, 0.55), 0.036 * pawScale],
        [x + 0.003, 0.03, tz - 0.004, 0.032 * pawScale],
      ],
      flat: 1.35,
      k: 0.022,
      bone: [i + 2, i + 2, i + 3],
    },
    ...[-1.2, -0.4, 0.4, 1.2].map(n => {
      const reach = 1 - 0.09 * Math.abs(n + 0.3);
      return {
        muscle: [
          [x + 0.006 + n * 0.025 * pawScale, 0.032, tz + 0.012, 0.0165 * pawScale],
          [x + 0.007 + n * 0.027 * pawScale, 0.028, tz + 0.05 * reach, 0.0155 * pawScale],
          [x + 0.007 + n * 0.027 * pawScale, 0.015, tz + 0.083 * reach, 0.0135 * pawScale],
        ],
        k: 0.006,
        paired: true,
        bone: i + 3,
      };
    }),
    {
      muscle: [
        [x - 0.026 * pawScale, 0.032, tz - 0.085, 0.021 * pawScale],
        [x - 0.056 * pawScale, 0.026, tz - 0.035, 0.0185 * pawScale],
        [x - 0.07 * pawScale, 0.018, tz + 0.012, 0.0165 * pawScale],
      ],
      k: 0.014,
      paired: true,
      bone: [i + 2, i + 2, i + 3],
    },
  ];
}

/**
 * An ape of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 *
 * @param {object} p The animal's build.
 */
function primatePlan(p) {
  const A = primateLandmarks(p),
    headTable = primateHead(p),
    field = createCreatureField(
      [
        ...trunk(A, p),
        ...neck(A, p),
        ...foreLeg(A, p),
        ...hindLeg(A, p),
        tailPart(primateTail(A, p), p.tail[0] ? 0.03 : 0.05),
        ...beastSkull(A, headTable),
      ],
      { axes: 3 },
    );
  return beastPlan(field, A, headTable, {
    grain: 0.0145,
    fine: 0.0042,
    paws: 0.12,
    supple: (x, y, z) =>
      y < A.elbow[0] - 0.05
        ? lerp(0.012, 0.045, sstep(0.12, A.elbow[0], y))
        : 0.05 +
          0.05 * sstep(0.12, 0.05, Math.hypot(y - A.shoulder[0] + 0.05, z - A.shoulder[1])) +
          0.05 * sstep(0.2, 0.08, Math.hypot(y - A.hip[0], z - A.hip[1])),
  });
}

export { primateLandmarks, primatePlan, primateTail };
