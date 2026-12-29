/**
 * At most sixty frames a second, on every level of quality: a screen of 120 or 144 Hz costs no more than one of 60.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { createFrameCap } from 'roamwright/runtime/frames/frame-cap.js';
 *
 * const isDue = createFrameCap();
 * assert.deepEqual([0, 8.3, 16.7, 25, 33.3].map(isDue), [true, false, true, false, true]); // a screen of 120 Hz
 * ```
 *
 * @level matter
 * @need no more than sixty frames a second on a screen that shows more
 * @module
 */

/** The most frames drawn in a second. */
export const MOST_FRAMES = 60;

const NEAR = 0.94; // of a frame's time: a screen this slow has no refresh to spare
const EARLY = 1; // milliseconds by which a refresh may come before its time

/**
 * Passes over the refreshes that would make more frames than `most` a second. A screen of 60 Hz or fewer shows a frame at each refresh.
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
    // an even rate: a frame drawn early does not bring the next one forward, and a late one is not followed by a run of them
    due = Math.abs(now - due) < each ? due + each : now + each;
    return true;
  };
}
