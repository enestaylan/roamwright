/**
 * A cat's build, from a house cat's to a tiger's, as the parts of a field (creature-field.js), in withers heights, paws at y = 0 and nose to +z.
 * The two ends of the scale are measured: a house cat of 24 cm at the withers is 46 cm from its nose to its rump with a head of 9.5 cm, its skull
 * 7.5 cm broad over the cheeks, its eyes 22 mm across and 40 mm apart, its tail 28 cm; a tiger of 95 cm is 190 cm long with a head of 36 cm, eyes of
 * 35 mm set 12 cm apart, a forepaw 15 cm broad and a tail of 95 cm. Where the flesh lies between those is an estimate by eye from photographs.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { beastPlan, roundPaw, tailCurve, tailPart } from './beast-plan.js';
import { beastSkull } from './beast-skull.js';
import { foreLeg, hindLeg } from './canine-limbs.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { between, felineHead } from './feline-head.js';

/**
 * Where a cat's joints and landmarks are, [height, place along the body] each, in withers heights.
 *
 * @param {object} build The animal's build.
 * @returns {object} The landmarks by name.
 */
function felineLandmarks(build) {
  const great = build.great,
    long = build.long,
    elbow = build.leg,
    fore = 0.45 * long,
    hind = -0.5 * long,
    neck = [0.86, fore + 0.02],
    slope = lerp(0.62, 0.46, great) + 0.8 * (build.neck[2] - 0.35),
    reach = lerp(0.27, 0.31, great) * build.neck[0];
  return {
    fore,
    hind,
    paw: build.paw,
    floor: elbow - lerp(0.0, 0.02, great),
    sx: lerp(0.105, 0.125, great) * build.girth,
    hx: lerp(0.105, 0.12, great) * build.girth,
    blade: [0.95, fore - 0.04],
    shoulder: [elbow + 0.17, fore + 0.09],
    elbow: [elbow, fore - 0.06],
    wrist: [lerp(0.21, 0.2, great), fore - 0.012],
    knuckle: [lerp(0.062, 0.07, great), fore + 0.012],
    pad: [0, fore + 0.07],
    hip: [0.79, hind + 0.1],
    stifle: [elbow + 0.01, hind + 0.25],
    hock: [build.hock, hind - 0.055],
    heel: [lerp(0.06, 0.065, great), hind + 0.012],
    hindPad: [0, hind + 0.07],
    neck,
    poll: [neck[0] + reach * Math.sin(slope), neck[1] + reach * Math.cos(slope)],
    dock: [lerp(0.865, 0.84, great), hind - 0.1],
  };
}

/**
 * The tail of a cat at rest: it falls from the croup, runs down behind the hocks and lifts at its tip.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 */
const felineTail = (A, p) =>
  tailCurve(A.dock, {
    long: p.tail[0],
    slopes: between([-0.5, -0.85, -0.75, -0.3, 0.25], [-0.75, -1.15, -1.05, -0.5, 0.35], p.great),
    round: between([0.062, 0.058, 0.056, 0.054, 0.05, 0.02], [0.06, 0.05, 0.047, 0.045, 0.043, 0.02], p.great).map(r => r * p.tail[2]),
  });

function trunk(A, p) {
  const { fore, hind } = A,
    { hips, chest, root, ribs } = BONE,
    w = p.girth,
    great = p.great,
    c = 0.012 * p.fur,
    low = (cat, tiger) => lerp(cat, tiger, great) + 0.03 * (p.tuck - 0.5) * 2,
    ring = (z, top, foot, half, mid, above = 2.05, below = 2.05) => [mid, z, top - mid + c, mid - foot + c, half * w + c, above, below];
  return [
    {
      loft: [
        ring(hind - 0.115, 0.84, 0.72, 0.035, 0.785),
        ring(hind - 0.08, 0.895, 0.655, 0.085, 0.785),
        ring(hind + 0.01, 0.955, 0.6, 0.13, 0.785),
        ring(hind + 0.13, 0.985, low(0.565, 0.57), 0.145, 0.77),
        ring(hind + 0.29, 0.985, low(0.535, 0.55), 0.152, 0.75),
        ring(hind + 0.47, 0.965, low(0.515, 0.53), 0.168, 0.73),
        ring(lerp(hind, fore, 0.58), 0.935, low(0.5, 0.5), 0.182, 0.715),
        ring(fore - 0.25, 0.935, A.floor - 0.03, lerp(0.182, 0.2, great), 0.71),
        ring(fore - 0.12, 0.965, A.floor - 0.035, lerp(0.168, 0.19, great), 0.71),
        ring(fore - 0.02, 0.965, A.floor - 0.01, lerp(0.148, 0.17, great), 0.72),
        ring(fore + 0.06, 0.945, A.floor + 0.04, lerp(0.124, 0.145, great), 0.73),
        ring(fore + 0.12, 0.905, A.floor + 0.11, 0.095, 0.75),
        ring(fore + 0.155, 0.84, A.floor + 0.2, 0.05, 0.76),
      ],
      bone: [hips, hips, hips, hips, hips, root, ribs, ribs, chest, chest, chest, chest, chest],
    },
    // the blades stand a little over the spine between them
    {
      muscle: [
        [0.05, 0.93, fore - 0.14, 0.04],
        [0.052, 0.965, fore - 0.05, 0.036],
        [0.045, 0.925, fore + 0.05, 0.05],
      ],
      k: 0.05,
      bone: [chest, BONE.scapula, chest],
    },
    {
      muscle: [
        [0.05, 0.915, hind + 0.06, 0.045],
        [0.055, 0.925, hind + 0.3, 0.042],
        [0.05, 0.9, fore - 0.25, 0.045],
      ],
      k: 0.06,
      bone: [hips, root, chest],
    },
    // the loose skin of the belly before the thighs
    {
      muscle: [
        [0.03, low(0.545, 0.58), hind + 0.2, 0.05],
        [0.03, low(0.525, 0.55), hind + 0.36, 0.05],
      ],
      k: 0.07,
      bone: [hips, root],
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
    station = (u, bow, up, down, w) => [...at(u, bow), up * t, down * t, w * t];
  return [
    {
      loft: [
        station(-0.9, -0.04, 0.08, 0.13, 0.08),
        station(-0.5, -0.02, 0.115, 0.18, 0.115),
        station(-0.1, 0, 0.12, 0.175, 0.106),
        station(0.3, 0, 0.11, 0.15, 0.102),
        station(0.7, 0, 0.1, 0.12, 0.1),
        station(1.05, 0, 0.08, 0.1, 0.095),
        station(1.3, 0, 0.05, 0.07, 0.06),
      ],
      k: 0.1,
      bone: [chest, chest, chest, neck1, neck2, neck3, head],
    },
    // the breast in front
    {
      muscle: [
        [0, ...at(0.55, -0.1 * t), 0.055 * t],
        [0.01, lerp(y0, landmarks.floor, 0.35), landmarks.fore + 0.11, 0.075 * t],
        [0.02, lerp(y0, landmarks.floor, 0.75), landmarks.fore + 0.07, 0.07],
      ],
      k: 0.09,
      bone: [neck2, chest, chest],
    },
    // a tiger's ruff: hair standing out behind the cheeks and under the throat
    ...(build.ruff > 0.3
      ? [
          {
            muscle: [
              [0.085, ...at(1.02, 0.02), 0.05 * build.ruff],
              [0.1, ...at(1.0, -0.05), 0.055 * build.ruff],
              [0.05, ...at(0.98, -0.12), 0.05 * build.ruff],
            ],
            k: 0.08,
            bone: head,
          },
        ]
      : []),
  ];
}

const TOES = [
  [-0.7, 0.82, 0.94],
  [-0.24, 1, 1],
  [0.26, 1, 1],
  [0.72, 0.8, 0.94],
];

/**
 * What a cat's paws are to `roundPaw`.
 *
 * @param {object} p The animal's build.
 * @param {boolean} hind A hind paw.
 * @returns {object} `half`, `long`, `high` and the toes, in withers heights.
 */
const felinePaw = (p, hind) => ({
  half: lerp(0.062, 0.082, p.great) * p.paw * (hind ? 0.9 : 1),
  long: lerp(0.115, 0.125, p.great) * p.paw * (hind ? 0.98 : 1),
  high: lerp(0.075, 0.082, p.great) * p.paw,
  toes: TOES,
});

/**
 * A cat of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 * @param {object} build The build.
 */
function felinePlan(build) {
  const A = felineLandmarks(build),
    headTable = felineHead(build),
    field = createCreatureField(
      [
        ...trunk(A, build),
        ...neck(A, build),
        ...foreLeg(A, build, () => roundPaw(A.sx, A.knuckle[1], LEGS[1] + 3, felinePaw(build, false))),
        ...hindLeg(A, build, () => roundPaw(A.hx, A.heel[1], LEGS[3] + 3, felinePaw(build, true))),
        tailPart(felineTail(A, build)),
        ...beastSkull(A, headTable),
      ],
      { axes: 3 },
    );
  return beastPlan(field, A, headTable, {
    grain: 0.0135,
    fine: lerp(0.0068, 0.0062, build.great),
    nose: 0.6,
    marked: build.mottle ? 3 : 1,
    paws: 0.1,
    // loose all over, and most over the shoulder, the flank and before the thigh
    supple: (x, y, z) =>
      y < A.elbow[0] - 0.02
        ? lerp(0.012, 0.036, sstep(0.22, A.elbow[0], y))
        : 0.045 +
          0.03 * sstep(A.fore - 0.05, A.fore + 0.12, z) +
          0.035 * sstep(A.fore - 0.2, A.hind + 0.3, z) * sstep(0.85, 0.7, y) +
          0.08 * sstep(0.22, 0.08, Math.hypot(y - A.stifle[0] - 0.05, z - A.stifle[1] - 0.02)),
  });
}

export { felineLandmarks, felinePaw, felinePlan, felineTail };
