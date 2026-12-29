/**
 * Limbed beasts to begin from: a heavy hunter on four legs that has hands before and a scaled hide, and a climber with three pairs of hands under a hump.
 * A world's own are rows of the same numbers, or these with some of them changed.
 *
 * ```js
 * const pale = { ...SIX_HANDED, hip: 1.4 }; // the climber, half as large again
 * const shape = geometryOf(atOnce(limbedSkins(pale, {}))[0]);
 * ```
 *
 * @level whole
 * @need a four-legged hunter or a six-handed climber to make a monster from
 * @module
 */
import { SAURIAN_HEAD } from './saurian-builds.js';
import { reshapeHead } from './saurian-head.js';

/** A hunter as large as a great cat and built like one, its forelimbs a reptile's arms with long fingers. */
const PROWLER = {
  hip: 1,
  joints: {
    hips: [0.9, -0.55],
    spine: [0.9, -0.2],
    chest: [0.93, 0.26],
    neck: [1.0, 0.58],
    neck2: [1.09, 0.76],
    poll: [1.17, 0.92],
    tail1: [0.92, -0.8],
    tail2: [0.84, -1.07],
    tail3: [0.72, -1.32],
    tail4: [0.62, -1.58],
    tail5: [0.58, -1.84],
  },
  trunk: [
    [0.6, -2.14, 0.008, 0.008, 0.008, 2, 2, 'tail5'],
    [0.58, -1.84, 0.026, 0.026, 0.024, 2, 2, 'tail5'],
    [0.62, -1.58, 0.04, 0.04, 0.036, 2, 2, 'tail4'],
    [0.72, -1.32, 0.056, 0.056, 0.052, 2, 2, 'tail3'],
    [0.84, -1.07, 0.078, 0.08, 0.072, 2, 2, 'tail2'],
    [0.91, -0.82, 0.115, 0.12, 0.11, 2, 2, 'tail1'],
    [0.91, -0.55, 0.15, 0.19, 0.165, 2.1, 2, 'hips'],
    [0.89, -0.22, 0.15, 0.17, 0.155, 2.1, 2, 'spine'],
    [0.89, 0.06, 0.17, 0.22, 0.175, 2.1, 2, 'spine'],
    [0.92, 0.3, 0.19, 0.27, 0.195, 2.1, 2, 'chest'],
    [0.96, 0.49, 0.17, 0.24, 0.18, 2.1, 2, 'chest'],
    [1.02, 0.63, 0.14, 0.17, 0.145, 2, 2, 'neck'],
    [1.1, 0.77, 0.12, 0.135, 0.125, 2, 2, 'neck2'],
    [1.16, 0.89, 0.105, 0.115, 0.118, 2, 2, 'neck2'],
    [1.2, 0.98, 0.075, 0.09, 0.095, 2, 2, 'head'],
  ],
  limbs: [
    {
      name: 'fore',
      on: 'chest',
      at: [
        [0.17, 0.88, 0.4],
        [0.235, 0.55, 0.22],
        [0.225, 0.135, 0.4],
        [0.225, 0.042, 0.47],
      ],
      flesh: [0.125, 0.092, 0.086, 0.047],
      blade: [
        [0.09, 1.04, 0.3, 0.1],
        [0.07, 0.76, 0.5, 0.09],
      ],
      digits: { count: 4, long: 0.19, thick: 0.021, spread: 0.5, claw: 0.1, thumb: 1.05, arch: 0.9 },
      phase: 0.25,
      run: 0.5,
    },
    {
      name: 'hind',
      on: 'hips',
      at: [
        [0.13, 0.84, -0.55],
        [0.2, 0.54, -0.32],
        [0.18, 0.27, -0.7],
        [0.18, 0.04, -0.55],
      ],
      flesh: [0.15, 0.118, 0.07, 0.04],
      blade: [
        [0.09, 0.97, -0.5, 0.11],
        [0.08, 0.88, -0.74, 0.08],
      ],
      digits: { count: 4, long: 0.145, thick: 0.022, spread: 0.42, claw: 0.06, arch: 0.8 },
      phase: 0,
      run: 0,
    },
  ],
  ridge: { from: -1.5, to: 0.75, high: 0.03, count: 44 },
  slack: 0.35,
  head: reshapeHead(SAURIAN_HEAD, {
    wide: 0.95,
    deep: 1.0,
    long: 0.36,
    slope: 0.34,
    fangs: { upper: 12, lower: 11, long: 0.15, thick: 0.0125, uneven: 0.45 },
  }),
  hide: { back: 0x5c5340, belly: 0x8d7f60, mark: 0x2e2a20, eye: 0xa8761c, scales: [70, 170], wet: 0.25 },
};

const NEAR_HAND = { count: 4, long: 0.12, thick: 0.026, spread: 0.55, claw: 0.05, thumb: 1.15, arch: 0.6 };

/** A climber of the trees, six hands under a hump of muscle and spine, its broad head low before it. */
const SIX_HANDED = {
  hip: 1,
  joints: {
    hips: [0.88, -0.62],
    spine: [0.96, -0.25],
    chest: [1.06, 0.22],
    neck: [1.0, 0.62],
    neck2: [0.96, 0.82],
    poll: [0.94, 1.0],
  },
  trunk: [
    [0.76, -1.02, 0.03, 0.04, 0.05, 2, 2, 'hips'],
    [0.82, -0.9, 0.12, 0.13, 0.14, 2.1, 2, 'hips'],
    [0.9, -0.62, 0.19, 0.22, 0.22, 2.1, 2, 'hips'],
    [0.98, -0.25, 0.25, 0.27, 0.25, 2.1, 2, 'spine'],
    [1.06, 0.1, 0.3, 0.33, 0.29, 2.1, 2, 'spine'],
    [1.09, 0.36, 0.29, 0.34, 0.31, 2.1, 2, 'chest'],
    [1.05, 0.56, 0.23, 0.27, 0.26, 2.1, 2, 'chest'],
    [1.0, 0.7, 0.17, 0.19, 0.19, 2, 2, 'neck'],
    [0.97, 0.84, 0.145, 0.155, 0.16, 2, 2, 'neck2'],
    [0.95, 0.98, 0.13, 0.13, 0.145, 2, 2, 'neck2'],
    [0.95, 1.08, 0.09, 0.09, 0.11, 2, 2, 'head'],
  ],
  limbs: [
    {
      name: 'fore',
      on: 'chest',
      at: [
        [0.25, 1.02, 0.46],
        [0.44, 0.6, 0.36],
        [0.42, 0.13, 0.6],
        [0.42, 0.045, 0.66],
      ],
      flesh: [0.14, 0.1, 0.09, 0.055],
      blade: [
        [0.13, 1.25, 0.36, 0.12],
        [0.1, 0.84, 0.56, 0.1],
      ],
      digits: NEAR_HAND,
      phase: 0.4,
      run: 0.55,
    },
    {
      name: 'middle',
      on: 'spine',
      at: [
        [0.25, 0.94, 0.02],
        [0.47, 0.58, -0.08],
        [0.47, 0.13, 0.08],
        [0.47, 0.045, 0.14],
      ],
      flesh: [0.13, 0.092, 0.08, 0.05],
      blade: [
        [0.14, 1.16, 0.0, 0.11],
        [0.12, 0.8, 0.06, 0.09],
      ],
      digits: NEAR_HAND,
      phase: 0.2,
      run: 0.28,
    },
    {
      name: 'hind',
      on: 'hips',
      at: [
        [0.18, 0.84, -0.6],
        [0.4, 0.56, -0.42],
        [0.38, 0.14, -0.66],
        [0.38, 0.045, -0.6],
      ],
      flesh: [0.15, 0.11, 0.08, 0.05],
      blade: [
        [0.11, 0.98, -0.56, 0.12],
        [0.1, 0.76, -0.76, 0.09],
      ],
      digits: NEAR_HAND,
      phase: 0,
      run: 0,
    },
  ],
  ridge: { from: -0.9, to: 0.55, high: 0.07, count: 15 },
  slack: 0.4,
  head: reshapeHead(SAURIAN_HEAD, { wide: 1.0, deep: 1.05, long: 0.36, slope: 0.5, teeth: 0.8 }),
  hide: { back: 0x4b4d50, belly: 0x77746c, mark: 0x26282b, eye: 0x9a7a2c, scales: [110, 190], raise: 0.7 },
};

/**
 * How the two builds move, a `LimbedManner` (motion/animals/limbed-pose.js) for each: `prowler` for `PROWLER`, which stalks low and rears to rake, and `sixHanded` for
 * `SIX_HANDED`, which goes level and heavy. Hand one to `createLimbedFigure`.
 */
const LIMBED_MANNERS = {
  prowler: {
    lift: 0.11,
    arms: ['fore'],
    rear: 0.5,
    sway: 0.09,
    weave: 0.08,
    crouch: 0.2,
    lie: { high: 0.31, roll: 1.42, neck: 0.12, tail: 0.02 },
  },
  sixHanded: {
    stride: 0.8,
    lift: 0.1,
    arms: ['fore', 'middle'],
    rear: 0.38,
    sway: 0.04,
    weave: 0.03,
    crouch: 0.14,
    lie: { high: 0.4, roll: 1.28, neck: 0.1 },
  },
};

export { LIMBED_MANNERS, PROWLER, SIX_HANDED };
