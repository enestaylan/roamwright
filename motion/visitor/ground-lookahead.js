/**
 * Guesses where somebody on foot will be in a moment, so that what lies there can be built before they come.
 *
 * ```js
 * const ahead = createGroundLookahead({ seconds: 1, maxDistance: 30, smoothing: 4, jumpDistance: 20, maxGap: 0.5 });
 * ```
 *
 * @level matter
 * @need where the visitor will be in a second, to have the ground ready
 * @module
 */

/**
 * Predict planar motion in metres, reusing the returned point between updates.
 *
 * @param {object} options
 * @param {number} options.seconds How far ahead to look, seconds.
 * @param {number} options.maxDistance And at most, metres.
 * @param {number} options.smoothing How quickly it follows a change of speed, a second.
 * @param {number} options.jumpDistance A move of more metres than this at once is a jump, after which it begins anew.
 * @param {number} options.maxGap As is a gap of more seconds than this.
 * @returns {(x: number, z: number, time: number) => { x: number, z: number }} Gives the place for where one is now; the same point is
 *   returned every time.
 */
export function createGroundLookahead({ seconds, maxDistance, smoothing, jumpDistance, maxGap }) {
  let lastX,
    lastZ,
    lastTime,
    vx = 0,
    vz = 0;
  const point = { x: 0, z: 0, jumped: false };
  return function predict(x, z, time) {
    const deltaSeconds = time - lastTime,
      dx = x - lastX,
      dz = z - lastZ;
    point.jumped = lastTime === undefined || Math.hypot(dx, dz) > jumpDistance;
    if (point.jumped || !(deltaSeconds > 0 && deltaSeconds < maxGap)) vx = vz = 0;
    else {
      const velocityBlend = Math.min(1, deltaSeconds * smoothing);
      vx += (dx / deltaSeconds - vx) * velocityBlend;
      vz += (dz / deltaSeconds - vz) * velocityBlend;
    }
    const speed = Math.hypot(vx, vz);
    const lead = speed ? Math.min(seconds, maxDistance / speed) : seconds;
    point.x = x + vx * lead;
    point.z = z + vz * lead;
    lastX = x;
    lastZ = z;
    lastTime = time;
    return point;
  };
}
