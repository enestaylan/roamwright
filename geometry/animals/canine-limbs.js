/**
 * A canine's fore and hind limb as parts of a field (creature-field.js), from the shoulder blade and the croup to the claws' roots: for the left
 * side, which the field mirrors. In withers heights.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';

// the hair lies thicker on the limb the longer the coat is
const under = (p, share = 1) => 0.0045 * share * Math.min(1.6, p.fur);

/**
 * `pawOf` gives the parts of another beast's paw in place of a dog's.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 */
function foreLeg(A, p, pawOf = () => paw(A.sx, A.knuckle[1], A.paw, LEGS[1] + 3, 1)) {
  const t = p.bone ** 0.8,
    thickness = lerp(1, p.bone, 0.6) * lerp(1, p.girth, 0.4),
    fur = under(p),
    x = A.sx,
    i = LEGS[1],
    { scapula, chest } = BONE,
    [ey, ez] = A.elbow,
    [sy, sz] = A.shoulder,
    [wy, wz] = A.wrist,
    [by, bz] = A.blade,
    fromElbow = (k, dz = 0) => [lerp(ey, wy, k), lerp(ez, wz, k) + dz];
  return [
    // the blade under its muscles, leaning forward from the withers to the point of the shoulder, its spine a faint ridge
    {
      muscle: [
        [x - 0.034, by + 0.025, bz - 0.005, 0.034],
        [x - 0.004, lerp(by, sy, 0.45), lerp(bz, sz, 0.35), 0.062 * thickness],
        [x + 0.006, lerp(by, sy, 0.85), lerp(bz, sz, 0.8), 0.053 * thickness],
        [x + 0.002, sy - 0.005, sz - 0.012, 0.043 * thickness],
      ],
      flat: 0.6,
      k: 0.05,
      bone: scapula,
    },
    { ball: [x + 0.01, sy, sz - 0.004], r: [0.028 * thickness, 0.034, 0.03], k: 0.035, bone: [scapula, i] },
    // the triceps, a wedge from the blade's back edge to the point of the elbow
    {
      muscle: [
        [x - 0.004, lerp(by, ey, 0.4), bz - 0.045, 0.05 * thickness],
        [x + 0.008, lerp(by, ey, 0.66), ez - 0.018, 0.057 * thickness],
        [x + 0.006, ey + 0.045, ez - 0.014, 0.041 * thickness],
        [x + 0.003, ey, ez - 0.028, 0.021 * t],
      ],
      flat: 0.72,
      k: 0.04,
      bone: [scapula, i, i, i + 1],
    },
    // the upper arm across the front, from the shoulder's point down and back to the elbow
    {
      muscle: [
        [x + 0.004, sy - 0.01, sz - 0.02, 0.044 * thickness],
        [x + 0.007, lerp(sy, ey, 0.55), lerp(sz, ez, 0.5) + 0.01, 0.042 * thickness],
        [x + 0.003, ey + 0.012, ez + 0.022, 0.034 * thickness],
      ],
      flat: 0.85,
      k: 0.035,
      bone: [scapula, i, i + 1],
    },
    // the flesh in the angle between blade and upper arm, over the ribs
    { ball: [x - 0.012, lerp(sy, ey, 0.12), lerp(sz, ez, 0.62)], r: [0.045 * thickness, 0.09, 0.062], k: 0.05, bone: [scapula, i] },
    // the breast between the two arms
    {
      muscle: [
        [0.032, sy + 0.05, sz - 0.02, 0.05],
        [0.034, sy - 0.03, sz - 0.012, 0.048 * thickness],
        [0.045, lerp(sy, A.floor, 0.75), lerp(sz, ez, 0.5), 0.04],
      ],
      k: 0.04,
      bone: chest,
    },
    // the forearm: full below the elbow on the outside, running down to flat bone
    {
      muscle: [
        [x + 0.004, ey + 0.014, ez + 0.012, 0.036 * thickness + fur],
        [x + 0.006, ...fromElbow(0.22, 0.01), 0.035 * thickness + fur],
        [x + 0.003, ...fromElbow(0.55, 0.006), 0.026 * t + fur],
        [x, ...fromElbow(0.86, 0.002), 0.0215 * t + fur],
        [x, wy, wz, 0.0225 * t + fur],
      ],
      flat: 0.9,
      k: 0.03,
      bone: [i + 1, i + 1, i + 1, i + 1, i + 1],
    },
    {
      muscle: [
        [x, ey - 0.02, ez - 0.022, 0.024 * thickness + fur],
        [x, ...fromElbow(0.35, -0.014), 0.022 * t + fur],
        [x, ...fromElbow(0.8, -0.012), 0.014 * t + fur],
      ],
      k: 0.02,
      bone: i + 1,
    },
    // the wrist: a little broader than the bones either side of it, its small pad behind
    { ball: [x, wy - 0.004, wz + 0.003], r: [0.0225 * t + fur, 0.03, 0.0215 * t + fur], k: 0.026, bone: [i + 1, i + 2] },
    { ball: [x + 0.003, wy - 0.014, wz - 0.021 * t - fur], r: [0.009 * t, 0.012, 0.007 * t], k: 0.014, bone: i + 2 },
    // the point of the elbow, bare bone under the skin
    { ball: [x + 0.008, ey + 0.01, ez - 0.036], r: [0.016 * t, 0.024, 0.016], tilt: 0.3, k: 0.022, bone: i + 1 },
    // the pastern, sloping forward to the paw
    {
      muscle: [
        [x, wy - 0.015, wz + 0.001, 0.021 * t + fur],
        [x, lerp(wy, A.knuckle[0], 0.55), lerp(wz, A.knuckle[1], 0.5), 0.0205 * t + fur],
        [x, A.knuckle[0] + 0.008, A.knuckle[1] - 0.002, 0.024 * t + fur],
      ],
      flat: 1.08,
      k: 0.014,
      bone: [i + 2, i + 2, i + 3],
    },
    ...pawOf(),
  ];
}

const TOES = [
  [-0.0305, 0.034, 0.92],
  [-0.0105, 0.053, 1],
  [0.0105, 0.053, 1],
  [0.0305, 0.034, 0.92],
]; // each toe's place across the paw and ahead of the knuckle, and its size

/**
 * Where the claws of a paw spring from: [across, height, ahead] of each toe's end.
 * @param {number} k The paw's size.
 * @param {boolean} hind
 */
const clawsOf = (k, hind) => TOES.map(([a, z, s]) => [a * k * (hind ? 0.9 : 1), 0.019 * k, (z + 0.026 * s) * k]);

// A paw standing on its pads: four arched toes, the middle two ahead, tight together under short hair, and the heel pad behind them.
function paw(x, z, size, bone, narrow) {
  const k = size,
    at = (a, y, ahead) => [x + a * k * narrow, y * k, z + ahead * k];
  return [
    { ball: at(0, 0.036, 0.006), r: [0.034 * k * narrow, 0.026 * k, 0.034 * k], k: 0.016, bone },
    { ball: at(0, 0.014, -0.002), r: [0.026 * k * narrow, 0.02 * k, 0.024 * k], k: 0.01, bone },
    ...TOES.map(([a, ahead, s]) => ({
      muscle: [
        [...at(a * 0.8, 0.034, ahead - 0.026), 0.0165 * k * s],
        [...at(a, 0.032, ahead - 0.004), 0.0165 * k * s],
        [...at(a * 1.05, 0.016, ahead + 0.013), 0.0135 * k * s],
      ],
      flat: 0.78,
      k: 0.0055,
      paired: true,
      bone,
    })),
  ];
}

/**
 * A canine's hind leg as parts of its body's field, from the croup to the paw. Its other side is the same mirrored.
 *
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @param {Function} [pawOf] Gives the parts of another beast's paw in place of a dog's.
 * @param {number} [gaskin] How full the flesh of the shank is below the stifle, 1 a cat's: it shows against the flank of one that sits.
 * @returns {object[]} The parts.
 */
function hindLeg(A, p, pawOf = () => paw(A.hx, A.heel[1], A.paw * 0.95, LEGS[3] + 3, 0.9), gaskin = 1) {
  const girth = p.girth ** 0.7,
    t = p.bone ** 0.8,
    thickness = lerp(1, p.bone, 0.45) * lerp(1, p.girth, 0.4),
    fur = under(p),
    x = A.hx,
    i = LEGS[3],
    { hips, root } = BONE,
    [hy, hz] = A.hip,
    [sy, sz] = A.stifle,
    [ky, kz] = A.hock,
    back = A.dock[1];
  return [
    // the croup over the hip, and the hip's point before it
    { ball: [0.05 * girth, hy + 0.045, hz + 0.035], r: [0.058 * girth, 0.066, 0.12], tilt: -0.2, k: 0.05, bone: hips },
    // the thigh: broad from the seat bone to the stifle, thinning towards the shank
    {
      muscle: [
        [0.05 * girth, hy + 0.02, hz - 0.03, 0.05 * thickness],
        [x + 0.002, lerp(hy, sy, 0.35), hz - 0.005, 0.086 * thickness],
        [x + 0.008, lerp(hy, sy, 0.7), lerp(hz, sz, 0.4), 0.077 * thickness],
        [x + 0.006, sy + 0.004, sz - 0.05, 0.052 * thickness],
        [x + 0.002, lerp(sy, ky, 0.35), lerp(sz, kz, 0.42), 0.037 * thickness],
      ],
      flat: 0.62,
      k: 0.05,
      bone: [hips, i, i, i + 1, i + 1],
    },
    { ball: [x, lerp(hy, sy, 0.74), lerp(hz, sz, 0.12)], r: [0.036 * thickness, 0.075, 0.062], tilt: 0.3, k: 0.05, bone: [i, i + 1] },
    // its front edge from the hip to the kneecap, and the hams behind
    {
      muscle: [
        [0.066 * girth, hy + 0.0, hz + 0.075, 0.045],
        [x + 0.006, lerp(hy, sy, 0.45), lerp(hz + 0.07, sz, 0.5), 0.05 * thickness],
        [x + 0.008, sy + 0.025, sz - 0.004, 0.034 * thickness],
        [x + 0.006, sy - 0.02, sz - 0.008, 0.026 * t],
      ],
      flat: 0.7,
      k: 0.045,
      bone: [hips, i, i, i + 1],
    },
    {
      muscle: [
        [0.038 * girth, hy + 0.01, back + 0.045, 0.034],
        [0.055 * girth, lerp(hy, sy, 0.35), back + 0.06, 0.043 * thickness],
        [x - 0.004, lerp(hy, sy, 0.75), lerp(back + 0.1, sz - 0.1, 0.55), 0.044 * thickness],
        [x - 0.002, lerp(sy, ky, 0.22), lerp(sz, kz, 0.42), 0.032 * thickness],
      ],
      flat: 0.8,
      k: 0.035,
      bone: [hips, i, i, i + 1],
    },
    // the inside of the thigh, and the web of skin from stifle to belly
    {
      muscle: [
        [0.036, lerp(hy, sy, 0.3), hz + 0.02, 0.045],
        [0.052, lerp(hy, sy, 0.75), lerp(hz, sz, 0.45), 0.042],
      ],
      k: 0.04,
      bone: [hips, i],
    },
    {
      muscle: [
        [x, sy + 0.05, sz - 0.018, 0.036],
        [x - 0.006, sy + 0.13, sz + 0.012, 0.052],
        [0.064 * girth, sy + 0.19, sz + 0.075, 0.05],
      ],
      flat: 0.5,
      k: 0.07,
      bone: [i, root, root],
    },
    // the shank sloping back to the hock, the great tendon standing clear behind it
    {
      muscle: [
        [x + 0.006, sy - 0.01, sz - 0.028 - 0.04 * (gaskin - 1), 0.038 * gaskin * thickness + fur],
        [x + 0.005, lerp(sy, ky, 0.35), lerp(sz, kz, 0.36 + 0.24 * (gaskin - 1)), 0.034 * gaskin * thickness + fur],
        [x + 0.002, lerp(sy, ky, 0.72), lerp(sz, kz, 0.74) + 0.006, 0.022 * t + fur],
        [x, ky + 0.012, kz + 0.02, 0.0205 * t + fur],
      ],
      flat: 0.82,
      k: 0.03,
      bone: i + 1,
    },
    {
      muscle: [
        [x, lerp(sy, ky, 0.36), lerp(sz, kz, 0.5), 0.026 * thickness + fur],
        [x, lerp(sy, ky, 0.75), lerp(sz, kz, 0.84) - 0.004, 0.0125 * t + fur],
        [x, ky + 0.03, kz - 0.016 * t, 0.0115 * t + fur],
      ],
      flat: 0.8,
      k: 0.024,
      bone: i + 1,
    },
    // the hock with its point drawn up behind, then the long upright bone of the foot
    { ball: [x, ky + 0.012, kz - 0.016 * t], r: [0.0145 * t + fur, 0.026, 0.0165 * t + fur], tilt: 0.25, k: 0.016, bone: i + 2 },
    {
      muscle: [
        [x, ky + 0.018, kz + 0.01, 0.0215 * t + fur],
        [x, ky - 0.03, kz + 0.002, 0.0205 * t + fur],
        [x, lerp(ky, 0.05, 0.6), lerp(kz, A.heel[1], 0.6), 0.0185 * t + fur],
        [x, 0.058, A.heel[1] - 0.001, 0.022 * t + fur],
      ],
      flat: 0.92,
      k: 0.018,
      bone: [i + 1, i + 2, i + 2, i + 3],
    },
    ...pawOf(),
  ];
}

export { clawsOf, foreLeg, hindLeg };
