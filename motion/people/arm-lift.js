/**
 * How what is added to an arm to bring it over an edge, or to hold it before one, comes and goes: metres and seconds.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';

const RATES = { up: 25, back: 9 }, // a second: how fast an amount goes to what is needed, and back from it
  LIFTS = 2.4, // metres a second an arm rises over an edge at the least, so that it is never late for one it comes to smoothly
  GATHERS = [45, 260], // metres a second, each second, those speeds grow at the most: at rest or in talk, and in an act
  SETS_OFF = 0.05, // seconds into an act by which it gathers them so: an arm at rest does not leave it in one frame
  FASTEST = 3; // metres a second they reach

/**
 * An amount on its way: up to what is needed at once unless that is a leap, and slower back from it.
 * @param {number} at Metres it is now.
 * @param {number} to Metres asked.
 * @param {number} dt Seconds.
 * @returns {number} Metres it is next.
 */
export function toward(at, to, dt) {
  const grows = Math.abs(to) > Math.abs(at),
    far = to - at,
    step = far * Math.min(1, dt * (grows ? RATES.up : RATES.back)),
    least = Math.min(Math.abs(far), grows ? LIFTS * dt : 0);
  return at + (Math.abs(step) > least ? step : Math.sign(far) * least);
}

/**
 * An arm's amount on its way, gathering speed no faster than an arm does: it never leaves its rest at once.
 * @param {{ speed: Object<string, number>, sentFor: number }} own The arm: its amounts, how fast each goes (filled), and for how
 *   many seconds an act has had it.
 * @param {string} key Which amount.
 * @param {number} to Metres it would be next.
 * @param {number} dt Seconds.
 * @returns {number} Metres it is next.
 */
export function gather(own, key, to, dt) {
  const before = own.speed[key],
    speed = (to - own[key]) / dt,
    most = Math.min(
      FASTEST,
      (speed * before > 0 ? Math.abs(before) : 0) + lerp(GATHERS[0], GATHERS[1], Math.min(1, own.sentFor / SETS_OFF)) * dt,
    );
  own.speed[key] = clamp(speed, -most, most);
  return own[key] + own.speed[key] * dt;
}
