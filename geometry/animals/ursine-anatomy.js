/**
 * A bear's build as the parts of a field (creature-field.js), in withers heights, paws at y = 0 and nose to +z: a brown bear of 1.05 m at the hump, 1.9 m
 * from its nose to its rump, with a head of 40 cm, a forepaw 14 cm broad with claws of 7 cm and a hind foot 26 cm long that it sets down whole, heel
 * and all, as a man does. Where the flesh lies between those is an estimate by eye from photographs.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { beastPlan, roundPaw, tailCurve, tailPart } from './beast-plan.js';
import { beastSkull } from './beast-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { ursineHead } from './ursine-head.js';

/**
 * Where a bear's joints and landmarks are, [height, place along the body] each, in withers heights.
 *
 * @param {object} build The animal's build.
 * @returns {object} The landmarks by name.
 */
function ursineLandmarks(build) {
  const elbow = build.leg,
    fore = 0.42 * build.long,
    hind = -0.42 * build.long,
    neck = [0.8, fore + 0.06];
  return {
    fore,
    hind,
    paw: build.paw,
    floor: elbow - 0.04,
    sx: 0.165 * build.girth,
    hx: 0.155 * build.girth,
    blade: [0.92, fore - 0.05],
    shoulder: [elbow + 0.19, fore + 0.09],
    elbow: [elbow, fore - 0.07],
    wrist: [0.125, fore - 0.02],
    knuckle: [0.055, fore + 0.02],
    pad: [0, fore + 0.09],
    hip: [0.72, hind + 0.06],
    stifle: [elbow - 0.02, hind + 0.2],
    // the ankle low over the heel, and the foot flat before it
    hock: [0.105, hind + 0.0],
    heel: [0.035, hind + 0.12],
    hindPad: [0, hind + 0.175],
    neck,
    poll: [0.8 + 0.4 * (build.neck[2] - 0.2), fore + 0.06 + 0.3 * build.neck[0]],
    dock: [0.78, hind - 0.12],
    root: [0.72, 0],
    loin: [0.78, hind + 0.22],
    back: [0.8, fore - 0.26],
    ribs: [0.7, fore - 0.2],
  };
}

/**
 * A bear's tail, a stub that hangs from the croup.
 *
 * @param {object} landmarks Its landmarks.
 * @returns {number[][]} The tail's line.
 */
const ursineTail = landmarks => tailCurve(landmarks.dock, { long: 0.09, slopes: [-1.0, -1.3], round: [0.05, 0.04, 0.02] });

function trunk(landmarks, build) {
  const { fore, hind, floor } = landmarks,
    { hips, chest, root, ribs, scapula } = BONE,
    c = 0.022 * build.fur,
    w = build.girth,
    ring = (z, top, foot, half, mid, above = 2.1, below = 2.1) => [mid, z, top - mid + c, mid - foot + c, half * w + c, above, below];
  return [
    {
      loft: [
        ring(hind - 0.16, 0.74, 0.55, 0.06, 0.64),
        ring(hind - 0.12, 0.81, 0.47, 0.135, 0.64),
        ring(hind - 0.02, 0.88, 0.41, 0.195, 0.65),
        ring(hind + 0.12, 0.91, 0.39, 0.215, 0.65),
        ring(hind + 0.28, 0.915, 0.375, 0.225, 0.645),
        ring(lerp(hind, fore, 0.5), 0.915, 0.37, 0.232, 0.64),
        ring(fore - 0.24, 0.93, 0.375, 0.232, 0.64),
        ring(fore - 0.1, 0.955, floor - 0.02, 0.222, 0.65),
        ring(fore + 0.02, 0.94, floor + 0.01, 0.2, 0.655),
        ring(fore + 0.11, 0.89, floor + 0.07, 0.165, 0.67),
        ring(fore + 0.18, 0.82, floor + 0.15, 0.11, 0.68),
      ],
      bone: [hips, hips, hips, hips, hips, root, ribs, ribs, chest, chest, chest],
    },
    // the hump over the shoulders, muscle and long hair
    {
      muscle: [
        [0.03, 0.88, fore - 0.24, 0.05],
        [0.035, 0.9 + build.hump, fore - 0.08, 0.075],
        [0.03, 0.88 + 0.5 * build.hump, fore + 0.07, 0.07],
      ],
      k: 0.11,
      bone: [chest, scapula, chest],
    },
    {
      muscle: [
        [0.07, 0.83, hind - 0.02, 0.07],
        [0.08, 0.845, hind + 0.25, 0.06],
        [0.08, 0.85, fore - 0.3, 0.06],
      ],
      k: 0.08,
      bone: [hips, root, chest],
    },
  ];
}

function neck(landmarks, build) {
  const t = build.neck[1],
    { chest, neck: neck1, neck2, neck3, head } = BONE,
    [y0, z0] = landmarks.neck,
    [y1, z1] = landmarks.poll,
    l = Math.hypot(y1 - y0, z1 - z0),
    at = (u, bow = 0) => [lerp(y0, y1, u) + (bow * (z1 - z0)) / l, lerp(z0, z1, u) - (bow * (y1 - y0)) / l],
    section = (u, bow, up, down, w) => [...at(u, bow), up * t, down * t, w * t];
  return [
    {
      loft: [
        section(-0.7, -0.04, 0.14, 0.26, 0.15),
        section(-0.3, -0.03, 0.17, 0.27, 0.185),
        section(0.1, -0.02, 0.17, 0.235, 0.18),
        section(0.5, -0.01, 0.15, 0.195, 0.165),
        section(0.9, 0, 0.125, 0.155, 0.15),
        section(1.15, 0, 0.09, 0.12, 0.12),
        section(1.3, 0, 0.05, 0.07, 0.07),
      ],
      k: 0.13,
      bone: [chest, chest, neck1, neck2, neck3, neck3, head],
    },
    {
      muscle: [
        [0, ...at(0.6, -0.13 * t), 0.08 * t],
        [0.02, lerp(y0, landmarks.floor, 0.4), landmarks.fore + 0.13, 0.11 * t],
        [0.03, lerp(y0, landmarks.floor, 0.85), landmarks.fore + 0.08, 0.09],
      ],
      k: 0.12,
      bone: [neck2, chest, chest],
    },
  ];
}

const TOES = [
  [-0.8, 0.86, 0.86],
  [-0.41, 0.97, 0.9],
  [0, 1, 0.9],
  [0.41, 0.97, 0.9],
  [0.8, 0.86, 0.86],
];
/**
 * What a bear's paws are to `roundPaw`: broad, and flat on the ground.
 *
 * @param {object} build Its build.
 * @param {boolean} hind A hind paw.
 * @returns {object} `half`, `long`, `high` and the toes, in withers heights.
 */
const ursinePaw = (build, hind) => ({
  half: (hind ? 0.068 : 0.077) * build.paw,
  long: (hind ? 0.115 : 0.13) * build.paw,
  high: hind ? 0.074 : 0.095,
  toes: TOES,
});

function foreLeg(landmarks, build) {
  const x = landmarks.sx,
    i = LEGS[1],
    thickness = build.bone,
    { scapula, chest } = BONE,
    [ey, ez] = landmarks.elbow,
    [sy, sz] = landmarks.shoulder,
    [wy, wz] = landmarks.wrist,
    [by, bz] = landmarks.blade,
    down = (k, dz = 0) => [lerp(ey, wy, k), lerp(ez, wz, k) + dz];
  return [
    {
      muscle: [
        [x - 0.08, by - 0.03, bz, 0.075],
        [x - 0.02, lerp(by, sy, 0.5), lerp(bz, sz, 0.35), 0.115 * thickness],
        [x + 0.0, lerp(by, sy, 0.95), lerp(bz, sz, 0.75), 0.105 * thickness],
      ],
      flat: 0.62,
      k: 0.09,
      bone: scapula,
    },
    // the upper arm and the triceps behind it, one heavy mass under the coat
    {
      muscle: [
        [x - 0.005, lerp(by, ey, 0.45), bz - 0.06, 0.095 * thickness],
        [x + 0.008, lerp(by, ey, 0.75), ez - 0.02, 0.1 * thickness],
        [x + 0.004, ey + 0.01, ez - 0.022, 0.078 * thickness],
      ],
      flat: 0.78,
      k: 0.07,
      bone: [scapula, i, i + 1],
    },
    {
      muscle: [
        [x + 0.002, sy - 0.01, sz - 0.04, 0.085 * thickness],
        [x + 0.005, lerp(sy, ey, 0.6), lerp(sz, ez, 0.55), 0.085 * thickness],
        [x + 0.002, ey, ez + 0.02, 0.074 * thickness],
      ],
      k: 0.07,
      bone: [scapula, i, i + 1],
    },
    {
      muscle: [
        [0.05, sy + 0.02, sz - 0.03, 0.08],
        [0.07, lerp(sy, landmarks.floor, 0.8), lerp(sz, ez, 0.5), 0.07],
      ],
      k: 0.08,
      bone: chest,
    },
    // the forearm: nearly as thick at the wrist as below the elbow, for the hair hangs behind it
    {
      muscle: [
        [x + 0.002, ey, ez + 0.004, 0.074 * thickness],
        [x + 0.004, ...down(0.3, 0.006), 0.07 * thickness],
        [x + 0.001, ...down(0.65, 0.002), 0.06 * thickness],
        [x - 0.002, wy + 0.01, wz, 0.057 * thickness],
        [x - 0.002, landmarks.knuckle[0] + 0.02, landmarks.knuckle[1] - 0.02, 0.055 * thickness],
      ],
      flat: 0.95,
      k: 0.05,
      bone: [i + 1, i + 1, i + 1, i + 2, i + 3],
    },
    { ball: [x, 0.035, wz + 0.005], r: [0.055 * build.paw, 0.045, 0.06], k: 0.04, bone: i + 3 },
    ...roundPaw(x, landmarks.knuckle[1] - 0.012, i + 3, ursinePaw(build, false)),
  ];
}

function hindLeg(landmarks, build) {
  const x = landmarks.hx,
    i = LEGS[3],
    thickness = build.bone,
    { hips, root } = BONE,
    [hy, hz] = landmarks.hip,
    [sy, sz] = landmarks.stifle,
    [ky, kz] = landmarks.hock,
    [ty, tz] = landmarks.heel;
  return [
    { ball: [0.11, hy + 0.03, hz - 0.01], r: [0.11, 0.13, 0.17], tilt: -0.15, k: 0.09, bone: hips },
    {
      muscle: [
        [x - 0.03, hy, hz - 0.03, 0.12 * thickness],
        [x + 0.004, lerp(hy, sy, 0.5), lerp(hz, sz, 0.35), 0.135 * thickness],
        [x + 0.008, sy + 0.01, sz - 0.05, 0.1 * thickness],
        [x + 0.002, lerp(sy, ky, 0.4), lerp(sz, kz, 0.5), 0.074 * thickness],
      ],
      flat: 0.7,
      k: 0.08,
      bone: [hips, i, i, i + 1],
    },
    {
      muscle: [
        [0.085, hy - 0.02, landmarks.dock[1] + 0.08, 0.09],
        [x - 0.015, lerp(hy, sy, 0.6), hz - 0.06, 0.095 * thickness],
        [x - 0.004, lerp(sy, ky, 0.3), lerp(sz, kz, 0.6), 0.07 * thickness],
      ],
      flat: 0.8,
      k: 0.07,
      bone: [hips, i, i + 1],
    },
    {
      muscle: [
        [x, sy + 0.06, sz - 0.01, 0.075],
        [0.1, sy + 0.13, sz + 0.07, 0.09],
      ],
      flat: 0.6,
      k: 0.1,
      bone: [i, root],
    },
    // the shank down to the ankle, and the foot set down whole with its heel behind
    {
      muscle: [
        [x + 0.003, sy - 0.03, sz - 0.05, 0.078 * thickness],
        [x + 0.002, lerp(sy, ky, 0.55), lerp(sz, kz, 0.6), 0.062 * thickness],
        [x, ky + 0.02, kz + 0.012, 0.055 * thickness],
        [x, ky - 0.03, kz + 0.02, 0.052 * thickness],
      ],
      flat: 0.95,
      k: 0.05,
      bone: [i + 1, i + 1, i + 2, i + 2],
    },
    { ball: [x, 0.036, kz - 0.008], r: [0.04 * build.paw, 0.037, 0.044], k: 0.045, bone: i + 2 },
    // the instep slopes down from the ankle to the toes, and the sole is a little hollow under it
    {
      muscle: [
        [x, 0.098, kz + 0.03, 0.05 * thickness],
        [x + 0.003, 0.07, lerp(kz, tz, 0.55), 0.045 * build.paw],
        [x + 0.004, ty + 0.008, tz, 0.036 * build.paw],
      ],
      flat: 1.2,
      k: 0.045,
      bone: [i + 2, i + 2, i + 3],
    },
    ...roundPaw(x, tz - 0.035, i + 3, ursinePaw(build, true)),
  ];
}

/**
 * A bear of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 *
 * @param {object} build The animal's build.
 */
function ursinePlan(build) {
  const landmarks = ursineLandmarks(build),
    HEAD = ursineHead(),
    field = createCreatureField(
      [
        ...trunk(landmarks, build),
        ...neck(landmarks, build),
        ...foreLeg(landmarks, build),
        ...hindLeg(landmarks, build),
        tailPart(ursineTail(landmarks), 0.05),
        ...beastSkull(landmarks, HEAD),
      ],
      { axes: 3 },
    );
  return beastPlan(field, landmarks, HEAD, {
    grain: 0.0155,
    fine: 0.0068,
    paws: 0.11,
    supple: (x, y, z) =>
      y < landmarks.elbow[0] - 0.05
        ? lerp(0.02, 0.05, sstep(0.12, landmarks.elbow[0], y))
        : 0.06 +
          0.04 * sstep(landmarks.fore - 0.05, landmarks.fore + 0.12, z) +
          0.08 * sstep(0.24, 0.08, Math.hypot(y - landmarks.stifle[0] - 0.06, z - landmarks.stifle[1] - 0.02)),
  });
}

export { ursineLandmarks, ursinePaw, ursinePlan, ursineTail };
