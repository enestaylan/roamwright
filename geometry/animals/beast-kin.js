/**
 * The clawed beasts that go on the canine's skeleton with bodies of their own (canine-body.js puts them together): what each kin's shape, face, coat
 * and gait are. A build names its kin by `kin` (geometry/animals/animal-canine-breeds.js); one that names none is a canine.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { beastHide } from './beast-coat.js';
import { beastEyes, beastFace, beastPupils } from './beast-face.js';
import { headMarks } from './beast-plan.js';
import { felineLandmarks, felinePaw, felinePlan, felineTail } from './feline-anatomy.js';
import { felineHead } from './feline-head.js';
import { felineGrowth, felineMarks } from './feline-coat.js';
import { foldedWings } from './folded-wings.js';
import { FORE_TOES, HIND_TOES, murineHead, murineLandmarks, murinePlan, murineTail } from './murine-anatomy.js';
import { murineGrowth, murineMarks } from './murine-coat.js';
import { primateLandmarks, primatePlan, primateTail } from './primate-anatomy.js';
import { primateHead } from './primate-head.js';
import { leatherOf, primateGrowth, primateMarks } from './primate-coat.js';
import { swineLandmarks, swinePlan, swineTail } from './swine-anatomy.js';
import { swineGrowth, swineMarks } from './swine-coat.js';
import { swineHead } from './swine-head.js';
import { ursineGrowth, ursineMarks } from './ursine-coat.js';
import { ursineLandmarks, ursinePaw, ursinePlan, ursineTail } from './ursine-anatomy.js';
import { ursineHead } from './ursine-head.js';

/**
 * @typedef {object} BeastKin
 * @property {(p: object) => object} plan Its body as `skinNet` draws it, with its landmarks.
 * @property {(p: object) => object} landmarks
 * @property {(p: object) => import('./beast-skull.js').BeastHead} head
 * @property {(A: object, p: object) => number[][]} tail
 * @property {(A: object, p: object) => number} belly How far its belly is from the ground, in withers heights.
 * @property {object} habits How its legs go, and its gaits (motion/animals/quadruped.js).
 * @property {(p: object) => boolean} [parted] Whether its marks have edges to be drawn hair by hair.
 * @property {(A: object, p: object) => (hind: boolean) => object[]} claws
 * @property {Function} marks @property {(p: object) => object} skin @property {(p: object) => Function} growth Its coat (beast-coat.js).
 */

// A cat walks with its hind foot in the print of the forefoot, its shoulder low and its paws lifted little; it trots on the diagonals and gallops with a
// back that opens and shuts.
const FELINE_HABITS = {
  fore: { heel4: 0.55, fold4: 0.5, sink: 0, give: 0.25, glide: 0.34, behind: -0.02, spread: 0.05, clear: 0.02, ease: 0.97 },
  hind: {
    follow: 0.6,
    heel3: 0.4,
    fold3: 0.1,
    heel4: 0.62,
    fold4: 0.55,
    sink: 0,
    glide: 0,
    paired: true,
    thigh: 0.78,
    spread: 0.12,
    clear: 0.04,
    apart: 0.03,
  },
  crouch: 0.13,
  trunk: { haunch: [0.045, 0.075], chest: [0.03, 0.045], bend: 0.36, late: 0.3 },
  gaits: [
    {
      name: 'walk',
      falls: [0.25, 0.75, 0, 0.5],
      keys: [
        [0.1, 0.66, [0.82, 0.78], [-0.01, -0.014], [0.075, 0.064], [0.9, 0.4], 0.04],
        [0.5, 1.16, [0.66, 0.62], [-0.014, -0.022], [0.09, 0.076], [1.15, 0.54], 0.05],
        [0.66, 1.35, [0.632, 0.592], [-0.016, -0.024], [0.095, 0.081], [1.25, 0.6], 0.054],
      ],
    },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.58, 1.3, [0.548, 0.508], [0.04, 0.04], [0.103, 0.088], [1.35, 0.7], 0.053],
        [0.8, 1.44, [0.52, 0.48], [0.045, 0.045], [0.11, 0.093], [1.4, 0.76], 0.07],
        [1.3, 1.95, [0.44, 0.4], [0.06, 0.06], [0.13, 0.111], [1.51, 0.9], 0.12],
        [1.5, 2.18, [0.412, 0.372], [0.065, 0.065], [0.137, 0.116], [1.55, 0.95], 0.138],
      ],
    },
    {
      name: 'gallop',
      falls: [0.5, 0.62, 0, 0.9],
      keys: [
        [1.3, 2.73, [0.317, 0.327], [0.093, 0.093], [0.188, 0.159], [1.75, 1.2], 0.428],
        [1.8, 3.07, [0.295, 0.305], [0.09, 0.09], [0.2, 0.17], [1.79, 1.27], 0.45],
        [3.4, 4.57, [0.225, 0.235], [0.08, 0.08], [0.24, 0.204], [1.93, 1.47], 0.52],
        [3.6, 4.82, [0.216, 0.226], [0.079, 0.079], [0.245, 0.208], [1.95, 1.5], 0.529],
      ],
    },
  ],
};

const FELINE = {
  plan: felinePlan,
  landmarks: felineLandmarks,
  head: felineHead,
  tail: felineTail,
  belly: (A, p) => A.floor - lerp(0.02, 0.0, p.great),
  habits: FELINE_HABITS,
  marks: felineMarks,
  parted: p => p.mottle > 0,
  growth: felineGrowth,
  skin: p => ({
    nose: p.great > 0.5 || p.patched ? [0.34, 0.15, 0.13] : [0.24, 0.1, 0.085],
    lipLine: 0.75,
    lipRim: 0.8,
    rim: lerp(0.45, 0.85, p.great),
  }),
  // drawn in, a cat's claws show no more than their points
  claws: (A, p) => hind => {
    const { half, long, high, toes } = felinePaw(p, hind),
      x = hind ? A.hx : A.sx,
      z = hind ? A.heel[1] : A.knuckle[1];
    return toes.map(([across, reach]) => ({
      at: [x + across * half, 0.36 * high, z + (reach - 0.1) * long],
      way: [0, -0.6, 0.8],
      long: 0.16 * long,
      thick: 0.1 * half,
      colour: [0.3, 0.26, 0.2],
    }));
  },
};

// A bear sets its whole hind foot down and rolls off its toes, its forepaws turned in; it walks with the two legs of a side nearly together, has no
// fast trot to speak of, and lopes with its back hunched.
const URSINE_HABITS = {
  fore: { heel4: 0.5, fold4: 0.7, sink: 0, glide: 0.24, spread: 0.1, clear: 0.02, ease: 0.97 },
  hind: { follow: 0.12, heel3: 0.75, fold3: 0.35, heel4: 0.35, fold4: 0.2, sink: 0, glide: 0, spread: 0.12, clear: 0.03, apart: 0.02 },
  crouch: 0.05,
  trunk: { haunch: [0.075, 0.06], chest: [0.06, 0.04], bend: 0.26, late: 0.9 },
  gaits: [
    {
      name: 'walk',
      falls: [0.3, 0.8, 0, 0.5],
      keys: [
        [0.1, 0.66, [0.82, 0.78], [-0.012, -0.018], [0.075, 0.064], [0.7, 0.5], 0.03],
        [0.55, 1.22, [0.67, 0.63], [-0.018, -0.026], [0.09, 0.076], [0.89, 0.63], 0.04, [0.32, 0.82, 0, 0.5]],
        [0.8, 1.42, [0.646, 0.606], [-0.02, -0.029], [0.095, 0.081], [1, 0.7], 0.044, [0.33, 0.83, 0, 0.5]],
      ],
    },
    {
      name: 'amble',
      falls: [0.4, 0.9, 0, 0.5],
      keys: [
        [0.7, 1.4, [0.57, 0.53], [0.035, 0.035], [0.11, 0.093], [1.05, 0.7], 0.05],
        [1.15, 1.8, [0.53, 0.5], [0.035, 0.035], [0.11, 0.093], [1.15, 0.9], 0.05],
      ],
    },
    {
      name: 'gallop',
      falls: [0.45, 0.7, 0, 0.8],
      keys: [
        [1.05, 1.85, [0.477, 0.487], [0.053, 0.053], [0.13, 0.11], [1.25, 1], 0.158, [0.43, 0.72, 0, 0.77]],
        [1.3, 2.05, [0.445, 0.455], [0.06, 0.06], [0.14, 0.119], [1.28, 1.04], 0.2],
        [1.8, 2.56, [0.355, 0.365], [0.08, 0.08], [0.17, 0.145], [1.35, 1.12], 0.32, [0.5, 0.64, 0, 0.88]],
        [3, 3.57, [0.275, 0.285], [0.08, 0.08], [0.2, 0.17], [1.5, 1.3], 0.38, [0.5, 0.62, 0, 0.9]],
      ],
    },
  ],
};

const URSINE = {
  plan: ursinePlan,
  landmarks: ursineLandmarks,
  head: ursineHead,
  tail: ursineTail,
  belly: () => 0.35,
  habits: URSINE_HABITS,
  marks: ursineMarks,
  growth: ursineGrowth,
  skin: () => ({ nose: [0.018, 0.015, 0.014], lipLine: 0.75, lipRim: 0.8, rim: 0.9, combed: true, noseTo: 1.55 }),
  // long, blunt and ever out; those of the hind foot are half as long
  claws: (A, p) => hind => {
    const { half, long, high, toes } = ursinePaw(p, hind),
      x = hind ? A.hx : A.sx,
      z = hind ? A.heel[1] - 0.035 : A.knuckle[1] - 0.012;
    return toes.map(([across, reach]) => ({
      at: [x + across * half, 0.42 * high, z + (reach - 0.12) * long],
      way: [0, -0.3, 0.95],
      long: hind ? 0.04 : 0.066,
      thick: 0.2 * half,
      colour: [0.12, 0.095, 0.07],
    }));
  },
};

// A rat runs on quick short steps, its belly low, its heel off the ground as soon as it moves; from a trot it breaks into bounds.
const MURINE_HABITS = {
  fore: { heel4: 0.4, fold4: 0.6, sink: 0, glide: 0.2, spread: 0.08 },
  hind: { follow: 0.2, heel3: 0.1, fold3: 0.1, heel4: 0.25, fold4: 0.1, sink: 0, glide: 0, spread: 0.1 },
  crouch: 0.04,
  trunk: { haunch: [0.05, 0.08], chest: [0.03, 0.05], bend: 0.45, late: 0.3 },
  gaits: [
    {
      name: 'walk',
      falls: [0.25, 0.75, 0, 0.5],
      keys: [
        [0.1, 0.72, [0.77, 0.83], [-0.008, -0.012], [0.07, 0.06], [0.7, 0.5], 0.03],
        [0.6, 1.42, [0.57, 0.63], [-0.012, -0.018], [0.09, 0.076], [0.82, 0.62], 0.05, [0.3, 0.8, 0, 0.5]],
        [0.9, 1.69, [0.535, 0.595], [-0.013, -0.02], [0.097, 0.082], [0.9, 0.7], 0.057, [0.32, 0.82, 0, 0.5]],
      ],
    },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.8, 1.81, [0.492, 0.552], [0.017, 0.017], [0.105, 0.06], [1, 0.8], 0.069],
        [1.1, 2, [0.47, 0.53], [0.02, 0.02], [0.11, 0.06], [1.03, 0.83], 0.08],
        [1.9, 2.6, [0.41, 0.46], [0.03, 0.03], [0.12, 0.06], [1.14, 0.9], 0.11],
      ],
    },
    {
      name: 'gallop',
      falls: [0.5, 0.58, 0, 0.94],
      keys: [
        [1.7, 2.8, [0.38, 0.39], [0.06, 0.06], [0.15, 0.07], [1.3, 1], 0.28, [0.5, 0.6, 0, 0.92]],
        [2.5, 3.91, [0.336, 0.346], [0.073, 0.073], [0.173, 0.08], [1.35, 1.1], 0.333, [0.5, 0.59, 0, 0.93]],
        [3.4, 4.38, [0.315, 0.325], [0.08, 0.08], [0.18, 0.09], [1.39, 1.25], 0.35],
        [6, 6.15, [0.255, 0.265], [0.1, 0.1], [0.2, 0.1], [1.5, 1.4], 0.4, [0.5, 0.56, 0, 0.96]],
      ],
    },
  ],
};
const FLESH = [0.36, 0.2, 0.17];

const MURINE = {
  plan: murinePlan,
  landmarks: murineLandmarks,
  head: murineHead,
  tail: murineTail,
  belly: () => 0.1,
  habits: MURINE_HABITS,
  marks: murineMarks,
  growth: murineGrowth,
  skin: () => ({
    ear: [0.17, 0.105, 0.088],
    nose: [0.3, 0.14, 0.12],
    lipLine: 0.4,
    rim: 0.7,
    bareTail: true,
    tail: [0.24, 0.165, 0.145],
    bareFeet: 0.11,
    feet: FLESH,
  }),
  claws: A => hind =>
    (hind ? HIND_TOES : FORE_TOES).map(([across, reach]) => ({
      at: [(hind ? A.hx : A.sx) + across * (hind ? 0.078 : 0.0715), 0.02, (hind ? A.heel[1] : A.knuckle[1]) + reach - 0.004],
      way: [0, -0.3, 0.95],
      long: 0.03,
      thick: 0.016,
      colour: [0.4, 0.32, 0.25],
    })),
};

// An ape goes on its knuckles and its whole soles, the hind foot set down beside the hand or past it, its legs slow and long; pressed, it gallops with
// both hands down and then both feet between or outside them.
const PRIMATE_HABITS = {
  fore: { heel4: 0.35, fold4: 0.6, sink: 0, glide: 0.2, spread: 0.08, clear: 0.02, ease: 0.97 },
  hind: { follow: 0.15, heel3: 0.7, fold3: 0.3, heel4: 0.3, fold4: 0.2, sink: 0, glide: 0, spread: 0.12, clear: 0.02, apart: 0.02 },
  crouch: 0.1,
  gaits: [
    {
      name: 'walk',
      falls: [0.75, 0.25, 0, 0.5],
      keys: [
        [0.1, 0.66, [0.77, 0.83], [-0.012, -0.018], [0.09, 0.076], [0.7, 0.6], 0.03],
        [0.6, 1.29, [0.59, 0.65], [-0.02, -0.03], [0.11, 0.093], [0.79, 0.69], 0.04, [0.73, 0.23, 0, 0.5]],
        [1, 1.65, [0.49, 0.55], [-0.032, -0.048], [0.13, 0.111], [0.86, 0.76], 0.06, [0.7, 0.2, 0, 0.5]],
        [1.2, 1.82, [0.455, 0.515], [-0.036, -0.054], [0.137, 0.116], [0.9, 0.8], 0.067, [0.69, 0.19, 0, 0.5]],
      ],
    },
    {
      name: 'gallop',
      falls: [0.48, 0.58, 0, 0.88],
      keys: [
        [1.05, 1.91, [0.434, 0.444], [0.073, 0.073], [0.166, 0.141], [1.2, 1.1], 0.192],
        [1.6, 2.15, [0.395, 0.405], [0.08, 0.08], [0.18, 0.153], [1.26, 1.18], 0.22],
        [3, 3.17, [0.285, 0.295], [0.1, 0.1], [0.22, 0.187], [1.4, 1.4], 0.3],
      ],
    },
  ],
};

const PRIMATE = {
  plan: primatePlan,
  landmarks: primateLandmarks,
  head: primateHead,
  tail: primateTail,
  belly: A => A.floor - 0.06,
  habits: PRIMATE_HABITS,
  marks: primateMarks,
  growth: primateGrowth,
  skin: p => ({ nose: null, ear: leatherOf(p), lipLine: 0.35, rim: 0.6, mouth: 0.9, bareFeet: 0.17, feet: leatherOf(p) }),
  claws: () => () => [],
};

// A boar goes on the points of its hooves with short stiff steps, trots with its back level and gallops with all four feet gathered.
const SWINE_HABITS = {
  fore: { heel4: 0.45, fold4: 0.9, sink: 0, glide: 0.18, behind: -0.03, spread: 0.03, clear: 0.02, ease: 0.97 },
  hind: { follow: 0.6, heel3: 0.4, fold3: 0.1, heel4: 0.5, fold4: 0.5, sink: 0, glide: 0, thigh: 0.8, spread: 0.05, clear: 0.02 },
  crouch: 0.03,
  gaits: [
    {
      name: 'walk',
      falls: [0.25, 0.75, 0, 0.5],
      keys: [
        [0.1, 0.64, [0.82, 0.78], [-0.008, -0.012], [0.07, 0.06], [0.8, 0.4], 0.02],
        [0.6, 1.25, [0.65, 0.61], [-0.012, -0.018], [0.09, 0.076], [0.98, 0.54], 0.03, [0.28, 0.78, 0, 0.5]],
        [0.8, 1.42, [0.626, 0.586], [-0.013, -0.02], [0.097, 0.082], [1.05, 0.6], 0.034, [0.29, 0.79, 0, 0.5]],
      ],
    },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.7, 1.42, [0.528, 0.488], [0.026, 0.026], [0.113, 0.096], [1.15, 0.7], 0.023],
        [1, 1.65, [0.5, 0.46], [0.03, 0.03], [0.12, 0.102], [1.2, 0.78], 0.03],
        [1.7, 2.2, [0.42, 0.38], [0.04, 0.04], [0.14, 0.119], [1.32, 0.95], 0.05],
        [1.9, 2.35, [0.397, 0.357], [0.043, 0.043], [0.146, 0.124], [1.35, 1], 0.056],
      ],
    },
    {
      name: 'gallop',
      falls: [0.5, 0.64, 0, 0.9],
      keys: [
        [1.7, 2.37, [0.337, 0.347], [0.067, 0.067], [0.162, 0.137], [1.4, 1.1], 0.183, [0.5, 0.65, 0, 0.9]],
        [2.2, 2.62, [0.315, 0.325], [0.07, 0.07], [0.17, 0.145], [1.44, 1.17], 0.2],
        [4, 3.96, [0.235, 0.245], [0.08, 0.08], [0.2, 0.17], [1.6, 1.4], 0.26, [0.5, 0.62, 0, 0.9]],
      ],
    },
  ],
};

const SWINE = {
  plan: swinePlan,
  landmarks: swineLandmarks,
  head: swineHead,
  tail: swineTail,
  belly: A => A.floor - 0.03,
  habits: SWINE_HABITS,
  marks: swineMarks,
  growth: swineGrowth,
  skin: () => ({
    nose: [0.045, 0.036, 0.034],
    lipLine: 0.75,
    lipRim: 0.8,
    rim: 0.85,
    combed: true,
    bareFeet: 0.055,
    feet: [0.02, 0.017, 0.015],
  }),
  claws: () => () => [],
};

/** The kins by the name a build gives. @type {Record<string, BeastKin>} */
const BEAST_KIN = { cat: FELINE, bear: URSINE, rat: MURINE, ape: PRIMATE, swine: SWINE };

/**
 * What the joints of a skeleton take from a kin's head and tail, in withers heights.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 * @returns {object} The landmarks.
 */
function kinMarks(kin, A, p) {
  return { ...headMarks(A, kin.head(p)), eyes: beastEyes(A, kin.head(p)), tail: kin.tail(A, p) };
}

/**
 * A kin's face laid on the body of `builder`, and the hide of its coat.
 *
 * @param {object} kin The kin (its head, claws and skin).
 * @param {import('./hide-builder.js').HideBuilder} builder The body being built.
 * @param {object} options
 * @param {object} options.look The look of the animal.
 * @param {object} options.landmarks Its landmarks.
 * @param {object} options.coat Its coat's colours.
 * @param {object} options.build The animal's build.
 * @param {number} options.detail The detail: 0 far.
 * @param {object} options.field The body's field.
 * @param {Function} options.skin Gives the colour at a point.
 */
function kinFace(kin, builder, { look, landmarks, build, coat, detail, field, skin }) {
  beastFace(builder, {
    look,
    landmarks,
    headTable: kin.head(build),
    coat,
    detail,
    clawsOf: kin.claws(landmarks, build),
    bareEar: kin.skin(build).ear,
    field,
    skin,
  });
  if (build.wings) foldedWings(builder, landmarks, kin.skin(build).ear ?? coat.dark, detail);
}
/**
 * The hide of a beast of a kin: its coat's colours and marks at every point of its body, as `withSkin` asks for them.
 *
 * @param {object} kin The kin (its head, tail, claws, marks and growth of hair).
 * @param {object} coat The coat's colours.
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @param {number} detail How finely it is drawn: 0 far.
 * @returns {object} What `beastHide` gives.
 */
const kinHide = (kin, coat, A, p, detail) => {
  const { marks } = kin,
    [T, tail, skin, grow] = [kin.head(p), kin.tail(A, p), kin.skin(p), kin.growth(p)];
  return beastHide({ coat, A, p, T, tail, detail, marks, skin, grow, parted: kin.parted?.(p) });
};

/**
 * Where the pupils of a beast of a kin are and how wide, for eyes that catch the light.
 *
 * @param {object} kin The kin.
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @returns {{ at: number[], r: number }[]} The left one's and the right one's, in withers heights.
 */
const kinPupils = (kin, A, p) => {
  const T = kin.head(p),
    [a] = T.eye.pupil;
  return beastPupils(A, T).map(({ at, r }) => ({ at, r: r * lerp(a, 0.26, 0.5) }));
};

export { BEAST_KIN, kinFace, kinHide, kinMarks, kinPupils };
