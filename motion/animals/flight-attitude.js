/**
 * How a great flier holds itself in its path. No Three.js: only numbers on the actor are written.
 *
 * ```js
 * const dragon = { x: 0, y: 40, z: 0, yaw: 0, height: 4 };
 * flightAttitude(dragon, dt, seconds, 1); // each frame, with how far it is off the ground
 * ```
 *
 * @level matter
 * @need a dragon that banks into its turns and noses down as it falls
 * @module
 */

import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';

const DIVE = [6, 16]; // metres a second of fall over which one going down folds its wings into a stoop

/**
 * How a great flier (a dragon, a winged saurian) holds itself in its path: it turns over a few wingbeats, rolls into the turn, and noses up or down as it climbs
 * or stoops. A blow (a.jolt, set by what struck it) rears it back and rocks it; killed in the air, it rolls over and over as it
 * falls. The neck swings the head toward what it breathes on (a.aim, kept fresh by the sorcery it throws) while a.aiming lasts.
 *
 * @param {object} a The figure's actor: its place `x`, `y`, `z` in metres, `yaw` in radians and `pose` are read; the smoothed heading `ys`, the pitch
 *   `pit`, `dive`, `bank`, `limp`, `rear`, `roll`, `aimYaw` and `aimPitch` are kept on it for the pose and for whoever places it.
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Seconds on the world's clock.
 * @param {number} air How far it is flying, 0 on the ground to 1.
 */
export function flightAttitude(a, dt, t, air) {
  const dead = a.pose === 'dead',
    ease = Math.min(1, dt * 3);
  let turn = a.yaw - (a.ys ?? a.yaw);
  turn -= Math.round(turn / TAU) * TAU;
  a.ys = (a.ys ?? a.yaw) + turn * Math.min(1, dt * 2.2);
  const climb = dt > 0 ? (a.y - (a.py ?? a.y)) / dt : 0;
  a.py = a.y;
  a.pit = (a.pit || 0) + (clamp(-climb * 0.035, -0.55, 0.55) * air - (a.pit || 0)) * Math.min(1, dt * 2.5);
  a.dive = (a.dive || 0) + (sstep(DIVE[0], DIVE[1], -climb) * air * (dead ? 0 : 1) - (a.dive || 0)) * Math.min(1, dt * 4);
  a.bank = (a.bank || 0) + (clamp(-turn * 1.3, -0.85, 0.85) * air - (a.bank || 0)) * ease;
  a.jolt = Math.max(0, (a.jolt || 0) - dt * 1.5);
  a.limp = (a.limp || 0) + ((dead ? 1 : 0) - (a.limp || 0)) * ease;
  a.tumble = dead ? (a.tumble || 0) + dt * 2.4 * air : 0;
  a.rear = -0.3 * a.jolt * a.jolt;
  a.roll = Math.sin(t * 17) * 0.12 * a.jolt + a.tumble;
  a.aiming = Math.max(0, (a.aiming || 0) - dt);
  let aimYaw = 0,
    aimPitch = 0;
  if (a.aiming > 0) {
    const dx = a.aim.x - a.x,
      dz = a.aim.z - a.z;
    let off = Math.atan2(dx, dz) - a.ys;
    off -= Math.round(off / TAU) * TAU;
    aimYaw = clamp(off, -1.1, 1.1);
    aimPitch = clamp(-Math.atan2(a.aim.y - a.y, Math.hypot(dx, dz)) - a.pit, -0.8, 0.8);
  }
  a.aimYaw = (a.aimYaw || 0) + (aimYaw - (a.aimYaw || 0)) * ease;
  a.aimPitch = (a.aimPitch || 0) + (aimPitch - (a.aimPitch || 0)) * ease;
}
