/**
 * A canine's build as the parts of a field (creature-field.js): a deep narrow chest, the belly drawn up behind it, the loin and the croup, the neck
 * and its ruff, the brush of the tail, all under the depth of the coat, in withers heights, paws at y = 0 and nose to +z. The limbs are in
 * canine-limbs.js and the head in canine-skull.js.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, QUADRUPED_BONES } from '../../motion/animals/quadruped-rig.js';
import { foreLeg, hindLeg } from './canine-limbs.js';
import { canineHeadFrame, canineLandmarks, dropped, faceOf, tailLine } from './canine-landmarks.js';
import { canineSkull } from './canine-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { mirrorBone } from './quadruped-bones.js';

const GASKIN = 1.3, // a dog's shank is fuller below the stifle than a cat's
  WASTED = 0.12; // and how much of that goes with the flesh of one long dead

function trunk(landmarks, build) {
  const girth = build.girth,
    { fore, hind, floor } = landmarks,
    up = build.croup,
    hump = build.hump,
    { hips, chest, root, ribs } = BONE,
    c = 0.007 * Math.min(1.7, build.fur) - 0.015 * build.withered, // the depth of the coat over the flesh, or what is gone of that
    waist = Math.min(0.715 + 0.4 * up, floor + 0.135 * build.tuck),
    line = lerp(hind, fore, 0.42), // where the loin meets the ribs
    ring = (z, top, low, w, mid, above = 2.1, below = 2.1) => [mid, z, top - mid + c, mid - low + c, w + c, above, below];
  return [
    {
      loft: [
        ring(hind - 0.1, 0.86 + up, 0.75 + up, 0.03, 0.81 + up),
        ring(hind - 0.065, 0.893 + up, 0.69 + up, 0.062 * girth, 0.81 + up),
        ring(hind + 0.03, 0.928 + up, 0.645 + 0.6 * up, 0.09 * girth, 0.8 + up, 2.2),
        ring(hind + 0.14, 0.955 + up, Math.max(waist - 0.01, 0.63), 0.095 * girth ** 0.8, 0.8 + 0.7 * up, 2.2),
        ring(hind + 0.27, 0.955 + 0.6 * up, waist, 0.09 * girth ** 0.75, 0.8 + 0.4 * up),
        ring(line, 0.948 + 0.3 * up, lerp(waist, floor, 0.35), 0.099 * girth ** 0.9, 0.78),
        ring(lerp(line, fore, 0.36), 0.945 + 0.15 * hump, lerp(waist, floor, 0.78), 0.116 * girth, 0.765),
        ring(fore - 0.17, 0.955 + 0.5 * hump, floor + 0.004, 0.124 * girth, 0.755, 2, 2),
        ring(fore - 0.08, 0.972 + 0.9 * hump, floor, 0.119 * girth, 0.75, 1.9, 1.9),
        ring(fore, 0.978 + hump, floor + 0.014, 0.108 * girth, 0.75, 1.8, 1.8),
        ring(fore + 0.07, 0.95 + 0.9 * hump, floor + 0.055, 0.092 * girth, 0.75, 1.9, 1.8),
        ring(fore + 0.125, 0.9 + 0.6 * hump, floor + 0.12, 0.07 * girth, 0.75),
        ring(fore + 0.16, 0.835 + 0.3 * hump, floor + 0.19, 0.038 * girth, 0.76),
      ],
      bone: [hips, hips, hips, hips, hips, root, ribs, ribs, chest, chest, chest, chest, chest],
    },
    // the ridge of the withers between the blades, and the long muscles either side of the spine
    {
      muscle: [
        [0, 0.955 + 0.7 * hump, fore - 0.12, 0.022],
        [0, 0.97 + hump, fore - 0.03, 0.024],
        [0, 0.93 + 0.7 * hump, fore + 0.08, 0.036],
      ],
      k: 0.05,
      bone: chest,
    },
    {
      muscle: [
        [0.036, 0.905 + up, hind + 0.06, 0.036],
        [0.04, 0.905 + 0.5 * up, hind + 0.24, 0.034],
        [0.038, 0.905, fore - 0.2, 0.034],
      ],
      k: 0.045,
      bone: [hips, root, chest],
    },
    // the hollow of the flank behind the last rib
    { swell: [0.1 * girth, waist + 0.075, hind + 0.29], r: [0.06, 0.08, 0.09], by: -0.01 },
  ];
}

// What stands out of the hide of one long dead, once the flesh is gone from under it: the ribs, the knobs of the spine, the points of the hip and the rump and the
// ridge of the blade; and what falls in between them.
function wasted(at, build) {
  const { girth, withered: dead, croup: up } = build,
    { fore, hind, floor } = at,
    { hips, root, chest, ribs, scapula, neck, neck2, neck3 } = BONE,
    many = 10,
    nape = u => [lerp(at.neck[0], at.poll[0], u) + 0.07 * build.neck[1], lerp(at.neck[1], at.poll[1], u) - 0.04 * build.neck[1]];
  return [
    { swell: [0.1 * girth, 0.74 + 0.5 * up, hind + 0.2], r: [0.07, 0.13, 0.15], by: -0.03 * dead },
    { swell: [0, 0.66, hind + 0.26], r: [0.13, 0.08, 0.17], by: -0.045 * dead },
    { swell: [0.09 * girth, 0.8 + up, hind - 0.02], r: [0.04, 0.09, 0.07], by: -0.02 * dead },
    { swell: [0.09 * girth, 0.7, fore + 0.05], r: [0.05, 0.1, 0.06], by: -0.014 * dead },
    ...Array.from({ length: many }, (_, i) => {
      const u = i / (many - 1),
        z = lerp(fore - 0.36, fore - 0.03, u),
        wide = (0.112 + 0.022 * Math.sin(Math.PI * (0.25 + 0.6 * u))) * girth,
        low = lerp(floor + 0.13, floor + 0.035, sstep(0, 0.6, u));
      return {
        muscle: [
          [0.5 * wide, 0.925, z + 0.02, 0.005],
          [0.95 * wide, 0.85, z + 0.004, 0.0095],
          [1.02 * wide, 0.75, z - 0.012, 0.0105],
          [0.6 * wide, low, z - 0.008, 0.006],
        ],
        k: 0.008,
        bone: ribs,
      };
    }),
    // the spine, a knob to each of its bones
    ...Array.from({ length: 15 }, (_, i) => {
      const u = i / 14,
        z = lerp(hind - 0.04, fore + 0.02, u);
      return {
        ball: [0, 0.957 + lerp(up, build.hump, u) + 0.012 * Math.sin(Math.PI * u), z],
        r: [0.0085, 0.017, 0.012],
        k: 0.014,
        bone: u < 0.4 ? hips : u < 0.62 ? root : chest,
      };
    }),
    ...Array.from({ length: 6 }, (_, i) => ({
      ball: [0, ...nape(i / 6)],
      r: [0.009, 0.014, 0.014],
      k: 0.018,
      bone: i < 2 ? neck : i < 4 ? neck2 : neck3,
    })),
    { ball: [0.066 * girth, 0.915 + up, hind + 0.13], r: [0.02, 0.024, 0.026], k: 0.02, bone: hips },
    { ball: [0.052 * girth, 0.84 + up, hind - 0.085], r: [0.018, 0.02, 0.022], k: 0.02, bone: hips },
    {
      muscle: [
        [0.05 * girth, 0.945 + build.hump, fore - 0.05, 0.009],
        [0.098 * girth, 0.83, fore + 0.02, 0.011],
        [0.112 * girth, 0.72, fore + 0.075, 0.013],
      ],
      k: 0.012,
      bone: scapula,
    },
  ];
}

function neckAndRuff(landmarks, build) {
  const t = build.neck[1],
    { chest, neck, neck2, neck3, head } = BONE,
    c = 0.008 * Math.min(1.7, build.fur) - 0.012 * build.withered,
    ruff = build.ruff,
    [y0, z0] = landmarks.neck,
    [y1, z1] = landmarks.poll,
    l = Math.hypot(y1 - y0, z1 - z0),
    at = (u, bow = 0) => [lerp(y0, y1, u) + (bow * (z1 - z0)) / l, lerp(z0, z1, u) - (bow * (y1 - y0)) / l],
    section = (u, bow, up, down, w, a = 2, b = 2) => [...at(u, bow), up * lerp(1, t, 0.8) + c, down * lerp(1, t, 0.8) + c, w * t + c, a, b];
  return [
    {
      loft: [
        section(-0.75, -0.03, 0.05, 0.1, 0.05),
        section(-0.42, -0.012, 0.088, 0.14, 0.076),
        section(-0.1, 0, 0.106, 0.148, 0.081),
        section(0.25, 0.0, 0.1, 0.124, 0.076),
        section(0.6, 0, 0.088, 0.1, 0.071),
        section(0.95, 0, 0.076 * build.head ** 0.5, 0.083, 0.066 * build.head ** 0.5),
        section(1.2, -0.01, 0.045 * build.head ** 0.5, 0.06, 0.05 * build.head ** 0.5),
      ],
      k: 0.07 * Math.max(1, t) ** 1.4,
      bone: [chest, chest, chest, neck, neck2, neck3, head],
    },
    // the crest's muscle, and the long one from behind the ear to the breast
    {
      muscle: [
        [0.02, ...at(0, 0.09 * t), 0.03],
        [0.024, ...at(0.5, 0.062 * t), 0.03],
        [0.024, ...at(0.95, 0.045 * t), 0.026],
      ],
      k: 0.045,
      bone: [neck, neck2, neck3],
    },
    {
      muscle: [
        [0.045, ...at(0.95, 0.0), 0.03],
        [0.055 * t, ...at(0.45, -0.03), 0.034],
        [0.05 * t, ...at(-0.05, -0.085), 0.04],
      ],
      k: 0.045,
      bone: [neck3, neck2, chest],
    },
    // the skin of the throat running down over the front of the breast, so that the one does not end where the other begins
    {
      muscle: [
        [0, ...at(0.5, -0.062 * t), 0.036 * t],
        [0, ...at(0.1, -0.09 * t), 0.05 * t],
        [0, lerp(y0, landmarks.floor, 0.36), landmarks.fore + 0.125, 0.056 * t],
        [0, lerp(y0, landmarks.floor, 0.72), landmarks.fore + 0.09, 0.05],
      ],
      flat: 1.35,
      k: 0.09 * Math.max(1, t),
      bone: [neck2, neck, chest, chest],
    },
    // on a heavy hound it hangs in two soft folds
    ...(build.jowl > 0.4
      ? [
          {
            muscle: [
              [0.018, ...at(0.98, -0.085 * t), 0.014 * build.jowl],
              [0.024, ...at(0.62, -0.112 * t), 0.021 * build.jowl],
              [0.026, ...at(0.22, -0.14 * t), 0.022 * build.jowl],
              [0.02, lerp(y0, landmarks.floor, 0.42), landmarks.fore + 0.165, 0.014 * build.jowl],
            ],
            flat: 0.6,
            k: 0.04,
            bone: [neck3, neck2, neck, chest],
          },
        ]
      : []),
    // a wolf's ruff: the hair standing thick on the cheeks and round the throat, over the shoulders and down the breast
    ...(ruff > 0.35
      ? [
          {
            muscle: [
              [0.03, ...at(1.02, -0.055), 0.04 * ruff],
              [0.05, ...at(0.8, -0.05), 0.052 * ruff],
              [0.035, ...at(0.35, -0.09), 0.056 * ruff],
              [0.02, ...at(-0.15, -0.125), 0.05 * ruff],
            ],
            k: 0.07,
            bone: [head, neck3, neck2, chest],
          },
          {
            muscle: [
              [0.05 * build.head, ...at(1.06, -0.01), 0.036 * ruff],
              [0.062 * build.head, ...at(1.0, -0.04), 0.034 * ruff],
            ],
            k: 0.05,
            bone: head,
          },
          {
            muscle: [
              [0.03, ...at(0.7, 0.05), 0.036 * ruff],
              [0.04, ...at(0.2, 0.07), 0.04 * ruff],
              [0.04, ...at(-0.35, 0.065), 0.034 * ruff],
            ],
            k: 0.07,
            bone: [neck3, neck, chest],
          },
        ]
      : []),
  ];
}

// What takes the neck away behind the head: a ball far larger than the neck, so that the cut is all but flat.
const CUT = 0.6;
function severing({ neck, poll }) {
  const l = Math.hypot(poll[0] - neck[0], poll[1] - neck[1]),
    back = (0.07 + CUT) / l;
  return { ball: [0, lerp(poll[0], neck[0], back), lerp(poll[1], neck[1], back)], r: [CUT, CUT, CUT], cut: true, k: 0.012 };
}

// The tail with its brush, a joint to every quarter of it.
function brush(A, p) {
  const rows = tailLine(A, p),
    chain = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4];
  return {
    muscle: rows.map(([y, z, r]) => [0, y, z, r + 0.002]),
    k: 0.03,
    bone: rows.map((_, i) => (i ? chain[Math.min(3, Math.floor(((i - 1) / (rows.length - 1)) * 4))] : BONE.hips)),
  };
}

/**
 * A canine of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 * @param {object} build The build.
 * @param {boolean} [severed] Its head alone, cut off through the neck.
 * @returns {import('./creature-skin.js').CreaturePlan & { landmarks: object }}
 */
function caninePlan(build, severed = false) {
  const landmarks = canineLandmarks(build),
    field = createCreatureField(
      severed
        ? [neckAndRuff(landmarks, build)[0], ...canineSkull(landmarks, build), severing(landmarks)]
        : [
            ...trunk(landmarks, build),
            ...(build.withered ? wasted(landmarks, build) : []),
            ...neckAndRuff(landmarks, build),
            ...foreLeg(landmarks, build),
            ...hindLeg(landmarks, build, undefined, GASKIN - WASTED * build.withered),
            brush(landmarks, build),
            ...canineSkull(landmarks, build),
          ],
      { axes: 3 },
    ),
    head = canineHeadFrame(landmarks, build),
    face = faceOf(build),
    k = build.head,
    eye = head(...face.eye),
    nose = head(0.008, face.bridge - 0.022, face.ahead(0.348)),
    lip = head(0.02, -0.02, face.ahead(0.3)),
    chin = head(...dropped(0.012, -0.03, face.ahead(0.3))),
    corner = head(...dropped(0.035, -0.02, face.ahead(0.17))),
    faceZ = head(0, 0.05, 0.1)[2],
    low = Math.min(chin[1], corner[1]) - 0.05 * k,
    near = (at, x, y, z) => Math.hypot(x - at[0], y - at[1], z - at[2]),
    inPaw = y => sstep(0.085, 0.06, y),
    beside = (at, z) => sstep(0.17, 0.12, Math.abs(z - at));
  return {
    field,
    landmarks,
    bones: QUADRUPED_BONES,
    mirror: mirrorBone,
    spacing: {
      x: x => (x < 0.07 * k ? 0.0052 * Math.max(0.8, k) : x < 0.15 ? 0.0068 : 0.011),
      y: y =>
        lerp(
          lerp(0.0115, 0.0062, inPaw(y)),
          0.0056 * Math.max(0.8, k),
          sstep(low - 0.03, low, y) * sstep(head(0, 0.12, 0.05)[1] + 0.05, head(0, 0.12, 0.05)[1], y),
        ),
      z: z =>
        z > faceZ - 0.07 * k
          ? 0.0048 * Math.max(0.8, k)
          : lerp(
              0.0125,
              0.0068,
              Math.max(sstep(0.09, 0.07, Math.abs(z - landmarks.fore - 0.06)), sstep(0.09, 0.07, Math.abs(z - landmarks.hind - 0.02))),
            ),
    },
    // the skin of a dog is loose: it gives widely over the shoulder, the neck and the stifle, little below the elbow and in the face not at all
    supple: (x, y, z) =>
      z > faceZ - 0.05 * k && y > low
        ? 0.007
        : y < landmarks.elbow[0] - 0.02
          ? lerp(0.007, 0.026, sstep(0.3, landmarks.elbow[0], y))
          : lerp(0.03, 0.046, clamp((y - landmarks.elbow[0]) / 0.12, 0, 1)) +
            0.03 * sstep(landmarks.fore, landmarks.fore + 0.12, z) +
            0.03 * sstep(landmarks.fore - 0.2, landmarks.hind + 0.3, z) * sstep(0.85, 0.72, y) +
            0.025 * sstep(0.12, 0.04, Math.hypot(y - landmarks.elbow[0] - 0.05, z - landmarks.elbow[1])) +
            // the fold of loose skin from the stifle up to the flank, which the thigh of a sitting dog slides under
            0.09 * sstep(0.2, 0.07, Math.hypot(y - landmarks.stifle[0] - 0.06, z - landmarks.stifle[1] - 0.02)) +
            // and the breast between the forelegs, which stays with the ribs as they reach
            0.05 * sstep(0.13, 0.05, Math.hypot(x * 0.7, y - landmarks.shoulder[0] + 0.06, z - landmarks.shoulder[1])),
    fine: (x, y, z) => (z > faceZ - 0.05 * k && y > low ? 0.0011 * k : y < 0.09 ? 0.0014 : y < landmarks.elbow[0] - 0.05 ? 0.002 : 0.005),
    care: (x, y, z) => {
      const inFace = z > faceZ - 0.03 * k && y > low;
      return Math.max(
        inFace
          ? 14
          : y < 0.075
            ? 9 * Math.max(beside(landmarks.fore + 0.05, z), beside(landmarks.hind + 0.03, z))
            : y < landmarks.elbow[0] - 0.03
              ? 6
              : 1,
        inFace ? 200 * sstep(0.036 * k, 0.018 * k, near(eye, x, y, z)) : 0,
        inFace ? 260 * sstep(0.036 * k, 0.02 * k, near(nose, x, y, z)) : 0,
        inFace ? 45 * sstep(0.07 * k, 0.04 * k, Math.min(near(lip, x, y, z), near(chin, x, y, z), near(corner, x, y, z))) : 0,
      );
    },
  };
}

export { caninePlan };
