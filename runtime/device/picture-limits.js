/**
 * The most that is ever drawn, on every level of quality: on a desk a picture of 3840 x 2160, on a phone one of 1920 x 1080, and sixty of them a
 * second. They are ceilings: a screen of fewer dots is drawn at its own.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { createFrameCap, drawnRatio, pictureLimit } from 'roamwright/runtime/device/picture-limits.js';
 *
 * const limit = pictureLimit({ kind: 'desktop' });
 * assert.equal(drawnRatio(3008, 1692, 2, limit) * 3008, 3840); // a screen of 6016 x 3384
 * assert.equal(drawnRatio(1366, 768, 1, limit), 1);
 * const isDue = createFrameCap();
 * assert.deepEqual([0, 8.3, 16.7, 25, 33.3].map(isDue), [true, false, true, false, true]); // a screen of 120 Hz
 * ```
 *
 * @level matter
 * @need the largest picture and the most frames a world draws, on a desk and on a phone
 * @module
 */

/** The largest picture by the device it is shown on, in the screen's own pixels: its long side and its short one, whichever way it is held. */
export const PICTURE_LIMITS = Object.freeze({
  desk: Object.freeze({ width: 3840, height: 2160 }),
  phone: Object.freeze({ width: 1920, height: 1080 }),
});
/** The most frames drawn in a second. */
export const MOST_FRAMES = 60;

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

const NEAR = 0.94; // of a frame's time: a screen this slow has no refresh to spare
const EARLY = 1; // milliseconds by which a refresh may come before its time

/**
 * Passes over the refreshes that would make more frames than `most` a second, so that a screen of 120 or 144 Hz costs no more than one of 60.
 * A screen of 60 Hz or fewer shows a frame at each refresh.
 *
 * @param {number} [most=MOST_FRAMES] Frames a second; Infinity for every refresh.
 * @returns {(now: number) => boolean} Asked at each refresh with its time in milliseconds: whether a frame is drawn at this one.
 */
export function createFrameCap(most = MOST_FRAMES) {
  const each = 1000 / most;
  let before = -Infinity, // the last refresh
    due = -Infinity; // when the next frame is
  return function isDue(now) {
    const gap = now - before;
    before = now;
    if (gap < each * NEAR && now < due - EARLY) return false;
    due = due <= now && now - due < each ? due + each : now + each; // an even rate, and no run of frames after a late one
    return true;
  };
}
