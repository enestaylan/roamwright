/**
 * Halt-head lowering, lying, and poultry pecking motion curves (worker-safe, no Three.js).
 *
 * ```js
 * const down = peckAt(seconds, 1); // 0 upright to 1 at the ground
 * ```
 *
 * @level place
 * @need sheep and hens that lower the head to feed and lift it to look
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';

/** The walk a herd's skins are cast at (m/s): between patches, to water, along a road. */
export const HERD_WALK_SPEED = 1.3;

const HEAD_TIME = 1.4; // seconds to lower or raise the head at a halt
const LIFT = 0.7; // seconds in which it comes up when something is heard
const LYING = 2.6; // seconds a horse takes to lie down, or to get up again
const PECK = { round: 1, down: 0.09, hold: 0.05, up: 0.2, at: 0.4, idle: 0.22, look: 7, raise: 0.3 };

const hashed = n => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Evaluates a pecking bird's pose factor `[0, 1]` (`0` upright, `0.5` watching ground, `1` strike)
 * given its clock `t` (seconds) and how far into its halt `into` (`[0, 1]` from `headAtHalt`) it is.
 *
 * @param {number} t Clock + phase in seconds.
 * @param {number} into Halt blend `[0, 1]`.
 * @returns {number}
 */
export function peckAt(t, into) {
  const timing = PECK,
    gate = sstep(0.4, 0.7, into),
    n = Math.floor(t / timing.round),
    sec = t - n * timing.round,
    look = ((n % timing.look) + timing.look) % timing.look;
  if (look < 2) {
    const s = look * timing.round + sec,
      up = sstep(0, 1, Math.min(1, s / timing.raise, (2 * timing.round - s) / timing.raise));
    return 0.5 * (1 - up) * gate;
  }
  const strike = sec - timing.at;
  if (strike < 0 || strike > timing.down + timing.hold + timing.up || hashed(n) < timing.idle) return 0.5 * gate;
  if (strike < timing.down) return (0.5 + 0.5 * (strike / timing.down) ** 2) * gate;
  if (strike < timing.down + timing.hold) return gate;
  const u = 1 - (strike - timing.down - timing.hold) / timing.up;
  return (1 - 0.5 * (1 - u * u)) * gate;
}

/**
 * Returns how far down `[0, 1]` a grazing or resting animal's head/body is at a halt, easing down
 * after arrival (`stood`) and back up before departure (`left`), and up for a while where the halt has a `look`.
 *
 * @param {{ graze?: boolean, settle?: number, look?: number[], low?: boolean, lowOn?: boolean }} leg Routine leg record; `look`: the second of the
 *   halt at which it lifts its head, and for how many seconds; `low`: it came there with its nose at the grass, `lowOn`: it goes on so.
 * @param {number} stood Seconds elapsed since arriving at the halt.
 * @param {number} left Seconds remaining before departing the halt.
 * @returns {number}
 */
export function headAtHalt(leg, stood, left) {
  const settle = leg.settle ?? HEAD_TIME;
  if (!leg.graze) return 0;
  const down = Math.max(0, Math.min(1, leg.low ? 1 : stood / settle, leg.lowOn ? 1 : left / settle));
  if (!leg.look) return down;
  const [from, hold] = leg.look;
  return Math.min(down, Math.max(0, Math.min(1, Math.max((from - stood) / LIFT, (stood - from - hold) / HEAD_TIME))));
}

/**
 * Lets a beast on a round of halts lie down at some of the halts it does not graze at (the second of its herd's rests).
 * @param {{ legs: object[] }} round Changed in place.
 * @param {number} [share=0.35] Of those halts, how many it lies at.
 * @returns {{ legs: object[] }} The same round.
 */
export function restLying(round, share = 0.35) {
  for (const leg of round.legs)
    if (!leg.graze && hashed(leg.x0 * 3.1 + leg.z0) < share) {
      leg.graze = true;
      leg.rest = 1;
      leg.settle = LYING;
    }
  return round;
}
