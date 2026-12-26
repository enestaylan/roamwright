/**
 * The fore and hind limb of cattle, sheep, goats, bison and camels as parts of a field (geometry/bodies/creature-field.js), from the shoulder blade and
 * the croup down to the two toes: for the left side, which the field mirrors. In withers heights.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';

const mid = (a, b, t, dy = 0, dz = 0) => [lerp(a[0], b[0], t) + dy, lerp(a[1], b[1], t) + dz];

/**
 * The fore leg of a hoofed beast as parts of its body's field, from the shoulder blade to the hoof. Its other side is the same
 * mirrored.
 *
 * @param {object} landmarks Its landmarks.
 * @param {object} build Its build.
 * @returns {object[]} The parts.
 */
function foreLeg(landmarks, build) {
  const t = build.bone,
    muscle = build.muscle,
    wool = build.wool ?? 0, // a fleece hides the limb down to the knee
    x = landmarks.sx,
    i = LEGS[1],
    { scapula, chest } = BONE,
    { blade, shoulder, elbow, knee, fetlock } = landmarks,
    down = (k, dz = 0) => mid(elbow, knee, k, 0, dz);
  return [
    // the blade under its muscles, its spine between them, and the point of the shoulder
    {
      muscle: [
        [x - 0.032, blade[0] + 0.02, blade[1] - 0.025, 0.036],
        [x - 0.002, ...mid(blade, shoulder, 0.36), 0.066 * muscle],
        [x + 0.006, ...mid(blade, shoulder, 0.75), 0.06 * muscle],
        [x - 0.002, ...mid(blade, shoulder, 1.02, 0, -0.01), 0.045 * muscle],
      ],
      flat: 0.62,
      k: 0.055,
      bone: scapula,
    },
    {
      muscle: [
        [x - 0.016, blade[0] - 0.015, blade[1] - 0.075, 0.034],
        [x + 0.012, ...mid(blade, elbow, 0.34, 0, -0.025), 0.056 * muscle],
        [x + 0.016, ...mid(blade, shoulder, 0.68, -0.03, -0.055), 0.05 * muscle],
      ],
      flat: 0.6,
      k: 0.045,
      bone: scapula,
    },
    { ball: [x + 0.006, shoulder[0] + 0.005, shoulder[1] - 0.005], r: [0.03 * muscle, 0.038, 0.034], k: 0.04, bone: [scapula, i] },
    // the triceps: from the blade's back edge to the point of the elbow
    {
      muscle: [
        [x, ...mid(blade, elbow, 0.4, 0, -0.05), 0.052 * muscle],
        [x + 0.012, ...mid(blade, elbow, 0.68, 0, -0.035), 0.062 * muscle],
        [x + 0.009, elbow[0] + 0.05, elbow[1] - 0.016, 0.05 * muscle],
        [x + 0.005, elbow[0] + 0.004, elbow[1] - 0.034, 0.028],
      ],
      flat: 0.8,
      k: 0.036,
      bone: [scapula, i, i, i + 1],
    },
    { ball: [x + 0.006, elbow[0] + 0.006, elbow[1] - 0.045], r: [0.017 * t, 0.028, 0.018], k: 0.024, bone: i + 1 },
    // the hollow behind the arm, and the fold of loose skin from the elbow back under the ribs
    { swell: [x + 0.05, elbow[0] + 0.12, elbow[1] - 0.1], r: [0.085, 0.13, 0.04], by: -0.01 },
    { swell: [x + 0.02, elbow[0] - 0.005, elbow[1] - 0.085], r: [0.08, 0.045, 0.05], tilt: 0.3, by: -0.013 },
    // the upper arm across the front, and the breast between the two arms
    {
      muscle: [
        [x + 0.002, shoulder[0], shoulder[1] - 0.018, 0.05 * muscle],
        [x + 0.007, ...mid(shoulder, elbow, 0.5, 0, 0.018), 0.05 * muscle],
        [x + 0.004, elbow[0] + 0.03, elbow[1] + 0.034, 0.044 * muscle],
      ],
      flat: 0.88,
      k: 0.04,
      bone: [scapula, i, i + 1],
    },
    {
      muscle: [
        [0.045, shoulder[0] + 0.05, shoulder[1] - 0.03, 0.05 * muscle],
        [0.048, shoulder[0] - 0.04, shoulder[1] - 0.012, 0.052 * muscle],
        [0.06, lerp(shoulder[0], elbow[0], 0.85), shoulder[1] - 0.05, 0.045 * muscle],
        [0.072, elbow[0] - 0.02, elbow[1] + 0.05, 0.028],
      ],
      k: 0.035,
      bone: [chest, chest, i, i],
    },
    // forearm: the extensors in front and outside, the flexors behind, drawn in to the knee
    {
      muscle: [
        [x + 0.004, elbow[0] + 0.02, elbow[1] + 0.024, 0.045 * muscle + 0.02 * wool],
        [x + 0.007, ...down(0.25, 0.012), 0.041 * muscle + 0.017 * wool],
        [x + 0.004, ...down(0.62, 0.007), 0.0275 * t + 0.014 * wool],
        [x, ...down(0.95, 0.004), 0.0235 * t + 0.004 * wool],
      ],
      flat: 0.92,
      k: 0.03,
      bone: i + 1,
    },
    {
      muscle: [
        [x + 0.001, elbow[0] - 0.004, elbow[1] - 0.026, 0.034 * muscle + 0.018 * wool],
        [x + 0.001, ...down(0.28, -0.026), 0.031 * muscle + 0.016 * wool],
        [x, ...down(0.68, -0.015), 0.021 * t + 0.012 * wool],
        [x, ...down(0.95, -0.012), 0.016 * t],
      ],
      k: 0.024,
      bone: i + 1,
    },
    // the knee: a broad flat-fronted block a little wider than the bones either side, its small bone behind
    {
      muscle: [
        [x, knee[0] + 0.036, knee[1] + 0.004, 0.024 * t * build.joint],
        [x, knee[0] + 0.004, knee[1] + 0.005, 0.0275 * t * build.joint],
        [x, knee[0] - 0.036, knee[1] + 0.001, 0.0205 * t * build.joint],
        [x, knee[0] - 0.1, knee[1], 0.009 * t],
      ],
      flat: 1.06,
      k: 0.02,
      bone: [i + 1, i + 1, i + 2, i + 2],
    },
    { ball: [x + 0.003, knee[0] + 0.012, knee[1] - 0.026 * t], r: [0.012 * t, 0.022, 0.011 * t], k: 0.022, bone: i + 1 },
    ...cannonAndFoot(landmarks, build, { x, top: knee, fetlock, toe: landmarks.hoof[1], bone: i + 2, hind: false }),
  ];
}

// From below the knee or the hock to the ground: the short flat cannon with its tendons behind it, the fetlock with its two dewclaws, the pastern and
// the foot.
function cannonAndFoot(landmarks, build, { x, top, fetlock, toe, bone, hind }) {
  const t = build.bone,
    footBone = bone + 1,
    cannon = (hind ? 0.0162 : 0.0168) * t,
    slope = toe - fetlock[1],
    at = (k, dz = 0) => mid(top, fetlock, k, 0, dz);
  return [
    {
      muscle: [
        [x, ...at(0.1, 0.002), cannon * 1.18],
        [x, ...at(0.5, 0.002), cannon],
        [x, ...at(0.92, 0.002), cannon * 1.16],
      ],
      k: 0.022,
      bone,
    },
    {
      muscle: [
        [x, ...at(0.08, -0.0205 * t), cannon * 0.76],
        [x, ...at(0.5, -0.0258 * t), cannon * 0.66],
        [x, ...at(0.95, -0.0195 * t), cannon * 0.9],
      ],
      flat: 0.86,
      k: build.pads ? 0.014 : 0.0085,
      bone,
    },
    { ball: [x, fetlock[0] + 0.004, fetlock[1]], r: [0.025 * t, 0.027, 0.0235 * t], k: 0.015, bone: [bone, footBone] },
    { ball: [x, fetlock[0] - 0.004, fetlock[1] - 0.0165 * t], r: [0.0195 * t, 0.02, 0.0155 * t], k: 0.012, bone: footBone },
    ...(build.pads ? padFoot(x, fetlock, toe, t, footBone) : clovenFoot(x, fetlock, slope, t, footBone)),
  ];
}

// Two hooves side by side, each straight on its inner side and round on its outer, parted in front and behind, and the two dewclaws over them.
function clovenFoot(x, fetlock, slope, t, bone) {
  const parts = [
    { ball: [x, fetlock[0] - 0.012, fetlock[1] - 0.012 * t], r: [0.019 * t, 0.018, 0.013 * t], k: 0.016, bone },
    {
      muscle: [
        [x, fetlock[0] - 0.006, fetlock[1] + 0.002, 0.02 * t],
        [x, lerp(fetlock[0], 0.05, 0.6), fetlock[1] + slope * 0.4, 0.0188 * t],
        [x, 0.052, fetlock[1] + slope * 0.6, 0.021 * t],
      ],
      flat: 1.12,
      k: 0.014,
      bone,
    },
  ];
  for (const side of [-1, 1]) {
    const across = x + side * 0.0172 * t,
      out = x + side * 0.0194 * t,
      ahead = k => fetlock[1] + slope * k;
    parts.push(
      {
        ball: [x + side * 0.0145 * t, fetlock[0] - 0.022, fetlock[1] - 0.0305 * t],
        r: [0.0088 * t, 0.012, 0.0082 * t],
        tilt: 0.5,
        k: 0.004,
        bone,
      },
      {
        loft: [
          [0.07, ahead(0.56), 0.014 * t, 0.016 * t, 0.0125 * t, 2, 2, across],
          [0.054, ahead(0.68), 0.0215 * t, 0.021 * t, 0.0158 * t, 2.2, 2, across],
          [0.036, ahead(0.82), 0.0275 * t, 0.0255 * t, 0.0172 * t, 2.2, 2, out],
          [0.012, ahead(0.98), 0.035 * t, 0.0305 * t, 0.018 * t, 2.1, 2.1, out],
          [-0.004, ahead(1.03), 0.0385 * t, 0.033 * t, 0.018 * t, 2.1, 2.1, out],
          [-0.04, ahead(1.03), 0.0385 * t, 0.033 * t, 0.018 * t, 2.1, 2.1, out],
        ],
        steps: 3,
        k: 0.005,
        bone,
      },
    );
  }
  return parts;
}

// A camel's foot: one broad soft pad that spreads under the weight, split in front between its two toes, each with its nail.
function padFoot(x, F, toe, t, bone) {
  const z = toe - 0.006;
  return [
    {
      muscle: [
        [x, F[0], F[1], 0.0215 * t],
        [x, 0.052, lerp(F[1], z, 0.5), 0.024 * t],
        [x, 0.034, z, 0.026 * t],
      ],
      flat: 1.15,
      k: 0.016,
      bone,
    },
    { ball: [x, 0.012, z], r: [0.044 * t, 0.024, 0.052 * t], k: 0.016, bone },
    ...[-1, 1].map(side => ({
      muscle: [
        [x + side * 0.015 * t, 0.034, z + 0.012, 0.018 * t],
        [x + side * 0.019 * t, 0.021, z + 0.046 * t, 0.0165 * t],
      ],
      k: 0.012,
      bone,
    })),
    { swell: [x, 0.018, z + 0.062 * t], r: [0.012 * t, 0.045, 0.034], by: -0.014 * t },
  ];
}

/**
 * Its hind leg, from the rump to the hoof.
 *
 * @param {object} landmarks Its landmarks.
 * @param {object} build Its build.
 * @returns {object[]} The parts.
 */
function hindLeg(landmarks, build) {
  const t = build.bone,
    muscle = build.muscle,
    girth = build.girth ** 0.6,
    wool = build.wool ?? 0,
    x = landmarks.hx,
    i = LEGS[3],
    { hips, root } = BONE,
    { hip, stifle, hock, hindFetlock: fetlock } = landmarks,
    [dy, dz] = landmarks.dock,
    pin = [dy - 0.055, dz - 0.012], // the end of the haunch bone beside the tail
    down = (k, off = 0) => mid(stifle, hock, k, 0, off);
  return [
    // the rump over the hip joint
    {
      ball: [0.058 * girth, hip[0] + 0.045, hip[1] + 0.05],
      r: [0.078 * girth * muscle ** 0.5, 0.088, 0.13],
      tilt: -0.1,
      k: 0.05,
      bone: hips,
    },
    // the round: down behind from the pin bone to the gaskin, fuller the better the beast is fed
    {
      muscle: [
        [0.052 * girth, pin[0] - 0.012, pin[1] + 0.045, 0.034],
        [0.068 * girth, lerp(pin[0], stifle[0], 0.3), lerp(pin[1], hip[1], build.pads ? 0.5 : 0.4), (build.pads ? 0.05 : 0.058) * muscle],
        [
          0.084 * girth,
          lerp(pin[0], stifle[0], 0.62),
          lerp(pin[1], hip[1], build.pads ? 0.7 : 0.5),
          (build.pads ? 0.052 : 0.066) * muscle + 0.016 * wool,
        ],
        [
          x + 0.004,
          lerp(stifle[0], hock[0], 0.05),
          lerp(hock[1], stifle[1], build.pads ? 0.54 : 0.45),
          (build.pads ? 0.046 : 0.051) * muscle + 0.022 * wool,
        ],
        [x, lerp(stifle[0], hock[0], 0.46), lerp(hock[1], stifle[1], 0.3), 0.034 * muscle + 0.018 * wool],
      ],
      flat: 0.86,
      k: build.pads ? 0.07 : 0.048,
      bone: [hips, hips, i, i, i + 1],
    },
    // the thigh's front, from under the point of the hip to the stifle
    {
      muscle: [
        [0.104 * girth, hip[0] + 0.055, hip[1] + 0.165, 0.036],
        [0.112 * girth, lerp(hip[0], stifle[0], 0.28), lerp(hip[1], stifle[1], 0.92), 0.062 * muscle],
        [0.106 * girth, lerp(hip[0], stifle[0], 0.66), lerp(hip[1], stifle[1], 0.92), 0.064 * muscle],
        [x + 0.01, stifle[0] + 0.014, stifle[1] - 0.012, 0.045 * muscle + 0.012 * wool],
      ],
      flat: 0.78,
      k: 0.05,
      bone: [hips, i, i, i],
    },
    // the middle of the thigh, and its inner side
    {
      muscle: [
        [0.09 * girth, hip[0] - 0.02, hip[1] + 0.03, 0.07 * muscle],
        [x + 0.012, lerp(hip[0], stifle[0], 0.7), lerp(hip[1], stifle[1], 0.4), 0.068 * muscle],
        [x + 0.004, stifle[0] - 0.02, lerp(hip[1], stifle[1], 0.45), 0.045 * muscle + 0.012 * wool],
      ],
      flat: 0.8,
      k: 0.05,
      bone: [hips, i, i + 1],
    },
    {
      muscle: [
        [0.044, lerp(hip[0], stifle[0], 0.4), hip[1] + 0.03, 0.052],
        [0.06, lerp(hip[0], stifle[0], 0.8), hip[1] + 0.04, 0.052],
        [x - 0.016, stifle[0] - 0.045, lerp(hip[1], stifle[1], 0.3), 0.034],
      ],
      k: 0.04,
      bone: [i, i, i + 1],
    },
    { ball: [x + 0.008, stifle[0] + 0.004, stifle[1] + 0.022], r: [0.026 * muscle, 0.032, 0.023], k: 0.032, bone: [i, i + 1] },
    // the fold of the flank from the stifle up to the belly: a camel's legs hang free of it
    ...(build.pads
      ? []
      : [
          {
            muscle: [
              [x + 0.01, stifle[0] + 0.05, stifle[1] + 0.02, 0.034],
              [0.108 * girth, stifle[0] + 0.05, stifle[1] + 0.085, 0.036],
              [0.11 * girth, stifle[0] + 0.035, stifle[1] + 0.16, 0.03],
            ],
            flat: 0.6,
            k: 0.075,
            bone: [i, root, root],
          },
        ]),
    // the crease where the thigh lies against the flank, and the groove down the back of the round
    { swell: [0.15 * girth, stifle[0] + 0.05, stifle[1] + 0.08], r: [0.09, 0.12, 0.06], tilt: -0.3, by: -0.0045 },
    { swell: [0.13 * girth, lerp(hip[0], stifle[0], 0.55), hip[1] - 0.02], r: [0.07, 0.14, 0.045], tilt: -0.1, by: -0.003 },
    // the gaskin sloping back to the hock, and the tendon that stands clear behind it
    {
      muscle: [
        [x + 0.007, stifle[0] - 0.004, stifle[1] - 0.012, 0.044 * muscle + 0.014 * wool],
        [x + 0.007, ...down(0.32, 0), 0.043 * muscle + 0.018 * wool],
        [x + 0.003, ...down(0.68, 0.004), 0.0295 * t + 0.014 * wool],
        [x, ...down(0.95, 0.006), 0.0235 * t],
      ],
      flat: 0.8,
      k: 0.034,
      bone: i + 1,
    },
    {
      muscle: [
        [x, ...down(0.28, -0.065), 0.028 * muscle + 0.012 * wool],
        [x, ...down(0.66, -0.045), 0.0145 * t + 0.01 * wool],
        [x, hock[0] + 0.022, hock[1] - 0.034 * t, 0.0135 * t],
      ],
      flat: 0.7,
      k: 0.02,
      bone: i + 1,
    },
    // the hock, deep from front to back, its point drawn up behind
    {
      muscle: [
        [x, hock[0] + 0.022, hock[1] + 0.008, 0.0265 * t * build.joint],
        [x, hock[0] - 0.022, hock[1] + 0.011, 0.0245 * t * build.joint],
        [x, hock[0] - 0.066, hock[1] + 0.014, 0.0175 * t],
      ],
      k: 0.022,
      bone: [i + 1, i + 2, i + 2],
    },
    {
      muscle: [
        [x, hock[0] + 0.026, hock[1] - 0.034 * t, 0.0145 * t],
        [x, hock[0] - 0.018, hock[1] - 0.021 * t, 0.0165 * t],
        [x, hock[0] - 0.075, hock[1] - 0.004, 0.011 * t],
      ],
      flat: 0.88,
      k: 0.02,
      bone: i + 2,
    },
    ...cannonAndFoot(landmarks, build, {
      x,
      top: [hock[0] - 0.045, hock[1] + 0.012],
      fetlock,
      toe: landmarks.hindHoof[1],
      bone: i + 2,
      hind: true,
    }),
  ];
}

export { foreLeg, hindLeg };
