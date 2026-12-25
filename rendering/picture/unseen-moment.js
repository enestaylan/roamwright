/**
 * Tells the moments at which a picture may change without anybody seeing it change: while the lens turns fast, and at a cut.
 *
 * ```js
 * const isUnseen = createUnseenMoment({ camera });
 * if (isUnseen(performance.now())) drawMore(); // asked once a frame
 * ```
 *
 * @level part
 * @need a change of the picture that nobody sees happen
 * @module
 */
import { createShotCuts } from './shot-cuts.js';

const GAP_MS = 250; // asked again after longer than this it has nothing to compare with

/**
 * Watches a camera for the moments in which the whole picture is new to the eye anyway.
 *
 * @param {object} options
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {number} [options.degreesPerSecond=30] A turn at least this fast hides a change of the picture.
 * @param {{ poll: () => boolean }} [options.cuts] What tells a cut, polled once a frame.
 * @returns {(now: number) => boolean} Asked once a frame with the frame's time in milliseconds; the first of several frames is never such
 *   a moment.
 */
export function createUnseenMoment({ camera, degreesPerSecond = 30, cuts = createShotCuts({ camera }) }) {
  const last = camera.quaternion.clone();
  let askedAt = -Infinity;
  return function isUnseen(now) {
    const passed = now - askedAt,
      isCut = cuts.poll(),
      degrees = (last.angleTo(camera.quaternion) * 180) / Math.PI;
    last.copy(camera.quaternion);
    askedAt = now;
    return passed > 0 && passed < GAP_MS && (isCut || degrees * 1000 >= degreesPerSecond * passed);
  };
}
