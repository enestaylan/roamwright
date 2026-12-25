// How four-legged animals were measured to move, against which the gaits of the engine's animals are held: beast-check.cjs judges a running page by
// it, and the tests every kind the engine builds. Speeds are against the leg's length, u = v / √(g h) with h the hip's height; lengths are in leg
// lengths; angles in degrees; `duty` is the share of a stride a foot is on the ground.
// Pure, with nothing of a page.
'use strict';

/**
 * Where the numbers come from. What is marked `estimate` was written from memory or carried over from a kinsman, and no paper was read for it.
 */
const SOURCES = Object.freeze({
  criollo: '2D kinematic analysis of walk, trot and canter gaits in Criollo breed horse, Ciência Rural (35 horses, skin markers)',
  sensors: 'Animals 2022, 12, 3053, PMC9657284 (horses at walk, trot, pace and tölt, inertial sensors)',
  sheep: 'BMC Veterinary Research 2014, PMC4269177 (sheep at a walk of 1.1 to 1.3 m/s)',
  cow: 'PLoS ONE 2021, PMC8294546 (dairy cows at a walk)',
  terrier: 'Veterinarni Medicina 66, 2021: 8-16 (American Pit Bull Terriers at 1.2 and 2.0 m/s)',
  hindlimb: 'PMC6310212 (dogs, the hind leg)',
  biewener: 'Biewener 1983, J. exp. Biol. 105: 147-171 (mouse to horse: duty at the change from trot to gallop is the same at every size)',
  estimate: 'from memory, or carried over from a kinsman',
});

/**
 * When in a stride each foot lands: fore left, fore right, hind left, hind right, from 0 to 1. A gait with a leading foreleg is given with the right one
 * leading; the other lead is its mirror image.
 */
const FALLS = Object.freeze({
  walk: [0.25, 0.75, 0, 0.5], // PMC9657284: diagonal and lateral pairs a quarter of a stride apart
  amble: [0.36, 0.86, 0, 0.5],
  'lateral walk': [0.14, 0.64, 0, 0.5], // camels: the two feet of a side near together (estimate)
  pace: [0, 0.5, 0, 0.5],
  trot: [0.5, 0, 0, 0.5],
  'diagonal walk': [0.75, 0.25, 0, 0.5], // apes and monkeys
  canter: [0.28, 0.56, 0, 0.28],
  gallop: [0.4, 0.52, 0, 0.12],
  'rotary gallop': [0.5, 0.61, 0, 0.91], // dogs, cats
  'half bound': [0.47, 0.6, 0, 0.88],
});

/**
 * Between which bounds the duty of any four-legged body's feet lies, by its speed: `[u, least, most]`, straight between one and the next.
 * criollo, sensors, cow, terrier for walk and trot; biewener for the change to a gallop (0.41 at every size) and for the least, 0.28 to 0.30 at 7 m/s;
 * the slowest walk and the racing gallop are an estimate.
 */
const DUTY = Object.freeze([
  [0.1, 0.68, 0.9],
  [0.3, 0.58, 0.8],
  [0.5, 0.53, 0.74],
  [0.7, 0.42, 0.68],
  [1, 0.34, 0.6],
  [1.5, 0.26, 0.54],
  [2.5, 0.2, 0.46],
  [4, 0.17, 0.42],
]);

/** Between which bounds a stride lies, by speed: about 2.4 u^0.68 and, faster, 1.9 u^0.8 (Alexander and Jayes 1983: estimate), give or take a third. */
const strideBounds = u => {
  const stride = u < 1.4 ? 2.4 * u ** 0.68 : 1.98 * u ** 0.8;
  return [stride * 0.66, stride * 1.34];
};

/**
 * What each kind was measured to do in each gait: `u` the speed there, `duty` `[fore, hind]`, and how far each joint goes in a stride, `[degrees, give or
 * take, source]`. Skin markers show the stifle bend less than its bones do, by a half and more (estimate), so its spread is wide.
 */
const MEASURED = Object.freeze({
  horse: {
    walk: {
      u: 0.45,
      duty: [0.62, 0.57, 'criollo, sensors'],
      elbow: [47, 10, 'criollo'],
      wrist: [64, 10, 'criollo'],
      foreFetlock: [62, 14, 'criollo'],
      stifle: [26, 16, 'criollo'],
      hock: [36, 10, 'criollo'],
      hindFetlock: [72, 12, 'criollo'],
    },
    trot: {
      u: 0.9,
      duty: [0.45, 0.41, 'criollo, sensors'],
      elbow: [47, 10, 'criollo'],
      wrist: [73, 12, 'criollo'],
      foreFetlock: [67, 16, 'criollo'],
      stifle: [25, 30, 'criollo'],
      hock: [42, 10, 'criollo'],
      hindFetlock: [79, 14, 'criollo'],
    },
    canter: {
      u: 1.7,
      duty: [0.3, 0.3, 'criollo'],
      wrist: [80, 14, 'estimate'],
      hock: [50, 22, 'estimate'],
    },
  },
  cattle: {
    walk: {
      u: 0.42,
      duty: [0.68, 0.64, 'cow'],
      elbow: [44, 12, 'sheep'],
      wrist: [62, 12, 'sheep, older data'],
      stifle: [34, 12, 'sheep'],
      hock: [33, 10, 'sheep'],
    },
  },
  sheep: {
    walk: {
      u: 0.45,
      duty: [0.65, 0.61, 'estimate'],
      elbow: [44, 10, 'sheep'],
      wrist: [65, 12, 'sheep'],
      stifle: [34, 10, 'sheep'],
      hock: [33, 10, 'sheep'],
    },
  },
  camel: {
    walk: {
      u: 0.45,
      duty: [0.66, 0.62, 'estimate'],
      elbow: [44, 14, 'estimate'],
      wrist: [62, 14, 'estimate'],
      stifle: [34, 14, 'estimate'],
      hock: [33, 12, 'estimate'],
    },
  },
  dog: {
    walk: {
      u: 0.55,
      duty: [0.62, 0.59, 'estimate'],
      elbow: [45, 12, 'terrier'],
      wrist: [100, 18, 'terrier'],
      stifle: [37, 12, 'hindlimb'],
      hock: [45, 14, 'estimate'],
    },
    trot: {
      u: 0.95,
      duty: [0.46, 0.43, 'biewener'],
      elbow: [53, 15, 'terrier'],
      wrist: [115, 18, 'terrier'],
      stifle: [45, 14, 'estimate'],
      hock: [55, 16, 'estimate'],
    },
  },
});

/** The bounds of a foot's duty at a speed. */
function dutyBounds(u) {
  let i = 0;
  while (i < DUTY.length - 2 && DUTY[i + 1][0] < u) i++;
  const [a, b] = [DUTY[i], DUTY[i + 1]],
    t = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const apart = (a, b) => Math.abs(a - b - Math.round(a - b));

/**
 * Which gait four footfalls are nearest to, whichever foot leads.
 * @param {number[]} falls When each foot lands in a stride, 0 to 1, in the order of `FALLS`.
 * @returns {{ gait: string, off: number }} `off`: how far the foot furthest from its place there is from it, in strides.
 */
function gaitOf(falls) {
  let best = { gait: '', off: 1 };
  for (const [gait, order] of Object.entries(FALLS))
    for (const [a, b, c, d] of [falls, [falls[1], falls[0], falls[3], falls[2]]]) {
      const first = c - order[2],
        off = Math.max(apart(a - first, order[0]), apart(b - first, order[1]), apart(d - first, order[3]));
      if (off < best.off) best = { gait, off };
    }
  return best;
}

module.exports = { DUTY, FALLS, MEASURED, SOURCES, dutyBounds, gaitOf, strideBounds };
