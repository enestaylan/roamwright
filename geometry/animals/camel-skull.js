/**
 * A camel's head as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the face, down
 * along it. The brow is high and broad with a heavy shelf of bone over the eye, the face falls from it to a narrower nose, and the muzzle swells again into
 * the split upper lip, which hangs over the loose lower one.
 *
 * @level part
 * @module
 */

import { BONE } from '../../motion/animals/quadruped-rig.js';
import { eyeSocket, headMarks } from './cattle-head-marks.js';

const { head: HEAD, jaw: JAW, lip: LIP } = BONE;

// The outline of the head at places along it: [along, height of the face, depth of the jaw, half-breadth, squareness above, squareness below].
const OUTLINE = [
  [-0.1, -0.01, -0.15, 0.08],
  [0.0, 0.06, -0.25, 0.125, 2.1],
  [0.1, 0.098, -0.318, 0.155, 2.2],
  [0.21, 0.112, -0.342, 0.168, 2.3, 2.1],
  [0.32, 0.104, -0.336, 0.164, 2.4, 2.1],
  [0.43, 0.082, -0.302, 0.14, 2.4, 2.2],
  [0.55, 0.062, -0.262, 0.114, 2.3, 2.3],
  [0.67, 0.056, -0.222, 0.102, 2.2, 2.4],
  [0.79, 0.056, -0.186, 0.108, 2.2, 2.4],
  [0.89, 0.042, -0.18, 0.114, 2.2, 2.3],
  [0.965, -0.004, -0.172, 0.096, 2.1, 2.2],
  [1.01, -0.06, -0.15, 0.052, 2, 2],
];

// The lower jaw, with its loose lip that hangs a little from the upper.
const LOWER_JAW = [
  [0.52, -0.15, -0.274, 0.088],
  [0.66, -0.145, -0.25, 0.078],
  [0.8, -0.14, -0.24, 0.074],
  [0.89, -0.14, -0.242, 0.07],
  [0.95, -0.148, -0.238, 0.056],
  [0.985, -0.165, -0.222, 0.028],
];

/**
 * The parts of a camel's head.
 * @param {{ kind: string }} build A build of the kind `camel` (`CATTLE_BUILDS` of cattle-breeds.js).
 * @returns {object[]} Parts of a field (`createCreatureField`), laid out in the head's own lengths: across, out from the face line, along from the poll.
 */
function camelSkull(build) {
  const marks = headMarks(build),
    [eye, eyeOut, eyeAlong] = marks.eye,
    [nostril, nostrilOut, nostrilAlong] = marks.nostril;
  return [
    { loft: OUTLINE, k: 0.07, bone: [HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, HEAD, LIP, LIP, LIP, LIP] },
    // the shelf of bone over the eye, the cheek bone under it
    {
      muscle: [
        [eye - 0.06, eyeOut + 0.05, eyeAlong - 0.16, 0.036],
        [eye - 0.012, eyeOut + 0.056, eyeAlong - 0.02, 0.036],
        [eye - 0.034, eyeOut + 0.034, eyeAlong + 0.1, 0.028],
      ],
      k: 0.07,
      bone: HEAD,
    },
    {
      muscle: [
        [eye - 0.036, -0.06, 0.22, 0.042],
        [eye - 0.036, -0.065, 0.42, 0.042],
        [0.092, -0.07, 0.6, 0.03],
      ],
      k: 0.09,
      bone: HEAD,
    },
    // the round flat cheek over the angle of the jaw, and the bar of the jaw to the lower lip
    { ball: [0.09, -0.19, 0.22], r: [0.06, 0.125, 0.14], turn: 0.25, k: 0.07, bone: HEAD },
    {
      muscle: [
        [0.08, -0.295, 0.18, 0.032],
        [0.068, -0.27, 0.38, 0.031],
        [0.052, -0.226, 0.58, 0.028],
      ],
      k: 0.05,
      bone: [HEAD, JAW, JAW],
    },
    { loft: LOWER_JAW, k: 0.022, bone: JAW },
    { swell: [0.115, -0.12, 0.54], r: [0.065, 0.075, 0.11], by: -0.007 },
    eyeSocket(marks),
    // the swollen halves of the split upper lip, hanging over the lower
    { ball: [0.052, -0.03, 0.89], r: [0.056, 0.056, 0.08], k: 0.045, bone: LIP },
    { ball: [0.048, -0.1, 0.955], r: [0.05, 0.068, 0.05], turn: 0.2, k: 0.024, bone: LIP },
    // the nostrils, slanting slits that shut against the sand, each under a soft fold
    { ball: [nostril + 0.014, nostrilOut + 0.018, nostrilAlong - 0.004], r: [0.022, 0.016, 0.05], turn: -0.45, k: 0.02, bone: LIP },
    { ball: [nostril + 0.012, nostrilOut, nostrilAlong + 0.004], r: [0.02, 0.0085, 0.046], turn: -0.5, cut: true, k: 0.01 },
    // the cleft from between the nostrils down through the lip
    {
      muscle: [
        [0, nostrilOut - 0.03, 0.985, 0.008],
        [0, -0.09, 1.015, 0.012],
        [0, -0.16, 1.01, 0.015],
      ],
      cut: true,
      k: 0.022,
    },
  ];
}

export { camelSkull };
