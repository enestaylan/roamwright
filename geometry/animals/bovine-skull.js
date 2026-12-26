/**
 * The heads of cattle and bison as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the
 * face, down along it. A broad flat brow between the eyes, a long straight face that narrows under them, a deep jaw, and the wide wet muzzle.
 *
 * @level part
 * @module
 */

import { BONE } from '../../motion/animals/quadruped-rig.js';
import { eyeSocket, headMarks } from './cattle-head-marks.js';

const { head: HEAD, jaw: JAW, lip: LIP } = BONE;

// The outline of the head at places along it: [along, height of the face, depth of the jaw, half-breadth, squareness above, squareness below].
const OUTLINE = [
  [-0.05, 0.0, -0.16, 0.115, 2.4, 2],
  [0.0, 0.045, -0.26, 0.16, 2.8, 2],
  [0.09, 0.066, -0.345, 0.182, 3, 2.1],
  [0.2, 0.072, -0.39, 0.192, 3, 2.2],
  [0.32, 0.07, -0.388, 0.192, 3, 2.2],
  [0.44, 0.062, -0.345, 0.17, 2.8, 2.3],
  [0.56, 0.054, -0.288, 0.14, 2.6, 2.3],
  [0.69, 0.05, -0.245, 0.122, 2.5, 2.4],
  [0.81, 0.046, -0.228, 0.127, 2.5, 2.4],
  [0.9, 0.032, -0.218, 0.137, 2.6, 2.5],
  [0.97, 0.002, -0.2, 0.128, 2.5, 2.4],
  [1.015, -0.045, -0.165, 0.09, 2.3, 2.2],
];

/**
 * The parts of an ox's or a bison's head.
 * @param {{ kind: string }} build A build of the kind `cattle` or `bison` (`CATTLE_BUILDS` of cattle-breeds.js).
 * @returns {object[]} Parts of a field (`createCreatureField`), laid out in the head's own lengths: across, out from the face line, along from the poll.
 */
function bovineSkull(build) {
  const marks = headMarks(build),
    [eye, eyeOut, eyeAlong] = marks.eye,
    [nostril, nostrilOut, nostrilAlong] = marks.nostril,
    lipLine = marks.mouth[0],
    bison = build.kind === 'bison',
    broad = bison ? 1.24 : 1, // a bison's brow and cheeks against an ox's
    deep = bison ? 1.08 : 1; // and its jaw
  return [
    {
      loft: OUTLINE.map(([along, top, low, half, above, below]) => [
        along,
        top,
        low * deep,
        half * (along < 0.6 ? broad : 1 + 0.25 * (broad - 1)),
        above,
        below,
      ]),
      k: 0.07,
      bone: [HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, LIP, LIP, LIP, LIP],
    },
    // the ridge of the poll between the horns, and the brow over each eye
    {
      muscle: [
        [0, 0.03, 0.0, 0.056],
        [0.1 * broad, 0.018, 0.01, 0.052],
        [0.155 * broad, -0.012, 0.03, 0.042],
      ],
      k: 0.05,
      bone: HEAD,
    },
    {
      muscle: [
        [0.125 * broad, 0.026, 0.24, 0.042],
        [eye - 0.02, eyeOut + 0.038, eyeAlong - 0.02, 0.036],
        [eye - 0.045, eyeOut + 0.012, eyeAlong + 0.12, 0.02],
      ],
      k: 0.08,
      bone: HEAD,
    },
    // the cheek bone running down from the eye, the round flat of the jaw, and the bar of it to the chin
    {
      muscle: [
        [0.16 * broad, -0.06, 0.29, 0.032],
        [0.158 * broad, -0.062, 0.45, 0.034],
        [0.126, -0.066, 0.58, 0.026],
        [0.102, -0.07, 0.7, 0.015],
      ],
      k: 0.05,
      bone: HEAD,
    },
    { ball: [0.104 * broad, -0.24 * deep, 0.24], r: [0.07, 0.15, 0.15], turn: 0.25, k: 0.045, bone: HEAD },
    {
      muscle: [
        [0.095 * broad, -0.352 * deep, 0.23, 0.036],
        [0.078, -0.312 * deep, 0.42, 0.035],
        [0.055, -0.25, 0.62, 0.032],
        [0.042, -0.21, 0.82, 0.032],
      ],
      k: 0.05,
      bone: [HEAD, JAW, JAW, JAW],
    },
    { swell: [0.142 * broad, -0.17, 0.55], r: [0.07, 0.085, 0.12], by: -0.014 },
    // the veins and folds of the face below the eye
    { swell: [eye - 0.02, eyeOut - 0.05, eyeAlong + 0.1], r: [0.045, 0.02, 0.07], by: -0.005 },
    eyeSocket(marks),
    // the muzzle: broad and square, the nostrils set wide and slanting, the lips under them and the chin
    { ball: [0.08, -0.02, 0.945], r: [0.06, 0.062, 0.064], turn: 0.1, k: 0.045, bone: LIP },
    { ball: [0, -0.055, 0.965], r: [0.09, 0.062, 0.054], k: 0.04, bone: LIP },
    { ball: [0.085, -0.12, 0.92], r: [0.052, 0.048, 0.085], turn: -0.1, k: 0.04, bone: LIP },
    { ball: [0, -0.21, 0.9], r: [0.09, 0.042, 0.088], turn: -0.12, k: 0.03, bone: JAW },
    { ball: [nostril + 0.016, nostrilOut - 0.003, nostrilAlong + 0.012], r: [0.031, 0.0215, 0.03], turn: -0.5, cut: true, k: 0.012 },
    { ball: [nostril + 0.038, nostrilOut + 0.006, nostrilAlong - 0.024], r: [0.02, 0.012, 0.028], turn: -0.5, cut: true, k: 0.012 },
    {
      muscle: [
        [0, lipLine - 0.002, 1.04, 0.0085],
        [0.072, lipLine - 0.002, 1.0, 0.0085],
        [0.122, lipLine, 0.91, 0.008],
        [0.136, lipLine + 0.012, 0.8, 0.0075],
        [0.13, lipLine + 0.026, 0.7, 0.006],
      ],
      cut: true,
      k: 0.012,
    },
  ];
}

export { bovineSkull };
