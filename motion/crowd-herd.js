/**
 * Pure herd grazing, halt-head lowering, and poultry pecking motion curves (worker-safe, no Three.js).
 * @module
 */

import { sstep, TAU } from '../math/scalar.js';
import { walkRound } from './crowd-routine.js';

/** Default grazing walk speed between grass patches (m/s). */
export const HERD_WALK_SPEED = 1.3;

const HEAD_TIME = 1.4; // seconds to lower or raise the head at a halt
const GRAZING = 0.7; // share of halts spent grazing
const WAIT = [14, 40]; // seconds stayed at each patch: [min, max]
const REACH = [2.5, 7]; // metres each patch lies from the round centre: [min, max]
const PECK = { round: 1, down: 0.09, hold: 0.05, up: 0.2, at: 0.4, idle: 0.22, look: 7, raise: 0.3 };

const hashed = n => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Compiles a closed grazing round of 3 to 5 patches around `(x, z)` using `walkRound`.
 *
 * @param {() => number} rng Deterministic RNG returning `[0, 1)`.
 * @param {number} x Centre X in metres.
 * @param {number} z Centre Z in metres.
 * @param {number} size Minimum scale factor.
 * @param {number} spread Scale spread added on top of `size`.
 * @param {number} [walkSpeed=HERD_WALK_SPEED] Walk speed between patches (m/s).
 * @returns {ReturnType<typeof walkRound>}
 */
export function grazeRound(rng, x, z, size, spread, walkSpeed = HERD_WALK_SPEED) {
  const n = 3 + Math.floor(rng() * 3),
    turn = rng() * TAU,
    seq = [];
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + rng() * 0.6) * TAU) / n,
      r = REACH[0] + rng() * (REACH[1] - REACH[0]);
    seq.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, w: WAIT[0] + rng() * (WAIT[1] - WAIT[0]) });
  }
  const g = walkRound(seq, walkSpeed, { rng, size, spread });
  for (const leg of g.legs) leg.graze = rng() < GRAZING;
  return g;
}

/**
 * Evaluates a pecking bird's pose factor `[0, 1]` (`0` upright, `0.5` watching ground, `1` strike)
 * given its clock `t` (seconds) and how far into its halt `into` (`[0, 1]` from `headAtHalt`) it is.
 *
 * @param {number} t Clock + phase in seconds.
 * @param {number} into Halt blend `[0, 1]`.
 * @returns {number}
 */
export function peckAt(t, into) {
  const P = PECK,
    gate = sstep(0.4, 0.7, into),
    n = Math.floor(t / P.round),
    sec = t - n * P.round,
    look = ((n % P.look) + P.look) % P.look;
  if (look < 2) {
    const s = look * P.round + sec,
      up = sstep(0, 1, Math.min(1, s / P.raise, (2 * P.round - s) / P.raise));
    return 0.5 * (1 - up) * gate;
  }
  const strike = sec - P.at;
  if (strike < 0 || strike > P.down + P.hold + P.up || hashed(n) < P.idle) return 0.5 * gate;
  if (strike < P.down) return (0.5 + 0.5 * (strike / P.down) ** 2) * gate;
  if (strike < P.down + P.hold) return gate;
  const u = 1 - (strike - P.down - P.hold) / P.up;
  return (1 - 0.5 * (1 - u * u)) * gate;
}

/**
 * Returns how far down `[0, 1]` a grazing or resting animal's head/body is at a halt, easing down
 * after arrival (`stood`) and back up before departure (`left`).
 *
 * @param {{ graze?: boolean }} leg Routine leg record.
 * @param {number} stood Seconds elapsed since arriving at the halt.
 * @param {number} left Seconds remaining before departing the halt.
 * @returns {number}
 */
export function headAtHalt(leg, stood, left) {
  return leg.graze ? Math.max(0, Math.min(1, stood / HEAD_TIME, left / HEAD_TIME)) : 0;
}
