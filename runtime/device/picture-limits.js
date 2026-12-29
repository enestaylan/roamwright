/**
 * The largest picture that is ever drawn, on every level of quality: on a desk 3840 x 2160, on a phone 1920 x 1080. They are ceilings: a screen of
 * fewer dots is drawn at its own. The most frames a second are in {@link runtime/frames/frame-cap | frame-cap}.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { drawnRatio, pictureLimit } from 'roamwright/runtime/device/picture-limits.js';
 *
 * const limit = pictureLimit({ kind: 'desktop' });
 * assert.equal(drawnRatio(3008, 1692, 2, limit) * 3008, 3840); // a screen of 6016 x 3384
 * assert.equal(drawnRatio(1366, 768, 1, limit), 1);
 * ```
 *
 * @level matter
 * @need the largest picture a world draws, on a desk and on a phone
 * @module
 */

/** The largest picture by the device it is shown on, in the screen's own pixels: its long side and its short one, whichever way it is held. */
export const PICTURE_LIMITS = Object.freeze({
  desk: Object.freeze({ width: 3840, height: 2160 }),
  phone: Object.freeze({ width: 1920, height: 1080 }),
});
/**
 * The largest picture for a device. A tablet has a desk's.
 *
 * @param {{ kind: string }} device As `readDevice` tells it.
 * @param {{ desk: { width: number, height: number }, phone: { width: number, height: number } }} [limits=PICTURE_LIMITS]
 * @returns {{ width: number, height: number }}
 */
export const pictureLimit = ({ kind }, limits = PICTURE_LIMITS) => (kind === 'phone' ? limits.phone : limits.desk);

/**
 * How many pixels are drawn to one of the page's: as many as the screen has, and no more than the limit allows. The shape of the page is kept.
 *
 * @param {number} width The page's, in its own pixels.
 * @param {number} height
 * @param {number} density The screen's pixels to one of the page's.
 * @param {number | { width: number, height: number }} [limit=Infinity] The most pixels in all, or the longest long side and short side.
 * @returns {number}
 */
export function drawnRatio(width, height, density, limit = Infinity) {
  if (typeof limit === 'number') return Math.min(density, Math.sqrt(limit / (width * height)));
  const [long, short] = [Math.max(limit.width, limit.height), Math.min(limit.width, limit.height)];
  return Math.min(density, long / Math.max(width, height), short / Math.min(width, height));
}
