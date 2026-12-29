/**
 * The end of a land that nobody runs against: whoever goes on toward it grows slower and slower and stands before it, walking or flying, and turns back as freely as ever.
 *
 * ```js
 * const player = { x: 460, z: 0, vx: 5, vz: 1 };
 * slackenAtBorder(player, { cx: 0, cz: 0, bx: 470, bz: 470 }, 40, 5); // vx is 1.25, vz as it was
 * ```
 *
 * @level matter
 * @need an end of the world without a wall
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

// No faster outward than what is left of the way allows: the same whatever a frame lasts.
function outward(speed, off, reach, soft, pace) {
  if (speed * off <= 0) return speed;
  const most = pace * clamp((reach - Math.abs(off)) / soft, 0, 1);
  return Math.sign(speed) * Math.min(Math.abs(speed), most);
}

/**
 * Takes from a traveller's speed what of it leads out, the more the nearer the border is.
 *
 * @param {{ x: number, z: number, vx: number, vz: number }} traveller Metres and metres a second; changed in place.
 * @param {{ cx: number, cz: number, bx: number, bz: number, round?: boolean }} border Its middle and how far from it the land goes east and south; `round`: `bx` metres to all sides.
 * @param {number} soft Metres before the border at which it begins; 0 changes nothing. @param {number} pace How fast they go where nothing holds them, metres a second.
 */
export function slackenAtBorder(traveller, { cx, cz, bx, bz, round = false }, soft, pace) {
  if (!(soft > 0)) return;
  const dx = traveller.x - cx,
    dz = traveller.z - cz;
  if (!round) {
    traveller.vx = outward(traveller.vx, dx, bx, soft, pace);
    traveller.vz = outward(traveller.vz, dz, bz, soft, pace);
    return;
  }
  const far = Math.hypot(dx, dz);
  if (far < 1e-6) return;
  const out = (traveller.vx * dx + traveller.vz * dz) / far,
    less = outward(out, far, bx, soft, pace) - out;
  traveller.vx += (less * dx) / far;
  traveller.vz += (less * dz) / far;
}
