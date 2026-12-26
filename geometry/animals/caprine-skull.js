/**
 * The heads of sheep, goats and deer as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the
 * face, down along it. Both are half as broad at the eyes as they are long, and nearly as deep at the jaw; from there the face runs into a short muzzle
 * half as broad, full in the lips. A sheep's nose is arched and its brow woolled, a goat's straight or a little dished under a domed brow; a deer
 * of the north has a deep short face, straight from the brow, and a broad blunt muzzle haired to the lips.
 *
 * @level part
 * @module
 */

import { BONE } from '../../motion/animals/quadruped-rig.js';
import { eyeSocket, headKind, headMarks } from './cattle-head-marks.js';

const { head: HEAD, jaw: JAW, lip: LIP } = BONE;

// The outline of each head at places along it: [along, height of the face, depth of the jaw, half-breadth, squareness above, squareness below].
const OUTLINES = {
  sheep: [
    [-0.08, 0.02, -0.18, 0.12],
    [0.02, 0.085, -0.3, 0.168, 2.2],
    [0.12, 0.118, -0.368, 0.19, 2.3],
    [0.24, 0.13, -0.385, 0.198, 2.4, 2.1],
    [0.36, 0.122, -0.36, 0.196, 2.5, 2.1],
    [0.47, 0.118, -0.335, 0.172, 2.5, 2.2],
    [0.58, 0.109, -0.3, 0.148, 2.4, 2.3],
    [0.7, 0.098, -0.25, 0.13, 2.4, 2.4],
    [0.82, 0.077, -0.2, 0.122, 2.5, 2.5],
    [0.91, 0.045, -0.188, 0.115, 2.5, 2.5],
    [0.975, -0.004, -0.172, 0.09, 2.3, 2.3],
    [1.015, -0.062, -0.142, 0.052, 2, 2],
  ],
  goat: [
    [-0.08, 0.01, -0.15, 0.09],
    [0.02, 0.082, -0.25, 0.145, 2.2],
    [0.12, 0.118, -0.34, 0.17, 2.2],
    [0.24, 0.125, -0.37, 0.183, 2.3, 2.1],
    [0.36, 0.095, -0.352, 0.18, 2.4, 2.1],
    [0.47, 0.068, -0.318, 0.155, 2.5, 2.2],
    [0.58, 0.05, -0.275, 0.132, 2.5, 2.3],
    [0.7, 0.047, -0.228, 0.117, 2.5, 2.4],
    [0.82, 0.05, -0.186, 0.111, 2.5, 2.5],
    [0.91, 0.037, -0.172, 0.104, 2.5, 2.5],
    [0.975, -0.005, -0.156, 0.08, 2.3, 2.3],
    [1.012, -0.056, -0.128, 0.045, 2, 2],
  ],
  deer: [
    [-0.08, 0.02, -0.16, 0.1],
    [0.02, 0.085, -0.265, 0.155, 2.2],
    [0.12, 0.118, -0.355, 0.18, 2.3],
    [0.24, 0.12, -0.39, 0.19, 2.4, 2.1],
    [0.36, 0.106, -0.375, 0.186, 2.4, 2.1],
    [0.47, 0.095, -0.34, 0.164, 2.4, 2.2],
    [0.58, 0.089, -0.296, 0.146, 2.4, 2.3],
    [0.7, 0.086, -0.254, 0.138, 2.4, 2.4],
    [0.81, 0.084, -0.224, 0.138, 2.6, 2.6],
    [0.9, 0.074, -0.208, 0.138, 2.7, 2.7],
    [0.965, 0.042, -0.19, 0.12, 2.5, 2.5],
    [1.008, -0.018, -0.158, 0.078, 2.1, 2.1],
  ],
};

// The lower jaw, which the lips close over: narrower than the muzzle and set a little back from its end.
const JAWS = {
  sheep: [
    [0.5, -0.16, -0.362, 0.125],
    [0.6, -0.15, -0.335, 0.119],
    [0.7, -0.14, -0.312, 0.112],
    [0.82, -0.138, -0.284, 0.1],
    [0.9, -0.14, -0.264, 0.087],
    [0.955, -0.145, -0.244, 0.062],
    [0.985, -0.155, -0.216, 0.032],
  ],
  goat: [
    [0.5, -0.145, -0.335, 0.112],
    [0.6, -0.135, -0.305, 0.106],
    [0.7, -0.122, -0.286, 0.1],
    [0.82, -0.12, -0.26, 0.089],
    [0.9, -0.122, -0.242, 0.078],
    [0.955, -0.128, -0.224, 0.056],
    [0.985, -0.138, -0.2, 0.03],
  ],
  deer: [
    [0.5, -0.15, -0.342, 0.115],
    [0.6, -0.14, -0.31, 0.11],
    [0.7, -0.14, -0.302, 0.112],
    [0.82, -0.145, -0.28, 0.108],
    [0.9, -0.148, -0.266, 0.098],
    [0.95, -0.154, -0.248, 0.074],
    [0.98, -0.164, -0.224, 0.042],
  ],
};

// Each head against a sheep's: how broad it is, and how deep from the face to the jaw.
const SHARES = { sheep: [1, 1], goat: [0.92, 0.9], deer: [1.06, 0.94] };

/**
 * The parts of a sheep's, a goat's or a deer's head.
 * @param {{ kind: string, face?: string }} build A build with such a head (`CATTLE_BUILDS` of cattle-breeds.js).
 * @returns {object[]} Parts of a field (`createCreatureField`), laid out in the head's own lengths: across, out from the face line, along from the poll.
 */
function caprineSkull(build) {
  const marks = headMarks(build),
    [eye, eyeOut, eyeAlong] = marks.eye,
    [nostril, nostrilOut, nostrilAlong] = marks.nostril,
    kind = headKind(build),
    sheep = kind === 'sheep',
    [broad, deep] = SHARES[kind];
  return [
    { loft: OUTLINES[kind], k: 0.07, bone: [HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, LIP, LIP, LIP, LIP] },
    // the rim of bone that stands out over the eye and behind it
    {
      muscle: [
        [eye - 0.066, eyeOut + 0.046, eyeAlong - 0.14, 0.044],
        [eye - 0.032, eyeOut + (sheep ? 0.04 : 0.032), eyeAlong - 0.02, 0.044],
        [eye - 0.05, eyeOut + (sheep ? 0.02 : -0.028), eyeAlong + 0.12, 0.034],
      ],
      k: 0.1,
      bone: HEAD,
    },
    // the cheek bone under the eye, which runs down to a knob at the middle of the face
    {
      muscle: [
        [eye - 0.028, eyeOut - 0.085, eyeAlong - 0.12, 0.04],
        [eye - 0.026, eyeOut - 0.1, eyeAlong + 0.03, 0.045],
        [eye - 0.054, eyeOut - 0.125, eyeAlong + 0.17, 0.038],
        [0.084 * broad, -0.1, 0.68, 0.026],
      ],
      k: 0.09,
      bone: HEAD,
    },
    // the round flat cheek over the angle of the jaw, and the bar of the jaw from there to the chin
    { ball: [0.106 * broad, -0.22 * deep, 0.25], r: [0.07, 0.14, 0.15], turn: 0.3, k: 0.08, bone: HEAD },
    {
      muscle: [
        [0.095 * broad, -0.34 * deep, 0.2, 0.036],
        [0.078 * broad, -0.305 * deep, 0.38, 0.036],
        [0.056 * broad, -0.236 * deep, 0.6, 0.032],
      ],
      k: 0.06,
      bone: [HEAD, JAW, JAW],
    },
    { loft: JAWS[kind], k: 0.026, bone: JAW },
    // the soft hollow of the face between the cheek and the nose, and the tear pit before the eye
    { swell: [0.125 * broad, -0.13, 0.6], r: [0.07, 0.085, 0.13], by: -0.007 },
    { swell: [eye - 0.03, eyeOut - 0.012, eyeAlong + 0.115], r: [0.034, 0.028, 0.05], by: -0.005 },
    eyeSocket(marks),
    // the full upper lip either side of its cleft
    { ball: [0.052 * broad, -0.112 * deep, 0.91], r: [0.052, 0.05, 0.09], turn: -0.12, k: 0.035, bone: LIP },
    { ball: [0, -0.06, 0.955], r: [0.056, 0.05, 0.05], k: 0.045, bone: LIP },
    // each nostril is a comma: open below, drawn out to a slit up the side, with a soft wing over it
    { ball: [nostril + 0.026, nostrilOut + 0.026, nostrilAlong - 0.03], r: [0.018, 0.02, 0.036], turn: -0.6, k: 0.02, bone: LIP },
    { ball: [nostril, nostrilOut, nostrilAlong + 0.014], r: [0.013, 0.021, 0.022], turn: -0.7, cut: true, k: 0.008 },
    { ball: [nostril + 0.022, nostrilOut + 0.012, nostrilAlong - 0.012], r: [0.014, 0.0085, 0.032], turn: -0.75, cut: true, k: 0.008 },
    // the cleft from the nose down through the upper lip
    {
      muscle: [
        [0, nostrilOut - 0.005, 1.012, 0.006],
        [0, -0.108 * deep, 1.018, 0.0085],
        [0, -0.15 * deep, 1.0, 0.0105],
      ],
      cut: true,
      k: 0.016,
    },
  ];
}

export { caprineSkull };
