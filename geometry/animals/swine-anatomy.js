/**
 * A wild boar's build as the parts of a field (creature-field.js), in withers heights, hooves at y = 0 and snout to +z: a male of 0.9 m at the withers and
 * 1.5 m from its snout to its rump, a third of that its head, the withers a tenth higher than the croup, the belly at two fifths of its height, the
 * legs short and thin, the snout a disc 8 cm across, the lower tusks showing 8 cm. Where the flesh lies between those is an estimate by eye from photographs.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { beastPlan, tailCurve, tailPart } from './beast-plan.js';
import { beastSkull } from './beast-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { swineHead } from './swine-head.js';

/**
 * Where a boar's joints and landmarks are, [height, place along the body] each, in withers heights.
 *
 * @param {object} build The animal's build.
 * @returns {object} The landmarks by name.
 */
function swineLandmarks(build) {
  const elbow = build.leg,
    fore = 0.36 * build.long,
    hind = -0.46 * build.long;
  return {
    fore,
    hind,
    paw: build.paw,
    floor: elbow - 0.07,
    sx: 0.115 * build.girth,
    hx: 0.115 * build.girth,
    blade: [0.88, fore - 0.05],
    shoulder: [elbow + 0.15, fore + 0.1],
    elbow: [elbow, fore - 0.06],
    wrist: [0.26, fore - 0.005],
    knuckle: [0.105, fore + 0.0],
    pad: [0, fore + 0.055],
    hip: [0.67, hind + 0.07],
    stifle: [0.5, hind + 0.18],
    hock: [0.29, hind - 0.035],
    heel: [0.105, hind + 0.0],
    hindPad: [0, hind + 0.055],
    neck: [0.74, fore + 0.09],
    poll: [0.77, fore + 0.3],
    dock: [0.75, hind - 0.13],
    root: [0.72, (fore + hind) / 2],
    loin: [0.76, hind + 0.24],
    back: [0.8, fore - 0.26],
    ribs: [0.68, fore - 0.2],
  };
}

/**
 * Its tail hangs straight to the hock, a tassel at its end.
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} build The animal's build.
 */
const swineTail = (landmarks, build) =>
  tailCurve(landmarks.dock, {
    long: 0.34 * build.tail[0],
    slopes: [-0.9, -1.35, -1.5, -1.5],
    round: [0.032, 0.022, 0.016, 0.015, 0.024, 0.01],
  });

function body(landmarks, build) {
  const { fore, hind, floor } = landmarks,
    { hips, chest, root, ribs, scapula, neck, neck2, neck3, head } = BONE,
    c = 0.018 * build.fur,
    w = build.girth,
    ring = (z, top, foot, half, mid, above = 2, below = 2.1) => [mid, z, top - mid + c, mid - foot + c, half * w + c, above, below];
  return [
    {
      loft: [
        ring(hind - 0.17, 0.74, 0.55, 0.05, 0.65),
        ring(hind - 0.13, 0.82, 0.48, 0.115, 0.66),
        ring(hind - 0.03, 0.885, 0.43, 0.165, 0.66),
        ring(hind + 0.12, 0.905, 0.42, 0.185, 0.66),
        ring(hind + 0.28, 0.915, 0.41, 0.195, 0.66),
        ring(lerp(hind, fore, 0.55), 0.94, 0.395, 0.2, 0.66),
        ring(fore - 0.24, 0.97, 0.385, 0.2, 0.67),
        ring(fore - 0.1, 0.99, floor - 0.01, 0.19, 0.68),
        ring(fore + 0.04, 0.985, floor + 0.01, 0.18, 0.68),
        ring(fore + 0.16, 0.965, floor + 0.05, 0.17, 0.69),
        ring(fore + 0.27, 0.935, floor + 0.1, 0.16, 0.7),
        ring(fore + 0.36, 0.89, floor + 0.15, 0.145, 0.7),
        ring(fore + 0.42, 0.83, floor + 0.21, 0.1, 0.7),
      ],
      bone: [hips, hips, hips, hips, hips, root, ribs, ribs, chest, neck, neck2, neck3, head],
    },
    // the ridge the mane stands on, from the crown to the loin
    {
      muscle: [
        [0.015, 0.86, hind + 0.3, 0.05],
        [0.02, 0.935, fore - 0.2, 0.055],
        [0.02, 0.955 + build.hump, fore, 0.06],
        [0.02, 0.92 + 0.5 * build.hump, fore + 0.2, 0.055],
        [0.02, 0.87, fore + 0.32, 0.05],
      ],
      k: 0.07,
      bone: [root, chest, scapula, neck2, neck3],
    },
  ];
}

// A cloven foot on the tips of its two toes, the dewclaws hanging behind the joint above them.
function hoof(x, [ky, kz], toe, bone, thickness) {
  return [
    {
      muscle: [
        [x, ky, kz, 0.037 * thickness],
        [x, 0.07, lerp(kz, toe, 0.45), 0.034 * thickness],
      ],
      k: 0.02,
      bone,
    },
    ...[-1, 1].map(side => ({
      muscle: [
        [x + side * 0.016, 0.06, lerp(kz, toe, 0.4), 0.024 * thickness],
        [x + side * 0.021, 0.024, lerp(kz, toe, 0.75), 0.024 * thickness],
        [x + side * 0.015, 0.012, toe, 0.011 * thickness],
      ],
      k: 0.008,
      paired: true,
      bone,
    })),
    ...[-1, 1].map(side => ({
      muscle: [
        [x + side * 0.024, ky - 0.012, kz - 0.028, 0.013],
        [x + side * 0.026, ky - 0.045, kz - 0.034, 0.008],
      ],
      k: 0.01,
      paired: true,
      bone,
    })),
  ];
}

function legs(landmarks, build) {
  const { scapula, chest, hips, root } = BONE,
    thickness = build.bone,
    x = landmarks.sx,
    i = LEGS[1],
    hx = landmarks.hx,
    j = LEGS[3],
    [ey, ez] = landmarks.elbow,
    [sy, sz] = landmarks.shoulder,
    [wy, wz] = landmarks.wrist,
    [ty, tz] = landmarks.stifle,
    [hy, hz] = landmarks.hock;
  return [
    {
      muscle: [
        [x - 0.045, landmarks.blade[0] - 0.05, landmarks.blade[1], 0.075],
        [x, lerp(landmarks.blade[0], sy, 0.55), lerp(landmarks.blade[1], sz, 0.4), 0.1],
        [x + 0.012, sy, sz - 0.03, 0.088],
      ],
      flat: 0.66,
      k: 0.08,
      bone: scapula,
    },
    {
      muscle: [
        [x, sy, ez - 0.03, 0.085 * thickness],
        [x + 0.004, ey + 0.01, ez, 0.07 * thickness],
        [x + 0.002, lerp(ey, wy, 0.4), lerp(ez, wz, 0.4), 0.05 * thickness],
        [x, wy, wz, 0.037 * thickness],
        [x, lerp(wy, landmarks.knuckle[0], 0.5), lerp(wz, landmarks.knuckle[1], 0.5), 0.031 * thickness],
        [x, landmarks.knuckle[0] + 0.015, landmarks.knuckle[1], 0.033 * thickness],
      ],
      flat: 0.88,
      k: 0.05,
      bone: [i, i + 1, i + 1, i + 2, i + 2, i + 3],
    },
    { ball: [0.04, ey + 0.03, landmarks.fore + 0.06], r: [0.08, 0.1, 0.1], k: 0.07, bone: chest },
    ...hoof(x, landmarks.knuckle, landmarks.pad[1], i + 3, thickness),
    // the ham, flat-sided and deep, running down thin into a sharp hock
    {
      muscle: [
        [hx - 0.04, landmarks.hip[0] + 0.04, landmarks.hip[1] - 0.02, 0.12],
        [hx - 0.006, lerp(landmarks.hip[0], ty, 0.6), landmarks.hip[1] + 0.02, 0.125 * thickness],
        [hx, ty - 0.01, tz - 0.07, 0.09 * thickness],
        [hx, lerp(ty, hy, 0.55), lerp(tz, hz, 0.6), 0.056 * thickness],
        [hx, hy + 0.01, hz, 0.038 * thickness],
      ],
      flat: 0.66,
      k: 0.07,
      bone: [hips, j, j, j + 1, j + 1],
    },
    {
      muscle: [
        [hx, ty + 0.03, tz - 0.01, 0.065],
        [0.08, ty + 0.1, tz + 0.08, 0.085],
      ],
      flat: 0.6,
      k: 0.09,
      bone: [j, root],
    },
    {
      muscle: [
        [hx, hy + 0.02, hz - 0.012, 0.034 * thickness],
        [hx, lerp(hy, landmarks.heel[0], 0.5), lerp(hz, landmarks.heel[1], 0.5), 0.032 * thickness],
        [hx, landmarks.heel[0] + 0.015, landmarks.heel[1], 0.034 * thickness],
      ],
      k: 0.03,
      bone: [j + 2, j + 2, j + 3],
    },
    ...hoof(hx, landmarks.heel, landmarks.hindPad[1], j + 3, thickness),
  ];
}

/**
 * A swine of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 *
 * @param {object} build The animal's build.
 */
function swinePlan(build) {
  const landmarks = swineLandmarks(build),
    HEAD = swineHead(),
    field = createCreatureField(
      [...body(landmarks, build), ...legs(landmarks, build), tailPart(swineTail(landmarks, build), 0.03), ...beastSkull(landmarks, HEAD)],
      { axes: 3 },
    );
  return beastPlan(field, landmarks, HEAD, {
    grain: 0.026,
    fine: 0.0098,
    nose: 0.7,
    paws: 0.13,
    supple: (x, y, z) => (y < 0.3 ? 0.02 : 0.06 + 0.06 * sstep(landmarks.fore - 0.1, landmarks.fore + 0.2, z)),
  });
}

export { swineLandmarks, swinePlan, swineTail };
