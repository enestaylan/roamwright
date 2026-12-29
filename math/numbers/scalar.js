/**
 * The small sums everything else is written with: limits, blends, soft steps, angles and masks.
 *
 * ```js
 * const share = sstep(10, 30, 18); // 0 up to 10, 1 from 30 on, smooth between
 * const height = lerp(2, 8, clamp(share, 0, 1));
 * ```
 *
 * @level matter
 * @need to hold a number between two others, blend two, or ease from one to the other
 * @module
 */

/**
 * Holds a value between two limits.
 *
 * @param {number} value The value.
 * @param {number} minimum The least it may be.
 * @param {number} maximum The most; it has to be no less than `minimum`.
 * @returns {number} The value, or the limit it passed.
 */
const clamp = (value, minimum, maximum) => (value < minimum ? minimum : value > maximum ? maximum : value);
/**
 * The value a share of the way from one number to another. It does not stop at the ends: a share over 1 goes past `end`.
 *
 * @param {number} start The value at 0.
 * @param {number} end The value at 1.
 * @param {number} fraction How far along.
 * @returns {number} The value there.
 */
const lerp = (start, end, fraction) => start + (end - start) * fraction;
/**
 * Ease from 0 at start to 1 at end. Reverse the endpoints for a falling transition.
 *
 * @param {number} start Where it is still 0.
 * @param {number} end Where it has come to 1.
 * @param {number} x Where between them.
 * @returns {number} 0 to 1, flat at both ends (a smooth step).
 */
const sstep = (start, end, x) => {
  const t = clamp((x - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};
/**
 * The less of two distances, rounded where they meet, so that two solids melt into one another.
 *
 * @param {number} a How far the one is.
 * @param {number} b And the other.
 * @param {number} k How far from their meeting the rounding begins, in the same unit.
 * @returns {number}
 */
const melted = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** A whole turn in radians. */
const TAU = Math.PI * 2;
/**
 * Signed shortest angular difference `a - b` wrapped into `[-PI, PI)` (radians).
 *
 * @param {number} a The angle to come to.
 * @param {number} b The angle to turn from.
 * @returns {number} What to add to `b` to face as `a` does, by the shorter way.
 */
const angleDiff = (a, b) => ((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
/**
 * 1 inside the rectangle f (centre x, z, half sizes hx, hz), falling to 0 over a margin m outside it.
 *
 * @param {number} x The point asked about; `z` with it, metres.
 * @param {{ x: number, z: number, hx: number, hz: number }} f The rectangle, square to the axes.
 * @param {number} m The margin, metres.
 * @returns {number} 0 to 1.
 */
const rectMask = (x, z, f, m) => sstep(f.hx + m, f.hx, Math.abs(x - f.x)) * sstep(f.hz + m, f.hz, Math.abs(z - f.z));

/**
 * A value moved towards another by no more than a step; it stops there.
 *
 * @param {number} now
 * @param {number} goal
 * @param {number} most The longest step, 0 or more.
 * @returns {number}
 */
const stepTowards = (now, goal, most) => (now < goal ? Math.min(goal, now + most) : Math.max(goal, now - most));

/**
 * A share eased at both ends: {@link sstep} of what already lies from 0 to 1, without the clamp.
 *
 * @param {number} share From 0 to 1.
 * @returns {number} 0 to 1, flat at either end.
 */
const eased = share => share * share * (3 - 2 * share);

/**
 * A bell-shaped rise round 0 (a Gaussian): how much of a muscle, a dent or a bulge is left at a distance from its middle.
 *
 * @param {number} off The distance from its middle.
 * @param {number} wide Where it has fallen to about a third (1/e), in the same unit.
 * @returns {number} 1 at the middle, falling to 0 both ways.
 */
const bell = (off, wide) => Math.exp(-((off / wide) ** 2));

/**
 * A level top with a rounded fall on either side of it: a swell between two places.
 *
 * @param {number} value
 * @param {number} from Where its top begins, and
 * @param {number} to where it ends.
 * @param {number} fade How far beyond either it is down to 0.
 * @returns {number} 1 along the top, 0 past the falls.
 */
const plateau = (value, from, to, fade) => Math.cos((Math.PI / 2) * clamp(Math.max(from - value, value - to) / fade, 0, 1)) ** 2;

/**
 * What is left of a number over the whole one below it: a phase wrapped to a turn.
 *
 * @param {number} x
 * @returns {number} From 0 up to 1, also of a number below 0.
 */
const fraction = x => x - Math.floor(x);

/**
 * The nearest whole number a byte can hold.
 *
 * @param {number} value
 * @returns {number} From 0 to 255.
 */
const toByte = value => clamp(Math.round(value), 0, 255);

export { angleDiff, bell, clamp, eased, fraction, lerp, melted, plateau, rectMask, sstep, stepTowards, TAU, toByte };
