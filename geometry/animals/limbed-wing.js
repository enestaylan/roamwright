/**
 * A wing as a limbed beast carries it, beside its limbs and not in place of one: an arm rooted behind the shoulder, with flesh on it as on any other limb,
 * whose fingers have grown out into struts with sheets of skin between them (saurian-wing.js draws those).
 *
 * ```js
 * const [wing] = DRAKE.wings;
 * const bones = wingBones(wing, 0); // the names of the first pair's bones
 * ```
 *
 * @level part
 * @need wings on a beast that also has its four legs
 * @module
 */

/**
 * @typedef {object} LimbedWingArm The arm that carries a wing, its lengths in hip heights and spread as in flight.
 * @property {number[][]} at The shoulder, the elbow and the wrist of the right one, [x, y, z].
 * @property {number[]} flesh Radii: at the shoulder, half way along the upper length, below the elbow, and at the wrist.
 * @property {number[][]} [blade] Where its flesh is rooted in the trunk, one or more [x, y, z, radius].
 * @property {'hips' | 'spine' | 'chest'} [on] The bone of the trunk it hangs from ('chest').
 *
 * @typedef {import('./saurian-wing.js').SaurianWing & {
 *   arm: LimbedWingArm,
 *   folded?: Object<string, [number[], number[]]>,
 * }} LimbedWing Its sheets as a saurian's, with two fingers or more; and how each of its lengths lies when it is shut (rendering/animals/wing-fold.js).
 */

/** What the bones of a beast's pairs of wings are called by, the foremost pair first. */
const PAIRS = ['wing', 'wingb', 'wingc', 'wingd', 'winge', 'wingf', 'wingg', 'wingh'];

/**
 * The names of the fingers of one pair, the leading one first, without their side.
 *
 * @param {LimbedWing} wing The wing as numbers. @param {number} pair Which pair, 0 the foremost.
 * @returns {string[]} As many as it has tips.
 */
const wingFingers = ({ tips }, pair) => tips.map((_, i) => PAIRS[pair] + (i + 1));

/**
 * The name on a limbed beast of each bone of a saurian's wing: the sheet to the flank hangs from `grip`, a bone of its own that shrinks as it folds.
 *
 * @param {LimbedWing} wing The wing as numbers. @param {number} pair Which pair, 0 the foremost.
 * @returns {Object<string, string>} By `arm`, `fore`, `hand`, `grip`, and `wing1` and on for its fingers; without their side.
 */
const wingBones = (wing, pair) => ({
  arm: PAIRS[pair] + 'Upper',
  fore: PAIRS[pair] + 'Lower',
  hand: PAIRS[pair] + 'Wrist',
  grip: PAIRS[pair] + 'Digits',
  ...Object.fromEntries(wingFingers(wing, pair).map((name, i) => ['wing' + (i + 1), name])),
});

/**
 * The arm of a wing as one more limb of its beast, one that hangs and bears nothing.
 *
 * @param {LimbedWing} wing The wing as numbers. @param {number} pair Which pair, 0 the foremost.
 * @returns {import('./limbed-landmarks.js').LimbedLimb} The limb, whose palm is the root of the fingers.
 */
function wingArm({ arm, tips }, pair) {
  const [shoulder, elbow, wrist] = arm.at,
    long = Math.hypot(...tips[1].map((v, i) => v - wrist[i])),
    palm = wrist.map((v, i) => v + (0.05 * (tips[1][i] - v)) / long);
  return {
    name: PAIRS[pair],
    on: arm.on ?? 'chest',
    at: [shoulder, elbow, wrist, palm],
    flesh: arm.flesh,
    blade: arm.blade,
    hangs: true,
    palmWide: 1,
  };
}

/**
 * What `saurianWings` hangs its sheets from, for a wing that grows beside the limbs.
 *
 * @param {string[]} bones The names of the build's bones in their order (`limbedBones`).
 * @param {LimbedWing} wing The wing as numbers. @param {number} pair Which pair, 0 the foremost.
 * @returns {import('./saurian-wing.js').WingFrame} The frame.
 */
function wingFrame(bones, wing, pair) {
  const [shoulder, elbow, wrist] = wing.arm.at;
  return { wing, bone: name => bones.indexOf(name), named: wingBones(wing, pair), shoulder, elbow, wrist, wristWide: wing.arm.flesh[3] };
}

/** How many pairs of wings one beast may have. */
const MOST_WINGS = PAIRS.length;

export { MOST_WINGS, wingArm, wingBones, wingFingers, wingFrame };
