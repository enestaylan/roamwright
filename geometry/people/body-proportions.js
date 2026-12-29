/**
 * The proportions a look can name for its body (`proportions`), where its breadth alone (`w`) would only make it stout: how many of
 * its own heads tall it stands, how broad and how deep it is at each height of the trunk, how thick its neck and limbs are and how
 * large its hands. Each is a share of what the body has without it, but `heads`, which is a count; each is held within what a
 * person's or a giant's body can be, and one left out changes nothing.
 *
 * A giant that is only a man made larger is stout and small-headed: a tall man's head is hardly larger than a short one's, and a
 * heavy build goes to the waist first. One that is meant to be well made names `heads` (a grown man stands about 7.5, a massive
 * or heroic figure 7 to 7.25), broader `shoulders` and `slope`, a deeper chest (`depth`) and a narrower `waist`.
 *
 * The lengths of arms and legs are not among them: every step, grip and seat is solved on one skeleton (geometry/bodies/figure-bones.js).
 *
 * ```js
 * const proportions = proportionsOf({ proportions: { shoulders: 1.15, heads: 7 } }); // held within what a body can be
 * ```
 *
 * @level part
 * @need a person who is not of the common build: long legs, broad shoulders, a short neck, a child's head
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} BodyProportions
 * @property {number} [heads] - How many of its own heads tall the figure stands. Without it a tall figure's head hardly grows with it.
 * @property {number} [shoulders] - The breadth of the shoulders, and how far out the arms hang from.
 * @property {number} [slope] - How far out the slope from the neck to the shoulders (the trapezius) is filled.
 * @property {number} [square] - How square the shoulders are: at 2 their ends stand 4 cm higher than a middling person's, and under 1 they slope.
 * @property {number} [chest] - The breadth of the ribs and of the broad muscles of the back.
 * @property {number} [depth] - The depth of the chest, front to back.
 * @property {number} [waist] - The girth of the waist.
 * @property {number} [hips] - The girth of the hips and the seat.
 * @property {number} [neck] - The girth of the neck.
 * @property {number} [neckLong] - The neck's length, from the skull to the seventh vertebra.
 * @property {number} [neckLean] - How far it leans forward: 1 a middling person's twenty degrees, 0 upright, more an old one's or a stooping one's.
 * @property {number} [arms] - The girth of the arms.
 * @property {number} [legs] - The girth of the legs.
 * @property {number} [hands] - The size of the hands.
 * @property {number} [muscle] - How much of a man's muscles shows: 1 a champion's; bare, one who names none shows a middling man's (body-muscles.js).
 */

/** The least and the most of each proportion. @type {Object<string, [number, number]>} */
const PROPORTION_LIMITS = {
  heads: [5.5, 9],
  shoulders: [0.8, 1.35],
  slope: [0.8, 1.6],
  square: [0.5, 2],
  chest: [0.8, 1.3],
  depth: [0.8, 1.35],
  waist: [0.7, 1.3],
  hips: [0.8, 1.25],
  neck: [0.75, 1.5],
  neckLong: [0.6, 1.5],
  neckLean: [0, 1.9],
  arms: [0.7, 1.4],
  legs: [0.7, 1.35],
  hands: [0.8, 1.35],
  muscle: [0, 1.4],
};
const NAMES = Object.keys(PROPORTION_LIMITS),
  COUNTED = ['heads', 'muscle']; // which are no share of what the body has, and are left out where they are not named

// A middling neck: metres from the skull to the seventh vertebra, and how far forward of upright it leans (radians).
const NECK = { long: 0.085, lean: 0.35 };

// Where each girth of the trunk tells, from the neck down: [height on the sculpted body, what the breadth there takes, what the depth
// there takes]. Between two rows the one passes smoothly into the other.
const TRUNK = [
  [1.6, null, null],
  [1.52, null, null],
  [1.43, 'shoulders', 'depth'],
  [1.36, 'chest', 'depth'],
  [1.06, 'waist', 'waist'],
  [0.92, 'hips', 'hips'],
];
// Where the girth of an arm is flesh and where bone: [metres down it from the shoulder's joint, the share of its girth's change told there].
const ARM = [
  [0, 1],
  [0.09, 1.5],
  [0.2, 1.15],
  [0.32, 0.75],
  [0.4, 0.95],
  [0.5, 0.8],
  [0.62, 0.5],
];

/**
 * The proportions a look names, held within their limits.
 *
 * @param {{ proportions?: BodyProportions }} look
 * @returns {?Required<Omit<BodyProportions, 'heads' | 'muscle'>> & { heads?: number, muscle?: number }} Every girth, 1 where the look says nothing, and `heads` and `muscle` if they are named; null for a look that names none.
 * @throws {Error} When it names one there is not.
 */
function proportionsOf({ proportions }) {
  if (!proportions) return null;
  const out = {};
  for (const name of NAMES) if (!COUNTED.includes(name)) out[name] = 1;
  for (const [name, value] of Object.entries(proportions)) {
    if (!PROPORTION_LIMITS[name]) throw new Error(`A body has no proportion "${name}": it is one of ${NAMES.join(', ')}`);
    out[name] = clamp(value, ...PROPORTION_LIMITS[name]);
  }
  return out;
}

/**
 * How much broader and deeper the trunk of a body of these proportions is at a height.
 *
 * @param {object} proportions - proportionsOf's.
 * @param {number} y - The height on the sculpted body, metres.
 * @param {number[]} out - Written: the share of the breadth, and of the depth.
 * @returns {number[]} `out`.
 */
function trunkShares(proportions, y, out) {
  let i = 1;
  while (i < TRUNK.length - 1 && TRUNK[i][0] > y) i++;
  const above = TRUNK[i - 1],
    below = TRUNK[i],
    t = sstep(above[0], below[0], y);
  for (const k of [0, 1]) out[k] = lerp(proportions[above[k + 1]] ?? 1, proportions[below[k + 1]] ?? 1, t);
  return out;
}

/**
 * How much thicker an arm of a girth is at a place down it: most over the shoulder's cap and below the elbow, where the muscles are, and
 * little at the elbow and the wrist, where there is bone.
 *
 * @param {number} arms - The proportion.
 * @param {number} s - Metres down the arm from the shoulder's joint.
 * @returns {number}
 */
function armShareAt(arms, s) {
  let i = 1;
  while (i < ARM.length - 1 && ARM[i][0] < s) i++;
  return 1 + (arms - 1) * lerp(ARM[i - 1][1], ARM[i][1], sstep(ARM[i - 1][0], ARM[i][0], s));
}

/**
 * How far a head stands from where a middling neck carries it. The skin of the neck needs no making anew: it is drawn out between the
 * head and the chest as it is when a neck bends (motion/bodies/neck-turn.js).
 *
 * @param {?{ neckLong?: number, neckLean?: number }} proportions - proportionsOf's.
 * @returns {[number, number]} Metres up and forward.
 */
function headOffset(proportions) {
  const { neckLong = 1, neckLean = 1 } = proportions ?? {},
    long = NECK.long * neckLong,
    lean = NECK.lean * neckLean;
  return [long * Math.cos(lean) - NECK.long * Math.cos(NECK.lean), long * Math.sin(lean) - NECK.long * Math.sin(NECK.lean)];
}

export { PROPORTION_LIMITS, armShareAt, headOffset, proportionsOf, trunkShares };
