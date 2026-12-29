/**
 * How fast a horse runs loose, shared by the figures (mount-actions.js) and the forecast of a scene (scene-forecast.js), and for the
 * forecast alone about where a rider lands who leaves the saddle by no wish of theirs: the figures fall by their weight. Metres, radians and seconds. Pure: no Three.js, no DOM.
 *
 * ```js
 * const flight = saddleExit({ x: 0, z: 0, yaw: 0, fwd: 8 }, 1, 1.5); // at 8 m a second, to the left
 * const high = exitRise(flight);
 * ```
 *
 * @level part
 * @need where somebody thrown out of the saddle comes down
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/** The fastest a scene has a horse run, metres per second. */
export const GALLOP = 11;
/** How fast a horse gathers pace and slows, metres per second squared. */
export const ACCELERATION = 3.1;
/** The most a running horse turns, radians per second. */
export const WHEEL_RATE = 2.5;
const ASIDE = 2.85, // metres per second a rider goes to the side,
  UPWARD = 1.2, // and up at first
  DRAGS = 7.5, // and loses a second over the ground, where they slide on
  GRAVITY = 9.81;

/**
 * A rider's flight out of the saddle, as it begins: on with the horse's pace and off to one side.
 * @param {{ x: number, z: number, yaw: number, fwd: number }} rider - Where they are and how fast they ride.
 * @param {number} side - 1 to the rider's left, -1 to the right.
 * @param {number} y - The height they leave from.
 * @returns {{ x: number, y: number, z: number, vx: number, vz: number, time: number }} The flight; whoever keeps it adds to `time`.
 */
export function saddleExit(rider, side, y) {
  const sin = Math.sin(rider.yaw),
    cos = Math.cos(rider.yaw),
    forward = clamp(rider.fwd, -2, GALLOP);
  return { x: rider.x, y, z: rider.z, vx: forward * sin + ASIDE * side * cos, vz: forward * cos - ASIDE * side * sin, time: 0 };
}

/**
 * Where a flight has them over the ground now.
 * @param {ReturnType<typeof saddleExit>} flight
 * @param {{ x: number, z: number }} out - Takes the place.
 */
export function exitPlace(flight, out) {
  out.x = flight.x + flight.vx * flight.time;
  out.z = flight.z + flight.vz * flight.time;
}

/**
 * Has a rider who has come down slide on over the ground with the pace they had, and come to rest.
 * @param {{ x: number, z: number, yaw: number }} rider - Changed in place.
 * @param {{ pace: number, yaw: number }} slide - How fast still, metres a second, and which way; `pace` is changed.
 * @param {number} dt - Seconds.
 */
export function slideOn(rider, slide, dt) {
  const slower = Math.max(0, slide.pace - DRAGS * dt),
    gone = ((slide.pace + slower) / 2) * dt;
  slide.pace = slower;
  rider.x += Math.sin(slide.yaw) * gone;
  rider.z += Math.cos(slide.yaw) * gone;
}

/**
 * How high a flight has them now.
 * @param {ReturnType<typeof saddleExit>} flight
 * @returns {number} The height, metres.
 */
export const exitRise = flight => flight.y + UPWARD * flight.time - GRAVITY * flight.time * flight.time * 0.5;
