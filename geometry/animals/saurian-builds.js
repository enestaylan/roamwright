/**
 * Saurians to begin from: a head, a big theropod as one is reconstructed (a long tail level behind it, short arms, a heavy skull), and one with wings
 * of skin for its forelimbs. A world's own are rows of the same numbers, or these with some of them changed.
 *
 * ```js
 * const small = { ...THEROPOD, hip: 0.8 }; // as high at the hip as a child
 * const shape = geometryOf(saurianAtOnce(small, { level: REMOTE }));
 * ```
 *
 * @level part
 * @need a theropod or a winged reptile to make a beast of my own from
 * @module
 */
import { reshapeHead } from './saurian-head.js';

/** A broad, flat, heavy skull, its eyes ahead under ridges of brow, its lips drawn over its gums and its fangs hanging out from under them. `reshapeHead` makes others of it. */
const SAURIAN_HEAD = {
  long: 0.43,
  slope: 0.2,
  gape: 0.34,
  hinge: [0, -0.15, 0.13],
  lipFrom: 2,
  crown: [
    [-0.08, 0.08, -0.16, 0.16, 2.2, 2.2],
    [0.03, 0.15, -0.22, 0.27, 2.4, 2.3],
    [0.16, 0.185, -0.22, 0.335, 2.6, 2.4],
    [0.3, 0.19, -0.19, 0.325, 2.7, 2.4],
    [0.43, 0.175, -0.16, 0.265, 2.6, 2.3],
    [0.55, 0.135, -0.135, 0.215, 2.4, 2.3],
    [0.69, 0.11, -0.115, 0.19, 2.4, 2.3],
    [0.83, 0.1, -0.1, 0.18, 2.4, 2.3],
    [0.93, 0.075, -0.085, 0.15, 2.2, 2.2],
    [0.985, 0.03, -0.055, 0.085],
  ],
  flesh: [
    // the flare of the cheekbone, from the hinge to below the eye
    [
      [0.29, -0.06, 0.12, 0.09],
      [0.325, -0.04, 0.27, 0.075],
      [0.27, -0.02, 0.41, 0.055],
      [0.205, -0.03, 0.55, 0.04],
    ],
    // the shelf of the brow
    [
      [0.17, 0.17, 0.3, 0.045],
      [0.215, 0.165, 0.42, 0.045],
      [0.18, 0.135, 0.535, 0.035],
    ],
    // the ridge down either side of the snout
    [
      [0.13, 0.115, 0.56, 0.032],
      [0.105, 0.105, 0.74, 0.026],
      [0.08, 0.085, 0.89, 0.026],
    ],
    // the muscle that shuts the jaw
    [
      [0.25, -0.16, 0.05, 0.09],
      [0.265, -0.2, 0.17, 0.09],
      [0.235, -0.24, 0.3, 0.06],
    ],
  ],
  thick: [0.06, 0.05, 0.045, 0.09],
  hollows: [
    [0.21, 0.06, 0.6, 0.08, 0.05, 0.13, 0.018],
    [0, 0.17, 0.34, 0.07, 0.07, 0.14, 0.02],
    [0.27, 0.12, 0.19, 0.09, 0.07, 0.1, 0.022],
  ],
  lip: [
    [0.045, -0.075, 0.985, 0.026],
    [0.13, -0.095, 0.935, 0.03],
    [0.172, -0.11, 0.83, 0.029],
    [0.18, -0.095, 0.71, 0.027],
    [0.205, -0.125, 0.57, 0.03],
    [0.238, -0.125, 0.43, 0.03],
    [0.27, -0.17, 0.28, 0.034],
  ],
  palate: [
    [0, -0.12, 0.92, 0.04],
    [0.05, -0.135, 0.8, 0.085],
    [0.06, -0.145, 0.62, 0.1],
    [0.07, -0.16, 0.44, 0.1],
    [0.05, -0.17, 0.27, 0.07],
  ],
  jaw: [
    [0.06, -0.14, -0.31, 0.2],
    [0.2, -0.17, -0.34, 0.255],
    [0.36, -0.16, -0.3, 0.235],
    [0.52, -0.145, -0.265, 0.2],
    [0.7, -0.13, -0.235, 0.17],
    [0.84, -0.125, -0.22, 0.158],
    [0.93, -0.13, -0.205, 0.125],
    [0.97, -0.145, -0.18, 0.06],
  ],
  floor: [
    [0, -0.12, 0.88, 0.04],
    [0.04, -0.12, 0.74, 0.07],
    [0.05, -0.13, 0.54, 0.085],
    [0.04, -0.14, 0.34, 0.07],
  ],
  tongue: [
    [0, -0.18, 0.78, 0.03],
    [0, -0.175, 0.62, 0.05],
    [0, -0.18, 0.38, 0.06],
  ],
  throat: [
    [0, -0.24, 0.6, 0.06],
    [0, -0.29, 0.36, 0.11],
    [0, -0.34, 0.02, 0.17],
  ],
  nose: {
    at: [0, 0.035, 0.945],
    r: [0.1, 0.05, 0.05],
    wing: [0.062, 0.055, 0.95],
    wingR: [0.036, 0.03, 0.04],
    nostril: [0.072, 0.068, 0.968],
    nostrilR: [0.014, 0.014, 0.026],
    open: { at: [0.085, 0.062, 0.93], look: [0.72, 0.5, 0.48], r: [0.042, 0.026], turn: 0.5 },
  },
  eye: {
    at: [0.222, 0.098, 0.475],
    r: 0.042,
    look: [0.72, 0.12, 0.68],
    open: [0.92, 0.5, 0.5],
    tilt: 0.22,
    pupil: [0.14, 0.62],
    iris: [0.2, 0.12, 0.02],
    socket: 0.05,
    droop: 0.06,
    hood: 0.9,
  },
  fangs: { upper: 15, lower: 14, long: 0.15, thick: 0.021, uneven: 0.9, bared: 0.35 },
};

/** A meat-eater of some seven metres. */
const THEROPOD = {
  hip: 1.9,
  joints: {
    hips: [1.0, -0.06],
    spine: [1.04, 0.16],
    chest: [1.1, 0.42],
    neck: [1.22, 0.62],
    neck2: [1.36, 0.74],
    poll: [1.47, 0.86],
    tail1: [0.99, -0.34],
    tail2: [0.97, -0.74],
    tail3: [0.94, -1.14],
    tail4: [0.9, -1.52],
    tail5: [0.87, -1.86],
    arm: [0.19, 1.0, 0.5],
    fore: [0.27, 0.8, 0.44],
    hand: [0.29, 0.7, 0.6],
    grip: [0.29, 0.66, 0.67],
    thigh: [0.16, 0.96, -0.05],
    shank: [0.19, 0.6, 0.18],
    hock: [0.185, 0.27, -0.14],
    foot: [0.185, 0.055, 0.0],
    toes: [0.185, 0.045, 0.09],
  },
  trunk: [
    [0.84, -2.2, 0.01, 0.01, 0.01, 2, 2, 'tail5'],
    [0.87, -1.86, 0.034, 0.034, 0.03, 2, 2, 'tail5'],
    [0.9, -1.52, 0.058, 0.058, 0.05, 2, 2, 'tail4'],
    [0.94, -1.14, 0.09, 0.09, 0.074, 2, 2, 'tail3'],
    [0.97, -0.74, 0.125, 0.13, 0.105, 2, 2, 'tail2'],
    [0.99, -0.34, 0.165, 0.175, 0.145, 2, 2, 'tail1'],
    [1.0, -0.06, 0.19, 0.2, 0.17, 2.1, 2, 'hips'],
    [1.02, 0.16, 0.185, 0.225, 0.19, 2.1, 2, 'spine'],
    [1.07, 0.38, 0.185, 0.225, 0.19, 2.2, 1.9, 'chest'],
    [1.14, 0.54, 0.16, 0.18, 0.16, 2.2, 1.9, 'chest'],
    [1.24, 0.64, 0.13, 0.14, 0.125, 2.1, 2, 'neck'],
    [1.35, 0.725, 0.11, 0.115, 0.105, 2, 2, 'neck2'],
    [1.44, 0.82, 0.1, 0.1, 0.1, 2, 2, 'neck2'],
    [1.48, 0.89, 0.07, 0.08, 0.09, 2, 2, 'head'],
  ],
  limbs: { thigh: 0.18, calf: 0.1, ankle: 0.05, arm: 0.062, fore: 0.044, wrist: 0.028 },
  foot: { toe: 0.21, thick: 0.034, spread: 0.5, claw: 0.075, spur: 0.24 },
  hand: { fingers: 3, long: 0.12, thick: 0.017, claw: 0.07 },
  ridge: { from: -1.8, to: 0.6, high: 0.022, count: 40 },
  slack: 0.35,
  head: reshapeHead(SAURIAN_HEAD, { wide: 0.72, deep: 1.05, long: 0.5, slope: 0.22, teeth: 0.62 }),
  hide: {},
};

/** The same beast lighter, its forelimbs wings, some eight metres across. */
const WINGED_SAURIAN = {
  ...THEROPOD,
  hip: 1.3,
  joints: { ...THEROPOD.joints, arm: [0.2, 1.17, 0.44], fore: [0.74, 1.25, 0.12], hand: [1.32, 1.38, 0.48], grip: undefined },
  limbs: { ...THEROPOD.limbs, arm: 0.08, fore: 0.052, wrist: 0.036 },
  hand: null,
  wing: {
    tips: [
      [3.05, 1.42, 0.02],
      [2.9, 1.34, -0.72],
      [2.3, 1.26, -1.18],
      [1.5, 1.2, -1.22],
    ],
    thick: 0.026,
    flank: [
      [0.16, 1.16, 0.3],
      [0.15, 1.1, 0.05],
      [0.14, 1.05, -0.18],
      [0.1, 1.0, -0.42],
    ],
    scallop: 0.17,
    sag: 0.09,
    claw: 0.14,
  },
};

const LIES = { high: 0.33, roll: 1.5, neck: 0.1, tail: 0.02 };

/**
 * How the two builds move, a `SaurianManner` (motion/animals/saurian-pose.js) for each: `theropod` for `THEROPOD`, which seizes and rakes with its claws, and
 * `winged` for `WINGED_SAURIAN`, which folds its wings on the ground and beats them in the air. Hand one to `createSaurianFigure`.
 */
const SAURIAN_MANNERS = {
  theropod: { stride: 1.5, lift: 0.13, arms: 'claws', balance: 1, crouch: 0.05, blow: 0.9, lie: LIES },
  winged: {
    stride: 1.4,
    lift: 0.14,
    arms: 'wings',
    balance: 1,
    crouch: 0.05,
    lie: { high: 0.47, roll: 1.2, neck: 0.3 },
    flight: { rate: 1.25, reach: 0.62 },
  },
};

export { SAURIAN_HEAD, SAURIAN_MANNERS, THEROPOD, WINGED_SAURIAN };
