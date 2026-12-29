/**
 * On which side of a mount its rider strikes, and how a rider turns the horse side on to the mark.
 *
 * ```js
 * const side = flankOf({ x: 0, z: 0, yaw: 0 }, { x: 2, z: 1 });
 * ```
 *
 * @level matter
 * @need a rider who strikes on the side the enemy is on
 * @module
 */

import { turnBetween } from '../walking/walk-sums.js';
import { RIDE_ON } from './melee-reach.js';

const ACROSS = 1.2, // radians off the horse's nose a stationary rider turns to strike at their flank
  BEHIND = 2.5; // radians past which a target is behind a moving mount

/**
 * Returns which side (`1` or `-1`) of a rider's heading a target `other` lies on.
 * @param {{ x: number, z: number, yaw: number }} rider Mounted actor.
 * @param {{ x: number, z: number }} other Target actor.
 * @returns {1 | -1} Side sign (`-1` if left/negative turn, `1` otherwise).
 */
export function flankOf(rider, other) {
  return turnBetween(rider.yaw, Math.atan2(other.x - rider.x, other.z - rider.z)) < 0 ? -1 : 1;
}

/**
 * Turns a standing (or passed) mount side-on to a target vector `(bx, bz)` and returns the bearing
 * offset in radians that the rider's trunk twists to meet.
 * @param {{ yaw: number, turn: number, speed: number }} rider Mounted actor.
 * @param {number} bx Bearing X component toward target.
 * @param {number} bz Bearing Z component toward target.
 * @param {number} flank Preferred flank sign (`1` or `-1`).
 * @returns {number} Signed bearing offset in radians.
 */
export function sideOn(rider, bx, bz, flank) {
  const bearing = Math.atan2(bx, bz),
    off = turnBetween(rider.yaw, bearing);
  if (!(rider.speed > RIDE_ON && Math.abs(off) < BEHIND)) rider.turn = bearing - flank * ACROSS;
  return off;
}
