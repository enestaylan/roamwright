/**
 * What is drawn only within some reach of the eye, without coming and going at the edge: once there it stays until the eye is a
 * little farther off, so that an eye that sways about the very edge, as a walker's does, sees it stand still.
 *
 * ```js
 * import { isInReach } from 'roamwright/math/numbers/kept-in-reach.js';
 *
 * barrier.visible = isInReach(barrier.visible, camera.position.distanceTo(barrier.position), 60);
 * ```
 *
 * @level matter
 * @need something that is drawn only near the eye and does not come and go at the edge
 * @module
 */

/** How much farther off than its reach a thing stays that is there already, as a share of it. */
export const KEPT_BEYOND = 0.05;

/**
 * Whether a thing is there, by how far off the eye is.
 * @param {boolean} wasThere - Whether it was there until now.
 * @param {number} away - How far off the eye is, metres.
 * @param {number} reach - From how near it is there, metres.
 * @param {number} [beyond] - How much farther off it then stays, as a share of the reach ({@link KEPT_BEYOND}).
 * @returns {boolean}
 */
export const isInReach = (wasThere, away, reach, beyond = KEPT_BEYOND) => away < (wasThere ? reach * (1 + beyond) : reach);
