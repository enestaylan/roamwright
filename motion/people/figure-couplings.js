/**
 * The kinds of link two people's figures can be held together by, as `figure-links.js` carries them out and tools that check a
 * scene's words look them up.
 *
 * ```js
 * const ways = Object.keys(COUPLINGS);
 * ```
 *
 * @level part
 * @need in which ways one person can hold, carry, lead or drag another
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * Every kind of link: whether it poses its subject's arms (hanging limp, trailing, or on a rider's waist), whether its host grips
 * with both hands, and whether both stand on their own feet, the host only holding on (`standing`).
 */
export const COUPLINGS = Object.freeze({
  carry: { limpArms: true, bothHands: true },
  jaw: {},
  shoulderCarry: { limpArms: true },
  drag: { limpArms: true, bothHands: true },
  ankleDrag: { limpArms: true },
  armDrag: { limpArms: true },
  wristsDrag: { limpArms: true },
  travois: {},
  rideBack: {},
  pillion: { limpArms: true },
  acrossBack: { limpArms: true },
  holdBack: { bothHands: true, standing: true },
  holdWrists: { bothHands: true, standing: true },
  hoist: {},
  climbArm: {},
  cradle: {},
});

const HOLD_COMES = 3.2, // metres a second someone comes to the one they hold back, over the pace that one goes,
  HOLD_NUDGE = 0.25; // metres they are set right by while on a walk of their own

/**
 * Has whoever holds somebody back keep within arm's reach of them, their chests and shoulders apart. Someone further off comes there on
 * their feet: the place is put on by a frame's pace, and the legs step to it.
 * @param {{ x: number, z: number, turn: number, move: object | null }} host - Who holds, changed in place.
 * @param {{ x: number, z: number, speed: number }} subject - Whom.
 * @param {number} elapsed - Seconds since the hold began.
 * @param {number} dt - Seconds of this frame.
 * @returns {boolean} Whether the host was moved.
 */
export function comeToHold(host, subject, elapsed, dt) {
  const dx = subject.x - host.x,
    dz = subject.z - host.z,
    dist = Math.hypot(dx, dz);
  if (dist <= 0.01 || (dist >= 0.56 && dist <= 0.86)) return false;
  const off = dist - clamp(dist, 0.58, 0.78),
    most = (HOLD_COMES * Math.min(1, elapsed / 0.3) + (subject.speed || 0)) * dt,
    step = clamp(off, -most, most);
  if (host.move && Math.abs(off) >= HOLD_NUDGE) return false;
  host.x += (dx / dist) * step;
  host.z += (dz / dist) * step;
  host.turn = Math.atan2(dx, dz);
  return true;
}
