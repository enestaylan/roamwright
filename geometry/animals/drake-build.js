/**
 * A great winged reptile to begin from: four legs under a deep keeled chest, a long neck and a longer tail, and beside its forelegs a pair of wings of skin
 * as a bat's are. A world's own are rows of the same numbers, or this one with some of them changed.
 *
 * ```js
 * const drake = { ...DRAKE, hip: 2.4 }; // 2.4 m at the hip
 * const shape = geometryOf(atOnce(limbedFlier(drake, { manner: DRAKE_MANNER, level: 3 })));
 * ```
 *
 * @level part
 * @need a dragon on four legs with wings, in numbers I can change
 * @module
 */
import { SAURIAN_HEAD } from './saurian-builds.js';
import { reshapeHead } from './saurian-head.js';

/** Four metres to the hip, twenty-eight long and forty from wingtip to wingtip. It stands on its toes and talons, as a crocodile walks when it walks high. */
const DRAKE = {
  hip: 4,
  joints: {
    hips: [1.02, -0.6],
    spine: [1.05, -0.2],
    chest: [1.08, 0.3],
    neck: [1.2, 0.86],
    nape1: [1.31, 1.06],
    nape2: [1.46, 1.28],
    nape3: [1.6, 1.52],
    neck2: [1.7, 1.8],
    poll: [1.77, 2.12],
    tail1: [0.99, -0.95],
    tail2: [0.85, -1.58],
    tail3: [0.69, -2.28],
    tail4: [0.57, -2.98],
    tail5: [0.51, -3.65],
  },
  trunk: [
    [0.5, -4.35, 0.01, 0.01, 0.01, 2, 2, 'tail5'],
    [0.51, -3.65, 0.045, 0.045, 0.042, 2, 2, 'tail5'],
    [0.57, -2.98, 0.075, 0.075, 0.07, 2, 2, 'tail4'],
    [0.69, -2.28, 0.112, 0.112, 0.104, 2, 2, 'tail3'],
    [0.85, -1.58, 0.155, 0.16, 0.148, 2, 2, 'tail2'],
    [0.98, -0.98, 0.205, 0.22, 0.205, 2, 2, 'tail1'],
    [1.03, -0.6, 0.235, 0.27, 0.255, 2.1, 2, 'hips'],
    [1.05, -0.22, 0.24, 0.28, 0.275, 2.1, 2, 'spine'],
    [1.06, 0.1, 0.27, 0.36, 0.325, 2.1, 2, 'spine'],
    [1.09, 0.4, 0.29, 0.43, 0.345, 2.1, 2, 'chest'],
    [1.15, 0.68, 0.255, 0.36, 0.29, 2.1, 2, 'chest'],
    [1.24, 0.92, 0.2, 0.25, 0.21, 2, 2, 'neck'],
    [1.37, 1.15, 0.165, 0.19, 0.17, 2, 2, 'nape1'],
    [1.52, 1.38, 0.148, 0.165, 0.15, 2, 2, 'nape2'],
    [1.65, 1.63, 0.138, 0.15, 0.14, 2, 2, 'nape3'],
    [1.73, 1.88, 0.13, 0.142, 0.135, 2, 2, 'neck2'],
    [1.77, 2.08, 0.125, 0.135, 0.14, 2, 2, 'neck2'],
    [1.78, 2.2, 0.1, 0.105, 0.115, 2, 2, 'head'],
  ],
  limbs: [
    {
      name: 'fore',
      on: 'chest',
      at: [
        [0.31, 0.94, 0.52],
        [0.45, 0.58, 0.28],
        [0.42, 0.17, 0.5],
        [0.42, 0.05, 0.6],
      ],
      flesh: [0.17, 0.125, 0.105, 0.062],
      blade: [
        [0.2, 1.16, 0.44, 0.14],
        [0.14, 0.8, 0.62, 0.13],
      ],
      digits: { count: 4, long: 0.27, thick: 0.034, spread: 0.62, claw: 0.14, thumb: 1.1, arch: 1.1 },
      phase: 0.25,
      run: 0.5,
    },
    {
      name: 'hind',
      on: 'hips',
      at: [
        [0.26, 0.94, -0.6],
        [0.42, 0.6, -0.3],
        [0.38, 0.3, -0.78],
        [0.38, 0.05, -0.6],
      ],
      flesh: [0.22, 0.17, 0.105, 0.06],
      blade: [
        [0.16, 1.06, -0.52, 0.17],
        [0.14, 0.96, -0.86, 0.13],
      ],
      digits: { count: 4, long: 0.27, thick: 0.037, spread: 0.5, claw: 0.12, heel: 0.5, arch: 1 },
      phase: 0,
      run: 0,
    },
  ],
  wings: [
    {
      arm: {
        at: [
          [0.27, 1.24, 0.3],
          [1.08, 1.46, -0.04],
          [2.06, 1.64, 0.84],
        ],
        flesh: [0.15, 0.1, 0.08, 0.05],
        blade: [
          [0.16, 1.2, 0.08, 0.14],
          [0.16, 1.14, 0.56, 0.13],
        ],
      },
      // it is turned up and back, so that it lies over the flank and clear of the legs
      folded: {
        arm: [
          [0.3, 0.26, -0.9],
          [0.9, 0.4, 0.3],
        ],
        fore: [
          [0.1, -0.06, 1],
          [1, 0.2, -0.1],
        ],
        hand: [
          [0, -0.08, -1],
          [1, 0.15, 0],
        ],
        wing1: [
          [0.01, -0.15, -1],
          [1, 0.15, 0],
        ],
        wing2: [
          [0, -0.1, -1],
          [1, 0.15, 0],
        ],
        wing3: [
          [-0.01, -0.05, -1],
          [1, 0.15, 0],
        ],
        wing4: [
          [-0.02, 0, -1],
          [1, 0.15, 0],
        ],
      },
      tips: [
        [4.86, 1.5, 0.5],
        [4.7, 1.38, -0.86],
        [3.74, 1.3, -1.86],
        [2.5, 1.24, -2.2],
      ],
      thick: 0.036,
      flank: [
        [0.3, 1.2, 0.12],
        [0.27, 1.12, -0.24],
        [0.23, 1.08, -0.6],
        [0.17, 1.02, -0.98],
      ],
      scallop: 0.16,
      sag: 0.07,
      claw: 0.16,
      leather: 0.022,
    },
  ],
  ridge: { from: -4.1, to: 1.95, high: 0.09, count: 70, skull: 0.02 },
  slack: 0.3,
  head: reshapeHead(SAURIAN_HEAD, {
    wide: 0.94,
    deep: 0.92,
    long: 0.68,
    slope: 0.12,
    eye: 0.72,
    fangs: { upper: 16, lower: 14, long: 0.13, thick: 0.014, uneven: 0.5 },
  }),
  hide: { back: 0x4a4038, belly: 0x9a8a6e, mark: 0x241f1b, eye: 0xc08a20, scales: [60, 130], wet: 0.25 },
};

/** How it moves on the ground (`LimbedManner`, motion/animals/limbed-pose.js). */
const DRAKE_MANNER = {
  stride: 0.85,
  lift: 0.12,
  arms: ['fore'],
  rear: 0.32,
  blow: 1.3,
  sway: 0.05,
  weave: 0.05,
  crouch: 0.12,
  lie: { high: 0.46, roll: 1.2, neck: 0.1 },
  wing: { stroke: 0.6, glide: 0.12, soars: 0.45, mantle: 0.4, gather: 0.07 },
  neck: {
    stand: [-0.42, -0.22, -0.06, 0.16, 0.3, 0.24],
    fight: [-0.7, -0.4, 0.1, 0.42, 0.42, 0.16],
    fly: [0.3, 0.1, -0.02, -0.06, -0.06, -0.12],
  },
};

export { DRAKE, DRAKE_MANNER };
