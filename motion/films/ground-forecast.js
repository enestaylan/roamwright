/**
 * Where the trunk of somebody is who gets up from the ground or lies down on it, for what has to know it without posing them: a
 * scene's forecast. The same ways as the figures go (figure-ground-change.js), read for the hips and the trunk alone.
 * Lengths are figure units, times seconds, angles radians.
 *
 * ```js
 * const way = groundWayOf('lie', 'idle');
 * const wait = walksAfter(way); // seconds until he may walk off
 * ```
 *
 * @level world
 * @need how long somebody takes to get up from the ground, and where the head is meanwhile
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { ARRIVES, FIGHTS, HASTE, POSTURES, UP } from '../people/figure-ground-change.js';
import { OFF_THE_GROUND } from '../people/ground-change.js';
import { follow } from '../people/ground-paths.js';
import { AT, GROUND_WAYS } from '../people/ground-ways.js';

const HIPS_OFF = 0.93; // how far behind its own place the hips of a body on its back lie, and before it on its face (pose-shapes.js)

/**
 * The way somebody goes between lying and another pose.
 * @param {'lie' | 'prone'} laid - How they lie, or will.
 * @param {string} pose - The pose off the ground.
 * @param {{ sinks?: boolean, hastes?: boolean }} [how] - Whether they lie down, and whether somebody who gets up has somewhere to go.
 * @returns {{ way: string, steps: number, up: number, seconds: number, sinks: boolean }} The name of the way (`GROUND_WAYS`), how far
 *   they step to their own place, how long the way takes and how long all of it.
 */
export function groundWayOf(laid, pose, { sinks = false, hastes = false } = {}) {
  const lies = laid === 'prone' ? 'heels' : 'back',
    named = `${lies} to ${POSTURES[pose] ?? ''}`,
    way = named in GROUND_WAYS ? named : lies,
    { stands, seconds } = GROUND_WAYS[way],
    haste = !sinks && (hastes || FIGHTS.has(pose)) ? HASTE : 1,
    steps = -((laid === 'prone' ? HIPS_OFF : -HIPS_OFF) + stands),
    up = seconds * haste;
  return { way, steps, up, seconds: up + (0.3 + 0.55 * Math.abs(steps)) * haste, sinks };
}

/**
 * Seconds from when somebody begins to get up until they may walk off.
 * @param {ReturnType<typeof groundWayOf>} way
 * @returns {number}
 */
export const walksAfter = ({ seconds }) => UP * seconds;

/**
 * Where the hips and the trunk are on the way.
 * @param {ReturnType<typeof groundWayOf>} going
 * @param {number} t - Seconds since they began.
 * @param {{ ahead: number, up: number, lean: number }} low - The hips lying, ahead of the body's own place and over the ground, and how
 *   far forward the trunk leans from upright.
 * @param {{ ahead: number, up: number, lean: number }} high - The same off the ground.
 * @returns {{ ahead: number, up: number, lean: number, there: number }} The same now; `there` is how far the body is in the pose it goes to, 0 to 1.
 */
export function trunkOnTheWay({ way, steps, up, seconds, sinks }, t, low, high) {
  const { parts } = GROUND_WAYS[way],
    gone = sinks ? seconds - t : t, // of the way up
    share = clamp(gone / up, 0, 1),
    from = OFF_THE_GROUND * up,
    shift = steps * sstep(0.05, 0.92, clamp((gone - from) / (seconds - from), 0, 1));
  return {
    ahead: follow(parts[AT.hipAhead], share, low.ahead + steps, high.ahead) + shift - steps,
    up: follow(parts[AT.hipUp], share, low.up, high.up),
    lean: follow(parts[AT.chest], share, low.lean, high.lean),
    there: sstep(seconds - ARRIVES, seconds, t),
  };
}
