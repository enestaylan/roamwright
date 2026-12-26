/**
 * A saurian's build as the parts of a field (creature-field.js): the trunk from the tip of the tail to the skull in one, and over it the muscles a
 * reptile on two legs is moved by (saurian-flesh.js), then its feet, its hands and its skull.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { SAURIAN as S, SAURIAN_BONES, mirrorSaurian, saurianLandmarks } from './saurian-landmarks.js';
import { saurianSkull, saurianFace } from './saurian-head.js';
import { saurianFlesh } from './saurian-flesh.js';
import { JOINTS, fingerLines, hand } from './saurian-arm.js';

/**
 * The three toes of a foot that bear, the inner first: [which way it is set, from -1 inward to 1 outward, as a share of the build's `spread`; how long it
 * is, as a share of its `toe`; how thick, as a share of its `thick`]. The middle one is the longest, the inner the shortest.
 */
const TOES = [
  [-0.92, 0.8, 0.92],
  [-0.06, 1, 1.06],
  [0.86, 0.84, 0.92],
];

const HOLLOW = { spine: 0.2, chest: 0.15, neck: 0.16, neck2: 0.12, tail1: 0.12, tail2: 0.1 }; // how far each part of a starved trunk has sunk in

function trunk(build) {
  const rows = build.trunk,
    gaunt = build.gaunt ?? 0,
    sunk = r => 1 - gaunt * (HOLLOW[r[7]] ?? 0);
  return {
    loft: rows.map(r => [r[0], r[1], r[2] * (1 - 0.3 * (1 - sunk(r))), r[3] * sunk(r), r[4] * sunk(r), r[5], r[6]]),
    k: 0.05,
    steps: 5,
    bone: rows.map(r => S[r[7]]),
  };
}

/**
 * Where one toe of the right foot lies as it is sculpted, flat on the ground. The left foot's are these with x turned about.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`); the toe goes out from `footR`.
 * @param {import('./saurian-landmarks.js').SaurianBuild} build Its `foot` gives the toe's length, thickness and spread,
 *   and its `limbs.ankle` how far from the middle the root is.
 * @param {number[]} toe One row of `TOES`.
 * @returns {number[][]} The root, the first joint, the second and the tip, each [x, y, z, radius] in hip heights, at the middle of the flesh.
 */
function toeLine(landmarks, build, [across, long, size]) {
  const { toe, thick, spread } = build.foot,
    [x, , z] = landmarks.footR,
    turn = across * spread,
    radius = thick * size;
  return JOINTS.map((u, i) => {
    const d = 0.35 * build.limbs.ankle * (1 - u) + u * long * toe;
    return [
      x + Math.sin(turn) * d + across * 0.34 * build.limbs.ankle,
      i ? radius * lerp(1.16, 0.86, u) : 1.25 * radius,
      z + Math.cos(turn) * d,
      radius,
    ];
  });
}
function foot(landmarks, build) {
  const { thick, toe } = build.foot,
    ankle = build.limbs.ankle,
    [x, y, z] = landmarks.footR;
  return [
    { ball: [x, 0.62 * y, z - 0.1 * ankle], r: [1.24 * ankle, 0.7 * y, 1.36 * ankle], k: 0.03, bone: S.footR },
    ...TOES.map(row => {
      const [root, one, two, tip] = toeLine(landmarks, build, row),
        radius = root[3],
        mid = (a_, b, up) => [...a_.slice(0, 3).map((v, i) => (v + b[i]) / 2 + (i === 1 ? up : 0))];
      return {
        muscle: [
          [...root.slice(0, 3), 1.12 * radius],
          [...mid(root, one, 0.12 * radius), 1.06 * radius],
          [...one.slice(0, 3), 0.94 * radius],
          [...mid(one, two, 0.02 * radius), 1.0 * radius],
          [...two.slice(0, 3), 0.84 * radius],
          [...mid(two, tip, 0), 0.86 * radius],
          [...tip.slice(0, 3), 0.62 * radius],
        ],
        paired: true,
        k: 0.45 * thick,
        bone: [S.footR, S.footR, S.toesR, S.toesR, S.toesR, S.toesR, S.toesR],
      };
    }),
    ...(build.foot.spur
      ? [
          {
            muscle: [
              [x - 0.5 * ankle, 1.05 * y, z - 0.6 * ankle, 0.62 * thick],
              [x - 1.1 * ankle, 0.62 * y, z - 1.0 * ankle - 0.1 * toe, 0.56 * thick],
              [x - 1.2 * ankle, 0.36 * y, z - 1.1 * ankle - build.foot.spur * toe, 0.42 * thick],
            ],
            k: 0.5 * thick,
            bone: S.footR,
          },
        ]
      : []),
  ];
}

// The cheek and the temple of a starved head, fallen in.
function hollows(landmarks, build) {
  const gaunt = build.gaunt ?? 0;
  if (gaunt < 0.15 || build.cage) return [];
  const head = build.head,
    cos = Math.cos(head.slope),
    sin = Math.sin(head.slope),
    face = (x, up, along) => [
      x * head.long,
      landmarks.head[1] + (up * cos - along * sin) * head.long,
      landmarks.head[2] + (up * sin + along * cos) * head.long,
    ],
    cheek = head.lip.at(-2);
  return [
    {
      swell: face(cheek[0] * 1.02, cheek[1] + 0.09, cheek[2] - 0.02),
      r: [0.07, 0.05, 0.1].map(v => v * head.long),
      by: -0.03 * gaunt * head.long,
      tilt: head.slope,
    },
    {
      swell: face(cheek[0] * 0.95, head.eye.at[1] + 0.02, 0.16),
      r: [0.08, 0.06, 0.1].map(v => v * head.long),
      by: -0.03 * gaunt * head.long,
      tilt: head.slope,
    },
  ];
}

/**
 * What `creatureSkin` needs to draw a build as one skin: the field of all its parts, where the net is to be fine (the face, the digits), how far its
 * points may be smoothed or dropped at a place, and the bones it is bound to. Everything is in hip heights.
 *
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers.
 * @returns {object} The plan: `field`, `outline` (makes the field of the two lightest skins), `landmarks` (`saurianLandmarks`), `bones` (how many), `mirror`, `spacing`, `supple`, `fine`, `care` and `closes`.
 */
function saurianPlan(build) {
  const landmarks = saurianLandmarks(build),
    head = build.head,
    k = head.long,
    fieldOf = outline =>
      createCreatureField(
        [
          trunk(build),
          ...saurianFlesh(landmarks, build, outline),
          ...hollows(landmarks, build),
          ...foot(landmarks, build),
          ...hand(landmarks, build),
          ...saurianSkull(landmarks, head),
        ],
        { axes: 3 },
      ),
    faceAt = saurianFace(landmarks, head),
    digits = build.hand ? fingerLines(landmarks, build).flat() : [landmarks.handR],
    handLow = Math.min(...digits.map(d => d[1])) - 0.04,
    handHigh = landmarks.handR[1] + 0.03,
    [handBack, handFore] = [Math.min(...digits.map(d => d[2])) - 0.05, Math.max(...digits.map(d => d[2])) + 0.05],
    [handIn, handOut] = [Math.min(...digits.map(d => d[0])) - 0.04, Math.max(...digits.map(d => d[0])) + 0.04],
    footOut = landmarks.footR[0] + 0.6 * build.foot.toe,
    feet = landmarks.footR[1] + 0.03,
    // in hip heights: how wide the net is over the body, over the digits, and over the face
    grain = 0.025,
    fine = Math.min(0.016, 0.62 * build.foot.thick, build.hand ? 0.66 * build.hand.thick : 1),
    face = 0.034 * k,
    inFace = (y, z) => z > faceAt.from && y > faceAt.low,
    inHand = (y, z) => y > handLow && y < handHigh && z > handBack && z < handFore,
    near = (at, x, y, z) => Math.hypot(x - at[0], y - at[1], z - at[2]);
  return {
    field: fieldOf(false),
    outline: () => fieldOf(true),
    landmarks,
    closes: 300,
    bones: SAURIAN_BONES.length,
    mirror: mirrorSaurian,
    spacing: {
      x: x =>
        x < 0.3 * k
          ? Math.max(face, 0.8 * fine)
          : Math.min(
              lerp(fine, 0.86 * grain, sstep(footOut, footOut + 0.08, x)),
              build.hand ? lerp(0.86 * grain, fine, sstep(handIn - 0.05, handIn, x) * sstep(handOut + 0.05, handOut, x)) : grain,
            ),
      y: y =>
        Math.min(
          lerp(fine, grain, sstep(feet, 1.5 * feet, y)),
          lerp(grain, fine, sstep(handLow - 0.05, handLow, y) * sstep(handHigh + 0.05, handHigh, y)),
          lerp(grain, face, sstep(faceAt.low - 0.05, faceAt.low, y) * sstep(faceAt.high + 0.05, faceAt.high, y)),
        ),
      z: z =>
        Math.min(
          lerp(grain, face, sstep(faceAt.from - 0.06, faceAt.from, z)),
          lerp(grain, 1.1 * fine, sstep(handBack - 0.05, handBack, z) * sstep(handFore + 0.05, handFore, z)),
          lerp(
            grain,
            1.1 * fine,
            sstep(landmarks.footR[2] - 0.16, landmarks.footR[2] - 0.1, z) *
              sstep(landmarks.footR[2] + build.foot.toe + 0.06, landmarks.footR[2] + build.foot.toe, z),
          ),
        ),
    },
    supple: (x, y, z) =>
      inFace(y, z) ? 0.02 * k : y < feet || (inHand(y, z) && build.hand) ? 0.5 * fine : lerp(0.03, 0.06, sstep(0.3, 0.8, y)),
    fine: (x, y, z) => (inFace(y, z) ? 0.0036 * k : y < feet || inHand(y, z) ? 0.22 * fine : 0.3 * grain),
    care: (x, y, z) =>
      inFace(y, z)
        ? Math.max(
            12,
            140 * sstep(2.6 * head.eye.r * k, 1.3 * head.eye.r * k, faceAt.eyeAway(x, y, z)),
            60 * sstep(0.1 * k, 0.05 * k, near(faceAt.nostril, x, y, z)),
            34 * sstep(0.06 * k, 0.02 * k, faceAt.lipAway(x, y, z)),
          )
        : y < feet || inHand(y, z)
          ? 7
          : clamp(2.6 - y, 1, 2.4),
  };
}

export { TOES, saurianPlan, toeLine };
