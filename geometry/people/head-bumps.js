/**
 * The small forms a face is modelled with: a rise that falls away on both sides, and two surfaces that melt into each other.
 *
 * @level matter
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';

/** How many of its widths from its middle a rise is taken to be flat: a head asks for thousands of them. */
const FAR = 3.2; // breadths from its middle past which a bump is nothing: a head asks for these thousands of times
/**
 * A rise that falls away on both sides.
 *
 * @param {number} v Where it is asked for. @param {number} at Where its top is. @param {number} wide How far it reaches.
 * @returns {number} 1 at the top, down to 0.
 */
function bump(v, at, wide) {
  const scaledOffset = (v - at) / wide;
  return scaledOffset > FAR || scaledOffset < -FAR ? 0 : Math.exp(-scaledOffset * scaledOffset);
}

/**
 * The larger of two heights, rounded where they meet.
 *
 * @param {number} firstValue @param {number} secondValue
 * @param {number} blendWidth Within what difference they melt into each other.
 * @returns {number}
 */
function smoothMax(firstValue, secondValue, blendWidth) {
  const h = clamp(0.5 + (firstValue - secondValue) / (2 * blendWidth), 0, 1);
  return lerp(secondValue, firstValue, h) + blendWidth * h * (1 - h);
}

/**
 * How far a point lies from a line, and how far along it.
 *
 * @param {number} x The point. @param {number} y
 * @param {number[]} line Where the line begins and where it ends: `[ax, ay, bx, by]`.
 * @param {number[]} out Given the distance, positive to the outside of the face, and the share of the line's length.
 */
function fromLine(x, y, [ax, ay, bx, by], out) {
  const dx = bx - ax,
    dy = by - ay,
    len = Math.hypot(dx, dy),
    along = ((x - ax) * dx + (y - ay) * dy) / (len * len);
  out[0] = ((x - ax) * -dy + (y - ay) * dx) / len;
  out[1] = along;
}

export { bump, FAR, fromLine, smoothMax };
