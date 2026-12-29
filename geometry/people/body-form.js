/**
 * The body every person's is made from: a grown man's and a grown woman's bones and muscles as one field of parts
 * (creature-field.js), standing, with the arms held out from the sides so that the arm and the ribs are apart; and the plain
 * forms a loose garment is cut on, the same body with its legs closed into one (a skirt, a robe), with legs that go on straight to the ground (trousers), with a trunk that
 * falls straight from the breast to the ground (a shirt, a coat), and a bell from the neck over
 * the shoulders and arms to the ground (a cloak).
 *
 * Metres, for a person 1.8 m tall: x to the side, y up from the soles, z forward. Only the side x > 0 is given. The joints are
 * where every figure's are (geometry/bodies/figure-bones.js).
 *
 * @level part
 * @module
 */
import { createCreatureField } from '../bodies/creature-field.js';
import { lerp } from '../../math/numbers/scalar.js';
import { SHOULDERS } from '../bodies/figure-bones.js';
import { MIDDLING, neckParts } from './neck-form.js';

/** How far out from the side the arms of the sculpted body are held (radians). */
const ARM_OUT = 0.7;
/** Half the way between the shoulders' joints, and between the hips', of a man and of a woman of middling breadth. */
const SHOULDER_AT = [0.166, 0.147],
  HIP_AT = [0.094, 0.092];

const [SIN, COS] = [Math.sin(ARM_OUT), Math.cos(ARM_OUT)];

// The place `s` down an arm, `out` from its line away from the body, `fore` before it.
const onArm = (fem, s, out = 0, fore = 0) => [SHOULDER_AT[fem] + SIN * s + COS * out, SHOULDERS - COS * s + SIN * out, fore];
const armMuscle = (fem, rows, k) => ({ muscle: rows.map(([s, out, fore, r]) => [...onArm(fem, s, out, fore), r]), k });
const armBall = (fem, s, out, fore, r, k) => ({ ball: onArm(fem, s, out, fore), r, roll: ARM_OUT, k });

// The trunk, from inside the neck (neck-form.js) down to the fork: height, how far forward its middle is, how far before and behind that it reaches, half
// its breadth. A man's, then a woman's.
const TRUNK = [
    [
      [1.52, -0.04, 0.03, 0.034, 0.03],
      [1.49, -0.036, 0.046, 0.056, 0.048],
      [1.455, -0.022, 0.072, 0.09, 0.094],
      [1.41, -0.012, 0.094, 0.1, 0.128],
      [1.34, -0.004, 0.11, 0.107, 0.144],
      [1.27, 0, 0.112, 0.1, 0.145],
      [1.19, 0.004, 0.104, 0.09, 0.138],
      [1.11, 0.006, 0.097, 0.082, 0.134],
      [1.04, 0.002, 0.098, 0.09, 0.142],
      [0.97, -0.004, 0.097, 0.106, 0.152],
      [0.9, -0.008, 0.09, 0.113, 0.161],
      [0.85, -0.01, 0.062, 0.084, 0.135],
    ],
    [
      [1.52, -0.04, 0.026, 0.03, 0.026],
      [1.49, -0.036, 0.041, 0.052, 0.042],
      [1.455, -0.022, 0.063, 0.082, 0.082],
      [1.41, -0.012, 0.083, 0.091, 0.112],
      [1.34, -0.004, 0.094, 0.09, 0.126],
      [1.27, 0, 0.095, 0.086, 0.127],
      [1.19, 0.006, 0.088, 0.076, 0.117],
      [1.11, 0.01, 0.086, 0.07, 0.114],
      [1.04, 0.004, 0.096, 0.086, 0.141],
      [0.97, -0.004, 0.098, 0.108, 0.165],
      [0.9, -0.008, 0.09, 0.118, 0.178],
      [0.85, -0.01, 0.062, 0.088, 0.15],
    ],
  ],
  // A leg, from the hip down to the ankle: height, how far forward its middle is, before and behind, half its breadth, how far in
  // from the joint's line
  LEG = [
    [
      [1.02, -0.004, 0.05, 0.05, 0.04, 0.02],
      [0.93, -0.004, 0.084, 0.086, 0.082, 0.002],
      [0.84, 0, 0.084, 0.084, 0.083, 0.004],
      [0.74, 0.004, 0.081, 0.076, 0.077, 0.004],
      [0.63, 0.004, 0.069, 0.066, 0.065, 0.002],
      [0.53, 0.004, 0.056, 0.055, 0.053, 0],
      [0.475, 0.006, 0.054, 0.05, 0.051, 0],
      [0.42, 0, 0.047, 0.054, 0.049, 0],
      [0.35, -0.008, 0.043, 0.06, 0.053, 0],
      [0.27, -0.008, 0.038, 0.05, 0.045, 0],
      [0.18, -0.006, 0.033, 0.035, 0.034, 0],
      [0.1, -0.006, 0.036, 0.034, 0.031, 0],
    ],
    [
      [1.02, -0.004, 0.05, 0.05, 0.04, 0.02],
      [0.93, -0.004, 0.084, 0.09, 0.086, 0.002],
      [0.84, 0, 0.084, 0.086, 0.088, 0.004],
      [0.74, 0.004, 0.079, 0.076, 0.079, 0.004],
      [0.63, 0.004, 0.066, 0.064, 0.065, 0.002],
      [0.53, 0.004, 0.053, 0.052, 0.051, 0],
      [0.475, 0.006, 0.051, 0.048, 0.049, 0],
      [0.42, 0, 0.044, 0.051, 0.046, 0],
      [0.35, -0.008, 0.041, 0.056, 0.049, 0],
      [0.27, -0.008, 0.036, 0.046, 0.041, 0],
      [0.18, -0.006, 0.031, 0.033, 0.031, 0],
      [0.1, -0.006, 0.034, 0.032, 0.029, 0],
    ],
  ],
  // the legs closed into one, under the hips
  CLOSED = [
    [0.96, -0.004, 0.1, 0.112, 0.166],
    [0.88, -0.006, 0.108, 0.126, 0.178],
    [0.7, -0.004, 0.122, 0.132, 0.19],
    [0.45, -0.004, 0.136, 0.146, 0.204],
    [0.2, -0.004, 0.15, 0.162, 0.22],
    [-0.04, -0.004, 0.164, 0.178, 0.236],
  ],
  // a bell over the shoulders and the arms that hang
  BELL = [
    [1.545, -0.036, 0.05, 0.05, 0.056],
    [1.515, -0.034, 0.07, 0.072, 0.09],
    [1.485, -0.03, 0.096, 0.1, 0.16],
    [1.45, -0.022, 0.118, 0.125, 0.225],
    [1.39, -0.014, 0.136, 0.142, 0.282],
    [1.25, -0.01, 0.152, 0.156, 0.326],
    [1, -0.01, 0.168, 0.174, 0.36],
    [0.6, -0.012, 0.186, 0.198, 0.375],
    [0.2, -0.014, 0.2, 0.22, 0.39],
    [-0.06, -0.016, 0.21, 0.234, 0.4],
  ];

// A leg in trousers that fall straight over a shoe: the thigh's own round, then as wide as the knee needs all the way to the ground.
const STRAIGHT = LEG.map(rows => [
  ...rows.slice(0, 3),
  [0.74, 0.003, 0.083, 0.082, 0.081, 0.003],
  [0.63, 0.002, 0.077, 0.077, 0.073, 0.001],
  [0.53, 0, 0.071, 0.071, 0.067, 0],
  [0.42, -0.003, 0.066, 0.068, 0.063, 0],
  [0.3, -0.003, 0.063, 0.066, 0.061, 0],
  [0.18, -0.002, 0.062, 0.065, 0.06, 0],
  [0.1, 0, 0.064, 0.065, 0.061, 0],
  [-0.02, 0.002, 0.066, 0.066, 0.063, 0],
]);

// A trunk as a shirt or a coat falls round it: from the breast and the shoulder blades straight down past the waist to the seat.
const FALLEN = [
  [
    [1.36, -0.006, 0.098, 0.1, 0.136],
    [1.3, -0.002, 0.112, 0.108, 0.152],
    [1.19, 0, 0.114, 0.111, 0.158],
    [1.11, 0, 0.112, 0.112, 0.16],
    [1.04, -0.001, 0.107, 0.113, 0.161],
    [0.97, -0.003, 0.103, 0.116, 0.164],
    [0.88, -0.005, 0.103, 0.119, 0.168],
    [0.7, -0.004, 0.112, 0.124, 0.182],
    [0.45, -0.004, 0.122, 0.134, 0.192],
    [0.2, -0.004, 0.134, 0.146, 0.204],
    [-0.04, -0.004, 0.146, 0.158, 0.216],
  ],
  [
    [1.36, -0.006, 0.086, 0.088, 0.118],
    [1.3, -0.002, 0.118, 0.096, 0.13],
    [1.26, 0, 0.13, 0.1, 0.136],
    [1.19, 0, 0.128, 0.102, 0.14],
    [1.11, 0, 0.122, 0.105, 0.145],
    [1.04, -0.001, 0.116, 0.11, 0.154],
    [0.97, -0.003, 0.11, 0.118, 0.169],
    [0.88, -0.005, 0.108, 0.126, 0.182],
    [0.7, -0.004, 0.116, 0.13, 0.19],
    [0.45, -0.004, 0.128, 0.14, 0.2],
    [0.2, -0.004, 0.14, 0.152, 0.212],
    [-0.04, -0.004, 0.152, 0.164, 0.224],
  ],
];

const lofted = (rows, x = 0, square = 2.3) =>
  rows.map(([y, z, fore, back, half, inner = 0]) => [y, z, fore, back, half, square, square, x && x - inner]);

// What lies on the trunk: the breast, the muscles of the back, the shoulder blades, the collarbones, and the neck.
function onTrunk(fem, neck) {
  const scale = SHOULDER_AT[fem] / SHOULDER_AT[0],
    chest = fem
      ? [
          { ball: [0.068, 1.272, 0.079], r: [0.058, 0.06, 0.054], k: 0.035 },
          { ball: [0.07, 1.33, 0.066], r: [0.06, 0.06, 0.035], k: 0.05 },
        ]
      : [
          { ball: [0.076, 1.335, 0.074], r: [0.086, 0.062, 0.028], tilt: -0.12, k: 0.055 },
          { ball: [0.045, 1.13, 0.082], r: [0.034, 0.1, 0.026], k: 0.03 },
        ];
  return [
    ...chest,
    { ball: [0.114 * scale, 1.275, -0.042], r: [0.042 * scale, 0.115, 0.058], k: 0.04 }, // the broad muscle down the side of the back
    { ball: [0.084 * scale, 1.37, -0.086], r: [0.054 * scale, 0.08, 0.026], tilt: 0.12, k: 0.035 },
    { ball: [0, 1.17, -0.108], r: [0.011, 0.19, 0.022], k: 0.03, cut: true }, // the furrow of the spine
    {
      muscle: [
        [0.014, 1.456, 0.04, 0.01],
        [0.06 * scale, 1.464, 0.04, 0.009],
        [0.12 * scale, 1.46, 0.014, 0.009],
        [0.165 * scale, 1.444, -0.01, 0.01],
      ],
      k: 0.034,
    },
    ...neckParts(neck, scale),
  ];
}

function arm(fem) {
  const k = fem ? 0.84 : 1;
  return [
    armMuscle(
      fem,
      [
        [0.0, -0.008, 0, 0.031 * k],
        [0.12, 0, 0, 0.04 * k],
        [0.24, 0, -0.002, 0.037 * k],
        [0.33, 0, -0.004, 0.0345 * k],
        [0.39, 0.002, 0, 0.0365 * k],
        [0.47, 0, 0, 0.0325 * k],
        [0.55, 0, 0, 0.0255 * k],
      ],
      0.05,
    ),
    ...(fem
      ? [armBall(fem, 0.056, 0.008, 0, [0.031, 0.085, 0.04], 0.04)]
      : [
          armBall(fem, 0.07, 0.008, 0.002, [0.036, 0.1, 0.048], 0.045), // the round of the shoulder
          armBall(fem, 0.2, 0.004, 0.02, [0.034, 0.085, 0.03], 0.03), // before and behind the upper arm
          armBall(fem, 0.17, 0.006, -0.022, [0.036, 0.1, 0.03], 0.03),
          armBall(fem, 0.4, 0.014, 0.01, [0.027, 0.075, 0.03], 0.03), // the forearm's swell under the elbow
        ]),
    // the wrist, flatter than it is broad
    armMuscle(
      fem,
      [
        [0.48, 0, 0.007, 0.026 * k],
        [0.56, 0, 0.008, 0.021 * k],
        [0.61, 0, 0.008, 0.0195 * k],
        [0.66, 0, 0.009, 0.0195 * k],
      ],
      0.02,
    ),
    armMuscle(
      fem,
      [
        [0.48, 0, -0.007, 0.026 * k],
        [0.56, 0, -0.008, 0.021 * k],
        [0.61, 0, -0.008, 0.0195 * k],
        [0.66, 0, -0.009, 0.0195 * k],
      ],
      0.012,
    ),
  ];
}

// A leg, with the seat above it.
function shank(fem, rows) {
  const x = HIP_AT[fem];
  return [
    { loft: lofted(rows[fem], x, 2.1), k: 0.05 },
    { ball: [0.074, 0.92, -0.066], r: [0.086, 0.088, fem ? 0.078 : 0.066], k: 0.045 },
    { ball: [x, 0.49, 0.046], r: [0.03, 0.036, 0.024], k: 0.03 }, // the kneecap
  ];
}
function foot(x) {
  return [
    {
      muscle: [
        [x, 0.036, -0.044, 0.034],
        [x, 0.05, 0.004, 0.038],
        [x + 0.003, 0.046, 0.056, 0.036],
        [x + 0.007, 0.032, 0.11, 0.036],
        [x + 0.008, 0.024, 0.155, 0.031],
        [x + 0.004, 0.018, 0.192, 0.02],
      ],
      k: 0.03,
    },
    {
      muscle: [
        [x - 0.012, 0.03, 0.08, 0.026],
        [x - 0.012, 0.022, 0.15, 0.025],
        [x - 0.01, 0.018, 0.195, 0.017],
      ],
      k: 0.02,
    },
    {
      muscle: [
        [x, 0.13, 0.004, 0.034],
        [x, 0.082, 0.032, 0.034],
        [x + 0.002, 0.054, 0.08, 0.026],
      ],
      k: 0.03,
    },
  ];
}

const trunk = (fem, neck) => [{ loft: lofted(TRUNK[fem]) }, ...onTrunk(fem, neck)],
  body = fem => [...trunk(fem, MIDDLING[fem]), ...arm(fem)];
const MAKERS = {
  body: fem => [...body(fem), ...shank(fem, LEG), ...foot(HIP_AT[fem])],
  legs: fem => [...body(fem), ...shank(fem, STRAIGHT)],
  gown: fem => [...body(fem), { loft: lofted(CLOSED.map(r => [r[0], r[1], r[2], r[3], r[4] * (fem ? 1.04 : 1)])), k: 0.05 }],
  straight: fem => [...body(fem), { loft: lofted(FALLEN[fem]), k: 0.02 }],
  bell: fem => [
    {
      loft: lofted(
        BELL.map(r => [r[0], r[1], r[2], r[3], r[4] * lerp(1, 0.93, fem)]),
        0,
        2.2,
      ),
    },
  ],
};
const made = {};

/**
 * The field of a form, made once.
 * @param {'body'|'legs'|'gown'|'straight'|'bell'} form
 * @param {0|1} fem - A woman's.
 * @returns {object} createCreatureField's.
 */
function bodyForm(form, fem) {
  return (made[form + fem] ??= createCreatureField(MAKERS[form](fem)));
}

/**
 * The field of a trunk with somebody's own neck, without arms and legs: what the neck's skin is measured on (neck-shape.js).
 * @param {0|1} fem - A woman's.
 * @param {import('./neck-form.js').NeckNumbers} neck - The neck.
 * @returns {object} createCreatureField's.
 */
const neckField = (fem, neck) => createCreatureField(trunk(fem, neck));

/** Whether what is cut on a form goes round each leg for itself. */
const hasLegs = form => form === 'body' || form === 'legs';

export { ARM_OUT, HIP_AT, SHOULDER_AT, bodyForm, hasLegs, neckField };
