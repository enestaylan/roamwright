/**
 * A horse's fore and hind limb as parts of a field (creature-field.js), from the shoulder blade and the croup to the hoof: for the left side,
 * which the field mirrors. In withers heights.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { FORE, HIND } from './horse-landmarks.js';

/**
 * A horse's fore leg as parts of its body's field, from the shoulder blade to the hoof. Its other side is the same mirrored.
 *
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @returns {object[]} The parts.
 */
function foreLeg(A, p) {
  const t = p.bone * 1.2,
    muscle = lerp(1, p.bone, 0.6), // the upper limb's muscle grows with its bone, by less
    x = A.sx,
    i = LEGS[1],
    { scapula } = BONE,
    cannonZ = FORE;
  return [
    // the shoulder blade's muscles either side of its spine, down to the point of the shoulder
    {
      muscle: [
        [x - 0.03, 0.925, 0.265, 0.04],
        [x + 0.002, 0.84, 0.35, 0.062],
        [x + 0.006, 0.74, 0.44, 0.06],
        [x - 0.004, 0.69, 0.468, 0.046],
      ],
      flat: 0.62,
      k: 0.055,
      bone: scapula,
    },
    {
      muscle: [
        [x - 0.01, 0.9, 0.215, 0.036],
        [x + 0.014, 0.81, 0.29, 0.052],
        [x + 0.018, 0.72, 0.38, 0.045],
      ],
      flat: 0.6,
      k: 0.045,
      bone: scapula,
    },
    // the point of the shoulder, where blade and arm meet under the skin
    { ball: [x + 0.008, 0.695, 0.468], r: [0.03, 0.04, 0.034], k: 0.03, bone: [scapula, i] },
    // the triceps: the great wedge from the blade back to the point of the elbow
    {
      muscle: [
        [x + 0.002, 0.8, 0.225, 0.05],
        [x + 0.014, 0.71, 0.27, 0.066 * muscle],
        [x + 0.01, 0.63, 0.288, 0.05 * muscle],
        [x + 0.006, 0.585, 0.275, 0.03],
      ],
      flat: 0.85,
      k: 0.03,
      bone: [scapula, i, i, i + 1],
    },
    // the point of the elbow against the ribs, and the hollow behind the arm
    { ball: [x + 0.008, 0.582, 0.262], r: [0.019, 0.03, 0.021], k: 0.022, bone: i + 1 },
    { swell: [x + 0.03, 0.67, 0.19], r: [0.09, 0.17, 0.08], by: -0.007 },
    // the fold of loose skin from the elbow back under the ribs
    { swell: [x + 0.012, 0.572, 0.205], r: [0.08, 0.06, 0.09], tilt: 0.35, by: -0.007 },
    // the groove along the blade's spine, and the one the triceps lies behind
    { swell: [x + 0.05, 0.825, 0.325], r: [0.07, 0.05, 0.15], tilt: 0.86, by: -0.0035 },
    { swell: [x + 0.05, 0.7, 0.335], r: [0.07, 0.06, 0.14], tilt: 1.05, by: -0.0025 },
    // the arm's own muscle across the front of the shoulder, and the breast
    {
      muscle: [
        [x + 0.004, 0.7, 0.455, 0.05],
        [x + 0.008, 0.635, 0.4, 0.05 * muscle],
        [x + 0.004, 0.585, 0.355, 0.045 * muscle],
      ],
      flat: 0.85,
      k: 0.06,
      bone: [scapula, i, i + 1],
    },
    // the breast's two muscles, each a round that runs down and out into the arm; what lies between it and the arm fills the hollow there
    {
      muscle: [
        [0.46 * x, 0.76, 0.44, 0.05],
        [0.5 * x, 0.675, 0.448, 0.052],
        [0.58 * x, 0.6, 0.415, 0.047],
        [0.76 * x, 0.535, 0.355, 0.032],
      ],
      k: 0.045,
      bone: [BONE.chest, BONE.chest, i, i],
    },
    {
      muscle: [
        [x - 0.022, 0.7, 0.442, 0.046],
        [x - 0.016, 0.62, 0.398, 0.046],
        [x - 0.008, 0.555, 0.352, 0.036],
      ],
      k: 0.05,
      bone: [BONE.chest, i, i + 1],
    },
    // the breastbone's keel between the two muscles, so that they meet in a shallow groove and not in a pit
    {
      muscle: [
        [0, 0.73, 0.425, 0.05],
        [0, 0.655, 0.422, 0.054],
        [0, 0.605, 0.375, 0.046],
      ],
      k: 0.06,
      bone: BONE.chest,
    },
    { swell: [0, 0.66, 0.5], r: [0.05, 0.17, 0.08], by: -0.008, paired: false },
    // forearm: the extensors in front and outside, the flexors behind, drawn in to the knee
    {
      muscle: [
        [x + 0.006, 0.605, 0.352, 0.05 * muscle],
        [x + 0.009, 0.53, cannonZ + 0.014, 0.05 * muscle],
        [x + 0.004, 0.44, cannonZ + 0.01, 0.0345 * t],
        [x + 0.001, 0.36, cannonZ + 0.006, 0.0255 * t],
      ],
      flat: 0.95,
      k: 0.03,
      bone: i + 1,
    },
    {
      muscle: [
        [x, 0.58, 0.29, 0.042 * muscle],
        [x + 0.001, 0.515, 0.299, 0.041 * muscle],
        [x, 0.43, 0.318, 0.029 * t],
        [x, 0.36, 0.328, 0.02 * t],
      ],
      flat: 0.95,
      k: 0.022,
      bone: i + 1,
    },
    { swell: [x + 0.045, 0.51, cannonZ - 0.012], r: [0.04, 0.1, 0.028], by: -0.0045 }, // between the extensors and the flexors
    // the knee: a broad block, flat before, that the forearm and the cannon run into, its small bone standing out behind
    {
      loft: [
        [0.4, cannonZ + 0.006, 0.026 * t, 0.024 * t, 0.025 * t, 2.2, 2.2, x],
        [0.352, cannonZ + 0.004, 0.028 * t, 0.025 * t, 0.0305 * t, 2.8, 2.3, x],
        [0.318, cannonZ + 0.003, 0.0285 * t, 0.026 * t, 0.0335 * t, 3, 2.4, x],
        [0.285, cannonZ + 0.002, 0.0245 * t, 0.024 * t, 0.0285 * t, 2.8, 2.3, x],
        [0.25, cannonZ + 0.001, 0.0185 * t, 0.02 * t, 0.0195 * t, 2.4, 2, x],
        [0.205, cannonZ, 0.0135 * t, 0.015 * t, 0.0135 * t, 2, 2, x],
        [0.16, cannonZ, 0.008 * t, 0.009 * t, 0.008 * t, 2, 2, x], // run out inside the cannon, so that no step shows where it ends
      ],
      k: 0.012,
      bone: [i + 1, i + 1, i + 1, i + 2, i + 2, i + 2, i + 2],
    },
    { ball: [x + 0.004, 0.331, cannonZ - 0.026 * t], r: [0.012 * t, 0.024, 0.0135 * t], k: 0.024, bone: i + 1 },
    ...cannonAndFoot({ x, top: 0.29, back: 0, z: cannonZ, toe: A.hoof[1], t, bone: i + 2 }),
  ];
}

// From below the knee or the hock to the ground: the cannon with its tendons corded behind it, the fetlock with its ergot, the sloping
// pastern and the hoof under the band of the coronet.
function cannonAndFoot({ x, top, z, zTop = z, toe, t, bone, hind = false }) {
  const foot = bone + 1,
    boneRadius = (hind ? 0.0158 : 0.0149) * t,
    fz = z,
    slope = toe - z;
  return [
    {
      muscle: [
        [x, top + 0.02, zTop, boneRadius * 1.05],
        [x, 0.22, lerp(z, zTop, 0.5) + 0.001, boneRadius],
        [x, 0.142, fz + 0.001, boneRadius * 1.12],
      ],
      flat: 0.88,
      k: 0.024,
      bone,
    },
    {
      muscle: [
        [x, top + 0.03, zTop - 0.02 * t, boneRadius * 0.72],
        [x, 0.215, lerp(z, zTop, 0.5) - 0.028 * t, boneRadius * 0.66],
        [x, 0.136, fz - 0.0225 * t, boneRadius * 0.84],
      ],
      flat: 0.86,
      k: 0.0115,
      bone,
    },
    { ball: [x, 0.125, fz + 0.001], r: [0.0235 * t, 0.029, 0.0245 * t], k: 0.017, bone: [bone, foot] },
    { ball: [x, 0.117, fz - 0.0205 * t], r: [0.0185 * t, 0.021, 0.0165 * t], k: 0.012, bone: foot },
    {
      muscle: [
        [x, 0.115, fz + 0.003, 0.0195 * t],
        [x, 0.084, fz + slope * 0.42, 0.0172 * t],
        [x, 0.052, fz + slope * 0.76, 0.0245 * t],
      ],
      k: 0.012,
      bone: foot,
    },
    // the hoof: wider at the ground than at the coronet, its toe sloping as the pastern does, the heels low behind
    {
      loft: [
        [0.0635, fz + slope * 0.72, 0.016 * t, 0.018 * t, 0.018 * t],
        [0.057, fz + slope * 0.76, 0.0265 * t, 0.025 * t, 0.0275 * t, 2.1],
        [0.05, fz + slope * 0.82, 0.0295 * t, 0.027 * t, 0.0305 * t, 2.2],
        [0.028, fz + slope * 0.9, 0.0375 * t, 0.031 * t, 0.0345 * t, 2.2],
        [0.002, fz + slope * 0.98, 0.0455 * t, 0.036 * t, 0.0385 * t, 2.2],
        [-0.035, fz + slope * 0.98, 0.0455 * t, 0.036 * t, 0.0385 * t, 2.2],
      ],
      steps: 3,
      k: 0.006,
      bone: foot,
    },
  ].map(part =>
    part.loft ? { ...part, loft: part.loft.map(s => [...s, ...(s.length === 6 ? [s[5], x] : s.length === 5 ? [2, 2, x] : [])]) } : part,
  );
}

/**
 * Its hind leg, from the croup to the hoof.
 *
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @returns {object[]} The parts.
 */
function hindLeg(A, p) {
  const girth = p.girth ** 0.7,
    t = p.bone * 1.2,
    muscle = lerp(1, p.bone, 0.5) * lerp(1, girth, 0.5),
    x = A.hx,
    i = LEGS[3],
    { hips, root } = BONE,
    z = HIND;
  return [
    // the croup's round over the hip, the point of the hip before it
    { ball: [0.07 * girth, 0.84, -0.28], r: [0.08 * girth, 0.108, 0.16], tilt: -0.22, k: 0.05, bone: hips },
    { ball: [0.112 * girth, 0.868, -0.161], r: [0.03, 0.036, 0.044], tilt: 0.5, k: 0.07, bone: hips },
    // the quarter: from the croup down behind to the gaskin, full at the buttock
    {
      muscle: [
        [0.064 * girth, 0.878, -0.37, 0.045],
        [0.086 * girth, 0.82, -0.4, 0.074 * muscle],
        [0.1 * girth, 0.735, -0.39, 0.083 * muscle],
        [x + 0.008, 0.64, -0.37, 0.076 * muscle],
        [x, 0.555, -0.38, 0.054 * muscle],
        [x, 0.49, -0.405, 0.032 * muscle],
      ],
      flat: 0.9,
      k: 0.05,
      bone: [hips, hips, i, i, i + 1, i + 1],
    },
    {
      muscle: [
        [0.045 * girth, 0.865, -0.43, 0.035],
        [0.058 * girth, 0.8, -0.452, 0.052 * muscle],
        [0.066 * girth, 0.7, -0.438, 0.052 * muscle],
        [0.078 * girth, 0.6, -0.415, 0.036],
      ],
      k: 0.028,
      bone: [hips, hips, i, i],
    },
    // the thigh's front, from the point of the hip to the stifle, and the inner thigh
    {
      muscle: [
        [0.118 * girth, 0.86, -0.21, 0.04],
        [0.112 * girth, 0.775, -0.245, 0.07 * muscle],
        [0.112 * girth, 0.69, -0.235, 0.07 * muscle],
        [x + 0.014, 0.62, -0.218, 0.046 * muscle],
      ],
      flat: 0.8,
      k: 0.05,
      bone: [hips, i, i, i],
    },
    {
      muscle: [
        [0.05, 0.72, -0.32, 0.06],
        [0.066, 0.64, -0.33, 0.058],
        [0.08, 0.55, -0.345, 0.035],
      ],
      k: 0.04,
      bone: [i, i, i + 1],
    },
    { ball: [x + 0.012, 0.603, -0.194], r: [0.026, 0.034, 0.024], k: 0.03, bone: [i, i + 1] },
    // the grooves between the muscles of the quarter, and the crease where the thigh lies against the flank
    { swell: [0.15 * girth, 0.7, -0.405], r: [0.07, 0.15, 0.036], tilt: -0.12, by: -0.006 },
    { swell: [0.165 * girth, 0.7, -0.292], r: [0.06, 0.12, 0.036], tilt: 0.2, by: -0.004 },
    { swell: [0.15 * girth, 0.7, -0.135], r: [0.07, 0.12, 0.055], tilt: -0.3, by: -0.004 },
    // the web of the flank from the stifle to the belly
    {
      muscle: [
        [x + 0.012, 0.66, -0.19, 0.034],
        [0.115 * girth, 0.675, -0.117, 0.042],
        [0.12 * girth, 0.675, -0.038, 0.034],
      ],
      flat: 0.7,
      k: 0.085,
      bone: [i, root, root],
    },
    // the gaskin sloping back to the hock, and the tendon that stands clear behind it
    {
      muscle: [
        [x + 0.01, 0.6, -0.25, 0.05 * muscle],
        [x + 0.008, 0.53, -0.305, 0.054 * muscle],
        [x + 0.003, 0.465, -0.37, 0.038 * muscle],
        [x, 0.41, -0.425, 0.026 * t],
      ],
      flat: 0.78,
      k: 0.035,
      bone: i + 1,
    },
    {
      muscle: [
        [x, 0.52, -0.38, 0.03],
        [x, 0.45, -0.405, 0.026 * t],
        [x, 0.4, -0.435, 0.03 * t],
      ],
      flat: 0.42,
      k: 0.02,
      bone: i + 1,
    },
    {
      muscle: [
        [x, 0.55, -0.39, 0.03],
        [x, 0.47, -0.444, 0.0135 * t],
        [x, 0.4, z - 0.044 * t, 0.0135 * t],
      ],
      flat: 0.85,
      k: 0.016,
      bone: i + 1,
    },
    // the hock: deep from front to back, its point drawn up behind
    {
      muscle: [
        [x, 0.4, z - 0.0, 0.03 * t],
        [x, 0.35, z + 0.001, 0.027 * t],
        [x, 0.3, z + 0.001, 0.018 * t],
        [x, 0.26, z + 0.001, 0.01 * t],
      ],
      flat: 0.92,
      k: 0.024,
      bone: [i + 1, i + 2, i + 2, i + 2],
    },
    {
      muscle: [
        [x, 0.402, z - 0.046 * t, 0.0155 * t],
        [x, 0.35, z - 0.03 * t, 0.017 * t],
        [x, 0.28, z - 0.019 * t, 0.011 * t],
        [x, 0.24, z - 0.018 * t, 0.006 * t],
      ],
      flat: 0.85,
      k: 0.02,
      bone: i + 2,
    },
    ...cannonAndFoot({ x, top: 0.31, z: A.hindFetlock[1], zTop: z, toe: A.hindHoof[1], t, bone: i + 2, hind: true }),
  ];
}

export { foreLeg, hindLeg };
