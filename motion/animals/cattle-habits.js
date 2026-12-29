/**
 * How the legs of cattle go and their gaits (motion/animals/quadruped-gaits.js), each kind's own, held to those measured (tools/beast-gaits.cjs): all
 * of them walk in the order hind left, fore left, hind right, fore right. A cow trots on its diagonals; a camel paces, the two legs of a side
 * together; a sheep, a goat and a bison go from the trot to a gallop. `quartersFirst`: they get up
 * hind legs first; `lieDepth`: how far the back comes down when they lie, against the leg; `graze`: how far a forefoot steps out, against the leg,
 * and the forehand is let down, radians, to reach the grass; `trunk`: how far haunch and chest roll and turn over the legs (motion/animals/trunk-sway.js); `nod`: how far the neck goes up and down with each step of a walk, radians, with the croup (`nodWith` 1) or the withers (0).
 *
 * ```js
 * const kinds = Object.keys(CATTLE_HABITS);
 * ```
 *
 * @level part
 * @need how cows, sheep, goats and bison walk, each in its own way
 * @module
 */
const WALK = [0.25, 0.75, 0, 0.5],
  TROT = [0.5, 0, 0, 0.5],
  CANTER = [0.28, 0.56, 0, 0.28],
  GALLOP = [0.4, 0.52, 0, 0.12],
  hind = {
    heel3: 0.24,
    fold3: 0.5,
    heel4: 0.55,
    fold4: 0.65,
    sink: 0.14,
    glide: 0,
    behind: -0.05,
    paired: true,
    thigh: 0.5,
    clear: 0.03,
    apart: 0.02,
    ease: 0.96,
  };

const CATTLE = {
  fore: { heel4: 0.75, fold4: 0.65, sink: 0.14, glide: 0.18, behind: -0.05, clear: 0.02, ease: 0.97 },
  hind,
  crouch: 0.02,
  sway: 0.016,
  trunk: { haunch: [0.056, 0.038], chest: [0.034, 0.022], bend: 0.15, late: 0.7 },
  nod: 0.05,
  nodWith: 0,
  quartersFirst: true,
  lieDepth: 0.545,
  graze: { step: 0.13, bow: 0.07 },
  gaits: [
    {
      name: 'walk',
      falls: WALK,
      keys: [
        [0.08, 0.52, [0.84, 0.82], [-0.008, -0.016], [0.041, 0.032], [0.7, 0.4], 0.015],
        [0.25, 0.85, [0.73, 0.69], [-0.018, -0.035], [0.054, 0.041], [0.9, 0.5], 0.015],
        [0.42, 1.18, [0.68, 0.64], [-0.022, -0.045], [0.063, 0.05], [1, 0.55], 0.02],
        [0.62, 1.42, [0.64, 0.6], [-0.022, -0.045], [0.068, 0.054], [1.05, 0.6], 0.02],
      ],
    },
    {
      name: 'trot',
      falls: TROT,
      keys: [
        [0.55, 1.4, [0.53, 0.51], [0.025, 0.025], [0.06, 0.047], [1.1, 0.7], 0.02],
        [0.9, 1.75, [0.47, 0.45], [0.045, 0.045], [0.075, 0.058], [1.2, 0.8], 0.02],
        [1.35, 2.15, [0.4, 0.4], [0.065, 0.065], [0.098, 0.079], [1.3, 0.95], 0.03],
      ],
    },
    {
      name: 'canter',
      falls: CANTER,
      keys: [
        [1.25, 2.1, [0.39, 0.4], [0.075, 0.075], [0.098, 0.09], [1.25, 0.95], 0.05],
        [1.9, 2.6, [0.34, 0.35], [0.085, 0.085], [0.12, 0.105], [1.35, 1.05], 0.08],
      ],
    },
    {
      name: 'gallop',
      falls: GALLOP,
      keys: [
        [1.75, 2.5, [0.34, 0.35], [0.085, 0.085], [0.131, 0.105], [1.4, 1.1], 0.09],
        [2.9, 3.35, [0.27, 0.28], [0.085, 0.085], [0.156, 0.128], [1.5, 1.3], 0.11],
      ],
    },
  ],
};
const SMALL = {
  ...CATTLE,
  fore: { ...CATTLE.fore, glide: 0.2, behind: -0.04 },
  crouch: 0.03,
  sway: 0.01,
  trunk: { haunch: [0.05, 0.046], chest: [0.03, 0.028], bend: 0.22, late: 0.4 },
  lieDepth: 0.56,
  graze: { step: 0.2, bow: 0.14 },
  gaits: [
    {
      name: 'walk',
      falls: WALK,
      keys: [
        [0.08, 0.55, [0.82, 0.8], [-0.008, -0.012], [0.045, 0.036], [0.8, 0.4], 0.02],
        [0.28, 0.95, [0.69, 0.65], [-0.015, -0.025], [0.063, 0.044], [1.05, 0.44], 0.02],
        [0.5, 1.3, [0.64, 0.6], [-0.02, -0.03], [0.077, 0.047], [1.15, 0.46], 0.02],
        [0.66, 1.5, [0.61, 0.57], [-0.02, -0.03], [0.081, 0.054], [1.2, 0.56], 0.02],
      ],
    },
    {
      name: 'trot',
      falls: TROT,
      keys: [
        [0.56, 1.42, [0.49, 0.47], [0.035, 0.035], [0.075, 0.058], [1.2, 0.8], 0.03],
        [0.9, 1.8, [0.44, 0.42], [0.06, 0.06], [0.098, 0.076], [1.3, 0.9], 0.03],
        [1.35, 2.25, [0.37, 0.36], [0.08, 0.08], [0.128, 0.101], [1.4, 1], 0.04],
      ],
    },
    {
      name: 'canter',
      falls: CANTER,
      keys: [
        [1.2, 2.15, [0.36, 0.37], [0.1, 0.1], [0.128, 0.112], [1.35, 1], 0.08],
        [1.8, 2.7, [0.32, 0.33], [0.12, 0.12], [0.15, 0.135], [1.45, 1.15], 0.1],
      ],
    },
    {
      name: 'gallop',
      falls: GALLOP,
      keys: [
        [1.65, 2.6, [0.32, 0.33], [0.12, 0.12], [0.164, 0.135], [1.45, 1.15], 0.12],
        [3, 3.7, [0.24, 0.25], [0.13, 0.13], [0.213, 0.18], [1.6, 1.4], 0.17],
      ],
    },
  ],
};
// A bison's great forehand goes up and down the more as it goes.
const BISON = {
  ...CATTLE,
  crouch: 0.03,
  lieDepth: 0.5,
  gaits: CATTLE.gaits.map(gait => ({
    ...gait,
    keys: gait.keys.map(([u, stride, duty, rise, ...rest]) => [u, stride, duty, rise.map(way => way * 1.15), ...rest]),
  })),
};
const SIDE = [0.14, 0.64, 0, 0.5], // a camel's walk: each forefoot soon after the hind foot of its own side
  CAMEL = {
    fore: { heel4: 0.6, fold4: 0.65, sink: 0.1, glide: 0.18, behind: -0.02, ease: 0.97 },
    hind: { ...hind, thigh: 0.5, clear: 0, apart: 0 },
    crouch: 0.015,
    low: 0.05,
    sway: 0.024,
    // the long legs of a side together: it rolls and swings more than any, its hump after it
    trunk: { haunch: [0.07, 0.06], chest: [0.052, 0.042], bend: 0.2, late: 1 },
    nod: 0.05,
    nodWith: 0,
    quartersFirst: true,
    lieDepth: 0.6,
    graze: { step: 0.1, bow: 0.03 },
    gaits: [
      {
        name: 'walk',
        falls: SIDE,
        keys: [
          [0.1, 0.62, [0.82, 0.8], [-0.01, -0.015], [0.041, 0.032], [0.8, 0.4], 0.015],
          [0.35, 1.08, [0.69, 0.65], [-0.02, -0.03], [0.059, 0.045], [1, 0.5], 0.015],
          [0.6, 1.45, [0.64, 0.6], [-0.022, -0.035], [0.072, 0.054], [1.1, 0.6], 0.02],
          [0.85, 1.7, [0.6, 0.57], [-0.022, -0.035], [0.081, 0.063], [1.15, 0.65], 0.02],
        ],
      },
      {
        name: 'pace',
        falls: [0.04, 0.54, 0, 0.5],
        keys: [
          [0.75, 1.6, [0.53, 0.51], [0.02, 0.02], [0.072, 0.05], [1.15, 0.7], 0.02],
          [1.3, 2.05, [0.45, 0.44], [0.035, 0.035], [0.096, 0.072], [1.25, 0.85], 0.02],
          [2.2, 2.75, [0.37, 0.37], [0.05, 0.05], [0.12, 0.094], [1.4, 1], 0.03],
          [3, 3.3, [0.32, 0.32], [0.05, 0.05], [0.13, 0.1], [1.45, 1.05], 0.04],
        ],
      },
    ],
  };

// A sheep's neck is short: its forehand goes down further for its lips to reach the grass.
const SHEEP = { ...SMALL, graze: { step: 0.24, bow: 0.2 } };

/** How each cloven-hoofed kind of cattle-kinds.js carries itself, by the same names: its gaits from slow to fast, how it grazes and lies down. */
export const CATTLE_HABITS = Object.freeze({ cattle: CATTLE, sheep: SHEEP, goat: SMALL, bison: BISON, camel: CAMEL });
