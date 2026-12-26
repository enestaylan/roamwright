/**
 * A rat's build as the parts of a field (creature-field.js), against the height of its arched back, paws at y = 0 and nose to +z: a brown rat of 23 cm from its
 * nose to its rump, 8 cm high at the loin and 6.5 cm broad, with a head of 5 cm, ears of 2 cm, a hind foot of 4 cm set down whole and a bare tail of
 * 19 cm. Where the flesh lies between those is an estimate by eye from photographs.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { beastPlan, tailCurve, tailPart } from './beast-plan.js';
import { beastSkull } from './beast-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';

/** @type {import('./beast-skull.js').BeastHead} */
const HEAD = {
  long: 0.64,
  slope: 0.3,
  gape: 0,
  hinge: [0, -0.12, 0.3],
  lipFrom: 0.72,
  crown: [
    [-0.08, 0.12, -0.2, 0.22],
    [0.08, 0.235, -0.29, 0.29],
    [0.24, 0.275, -0.3, 0.305],
    [0.4, 0.262, -0.27, 0.275],
    [0.54, 0.22, -0.225, 0.22],
    [0.68, 0.165, -0.18, 0.165],
    [0.8, 0.115, -0.15, 0.125],
    [0.9, 0.075, -0.11, 0.09],
    [0.97, 0.04, -0.05, 0.05],
  ],
  flesh: [
    [
      [0.2, -0.06, 0.2, 0.15],
      [0.19, -0.09, 0.4, 0.12],
      [0.12, -0.08, 0.6, 0.09],
    ],
    [
      [0.06, -0.01, 0.92, 0.05],
      [0.085, -0.02, 0.84, 0.065],
      [0.1, -0.03, 0.72, 0.06],
    ],
  ],
  thick: [0.14, 0.05],
  hollows: [],
  lip: [
    [0.02, -0.075, 0.93, 0.03],
    [0.06, -0.1, 0.87, 0.034],
    [0.085, -0.13, 0.78, 0.034],
    [0.1, -0.15, 0.7, 0.036],
  ],
  throat: [
    [0, -0.2, 0.55, 0.08],
    [0, -0.26, 0.35, 0.15],
    [0, -0.28, 0.1, 0.22],
  ],
  nose: {
    at: [0, 0.012, 0.975],
    r: [0.034, 0.028, 0.028],
    wing: [0.018, 0.006, 0.98],
    wingR: [0.02, 0.022, 0.022],
    nostril: [0.018, 0.004, 1.004],
    nostrilR: [0.008, 0.006, 0.012],
    slit: [
      [0, -0.02, 0.995, 0.004],
      [0, -0.09, 0.95, 0.007],
    ],
  },
  // a black bead that stands out of the head
  eye: {
    at: [0.198, 0.13, 0.52],
    r: 0.056,
    look: [0.82, 0.32, 0.47],
    open: [0.98, 0.86, 0.8],
    tilt: 0.1,
    pupil: [0.5, 0.5],
    iris: [0.012, 0.008, 0.007],
    irisSize: 0.98,
    socket: 0.04,
    droop: 0.02,
    hood: 0,
  },
  ear: {
    at: [0.2, 0.2, 0.2],
    root: [0.08, 0.06, 0.06],
    shell: {
      width: 0.3,
      height: 0.36,
      cup: 0.2,
      tip: 1,
      lean: 0.02,
      tilt: 0.06,
      slope: 0.2,
      thick: 0.016,
      fur: 0,
      up: [0.55, 0.8, -0.24],
      front: [0.55, 0.1, 0.83],
      fold: 1,
      bend: 0,
      root: 0.62,
    },
  },
  upper: [[0.018, -0.1, 0.93, 0.07, 0.03]],
  whiskers: {
    pads: [
      [0.045, 0.02, 0.93, 4, 0.25],
      [0.045, -0.005, 0.93, 4, 0.02],
      [0.045, -0.03, 0.92, 4, -0.22],
    ],
    step: [0.014, 0, -0.035],
    long: [0.3, 0.75],
    half: 0.0024,
    colour: [0.2, 0.18, 0.16],
  },
};

/**
 * The table of a rat's head, the same for every build.
 *
 * @returns {object} The table (`BeastHead`).
 */
const murineHead = () => HEAD;

/**
 * Where a rat's joints and landmarks are, [height, place along the body] each.
 *
 * @param {object} build The animal's build.
 * @returns {object} The landmarks by name.
 */
function murineLandmarks(build) {
  const fore = 0.55 * build.long,
    hind = -0.72 * build.long,
    neck = [0.5, fore + 0.12];
  return {
    fore,
    hind,
    paw: build.paw,
    floor: 0.17,
    sx: 0.2 * build.girth,
    hx: 0.27 * build.girth,
    blade: [0.62, fore - 0.05],
    shoulder: [0.42, fore + 0.1],
    elbow: [0.29, fore - 0.08],
    wrist: [0.085, fore + 0.03],
    knuckle: [0.035, fore + 0.09],
    pad: [0, fore + 0.13],
    hip: [0.52, hind + 0.02],
    stifle: [0.4, hind + 0.33],
    hock: [0.085, hind - 0.02],
    heel: [0.03, hind + 0.28],
    hindPad: [0, hind + 0.36],
    neck,
    poll: [0.54, fore + 0.33],
    dock: [0.36, hind - 0.34],
    root: [0.52, (fore + hind) / 2],
    loin: [0.6, hind + 0.4],
    back: [0.52, fore - 0.3],
    ribs: [0.42, fore - 0.22],
  };
}

/**
 * A rat's tail: down from the rump to the ground, and out along it.
 *
 * @param {object} p The animal's build.
 */
const murineTail = (A, p) =>
  tailCurve(A.dock, {
    long: 2.35 * p.tail[0],
    slopes: [-0.35, -0.32, -0.05, 0.02, 0.05, 0.0],
    round: [0.085, 0.066, 0.055, 0.045, 0.034, 0.018],
  });

function body(A, p) {
  const { fore, hind } = A,
    { hips, chest, root, ribs, neck, neck2, neck3, head } = BONE,
    w = p.girth,
    ring = (z, top, foot, half, mid, above = 2, below = 2.1) => [mid, z, top - mid, mid - foot, half * w, above, below];
  return [
    {
      loft: [
        ring(hind - 0.4, 0.43, 0.28, 0.07, 0.355),
        ring(hind - 0.31, 0.56, 0.22, 0.18, 0.39),
        ring(hind - 0.16, 0.75, 0.16, 0.3, 0.44),
        ring(hind + 0.05, 0.91, 0.12, 0.375, 0.48),
        ring(hind + 0.3, 0.985, 0.1, 0.4, 0.5),
        ring(hind + 0.55, 0.965, 0.1, 0.395, 0.49),
        ring(hind + 0.8, 0.885, 0.12, 0.36, 0.47),
        ring(fore - 0.25, 0.8, 0.15, 0.315, 0.46),
        ring(fore - 0.05, 0.745, 0.19, 0.275, 0.46),
        ring(fore + 0.12, 0.72, 0.24, 0.245, 0.47),
        ring(fore + 0.27, 0.71, 0.29, 0.215, 0.5),
        ring(fore + 0.4, 0.66, 0.36, 0.16, 0.52),
      ],
      bone: [hips, hips, hips, hips, hips, root, root, ribs, chest, neck, neck2, neck3],
    },
    {
      muscle: [
        [0.03, 0.62, fore - 0.1, 0.1],
        [0.03, 0.58, fore + 0.15, 0.1],
        [0.03, 0.56, fore + 0.36, 0.09],
      ],
      k: 0.1,
      bone: [chest, neck2, head],
    },
  ];
}

// A narrow foot of long separate toes: from the wrist or the heel to their ends.
function foot(x, joint, ball, bone, { half, toes, r }) {
  return toes.map(([across, reach]) => ({
    muscle: [
      [x + across * half * 0.45, joint[0], joint[1], r * 1.15],
      [x + across * half * 0.75, ball[0], ball[1], r],
      [x + across * half * 1.15, 0.024, ball[1] + reach * 0.55, r * 0.82],
      [x + across * half * 1.3, 0.018, ball[1] + reach, r * 0.6],
    ],
    k: 0.012,
    paired: true,
    bone: [bone - 1, bone, bone, bone],
  }));
}

/**
 * The toes of a rat's paws, each its place across and how far it reaches, as shares of the paw: the fore paw's (`HIND_TOES`: the hind
 * one's).
 */
const FORE_TOES = [
    [-0.8, 0.09],
    [-0.27, 0.115],
    [0.3, 0.115],
    [0.85, 0.085],
  ],
  HIND_TOES = [
    [-0.95, 0.1],
    [-0.48, 0.155],
    [0, 0.165],
    [0.48, 0.155],
    [0.95, 0.095],
  ];

function legs(A, p) {
  const x = A.sx,
    i = LEGS[1],
    hx = A.hx,
    j = LEGS[3],
    { scapula, hips } = BONE,
    boneScale = p.bone;
  return [
    {
      muscle: [
        [x - 0.04, A.blade[0] - 0.06, A.blade[1], 0.11],
        [x, A.shoulder[0], A.shoulder[1] - 0.04, 0.115],
        [x + 0.015, A.elbow[0] + 0.02, A.elbow[1] + 0.01, 0.09 * boneScale],
      ],
      k: 0.09,
      bone: [scapula, i, i],
    },
    {
      muscle: [
        [x + 0.015, A.elbow[0], A.elbow[1], 0.082 * boneScale],
        [x + 0.01, 0.19, A.elbow[1] + 0.06, 0.06 * boneScale],
        [x, A.wrist[0] + 0.01, A.wrist[1], 0.04 * boneScale],
      ],
      k: 0.05,
      bone: [i + 1, i + 1, i + 2],
    },
    ...foot(x, A.wrist, A.knuckle, i + 3, { half: 0.055, toes: FORE_TOES, r: 0.026 }),
    // the thigh is a great round under the flank
    { ball: [hx - 0.02, 0.42, A.hind + 0.14], r: [0.16 * boneScale, 0.24, 0.27], tilt: 0.25, k: 0.1, bone: [hips, j] },
    {
      muscle: [
        [hx + 0.02, A.stifle[0] - 0.04, A.stifle[1] - 0.08, 0.1 * boneScale],
        [hx + 0.02, 0.24, A.hind + 0.14, 0.09 * boneScale],
        [hx + 0.005, A.hock[0] + 0.03, A.hock[1] + 0.03, 0.045 * boneScale],
      ],
      k: 0.06,
      bone: [j, j + 1, j + 1],
    },
    {
      muscle: [
        [hx, 0.055, A.hock[1] - 0.01, 0.04],
        [hx, 0.042, lerp(A.hock[1], A.heel[1], 0.5), 0.038],
        [hx, 0.036, A.heel[1] - 0.02, 0.036],
      ],
      flat: 1.25,
      k: 0.03,
      bone: [j + 2, j + 2, j + 2],
    },
    ...foot(hx, [0.036, A.heel[1] - 0.05], [0.032, A.heel[1]], j + 3, { half: 0.06, toes: HIND_TOES, r: 0.026 }),
  ];
}

/**
 * A rat of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 *
 * @param {object} p The animal's build.
 */
function murinePlan(p) {
  const A = murineLandmarks(p),
    field = createCreatureField([...body(A, p), ...legs(A, p), tailPart(murineTail(A, p), 0.03), ...beastSkull(A, HEAD)], { axes: 3 });
  return beastPlan(field, A, HEAD, {
    grain: 0.024,
    fine: 0.0105,
    paws: 0.075,
    supple: (x, y, z) => (y < 0.12 ? 0.02 : 0.08 + 0.06 * sstep(A.fore - 0.1, A.fore + 0.2, z)),
  });
}

export { FORE_TOES, HIND_TOES, murineHead, murineLandmarks, murinePlan, murineTail };
