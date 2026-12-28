/**
 * What a row of keys says at a moment: each key is a time and as many numbers as one likes, and between two keys every number goes over smoothly, at rest
 * at both. The way of a thing through a film, a light that rises, a door that opens and shuts.
 *
 * ```js
 * import { easedKeys } from 'roamwright/math/numbers/eased-keys.js';
 *
 * const WAY = [[0, 0, -20], [4, 0, 2], [9, 30, 2]]; // seconds, x, y
 * const at = [0, 0];
 * easedKeys(WAY, 2, at); // at is now [0, -9]
 * ```
 *
 * @level part
 * @need a value that follows keys in time, easing from one to the next
 * @module
 */
import { sstep } from './scalar.js';

/**
 * @param {number[][]} keys `[time, ...numbers]`, by time, two or more. Before the first and past the last it stays at that one.
 * @param {number} time
 * @param {number[]} [out] Takes the numbers; the same array may be given at every frame.
 * @returns {number[]} `out`.
 */
export function easedKeys(keys, time, out = []) {
  let k = 0;
  while (k + 2 < keys.length && keys[k + 1][0] <= time) k++;
  const from = keys[k],
    to = keys[k + 1],
    share = sstep(from[0], to[0], time);
  for (let i = 1; i < from.length; i++) out[i - 1] = from[i] + (to[i] - from[i]) * share;
  return out;
}

/**
 * Where a thing is that was told to go to one place after another, each way begun gently and ended so, a later order breaking in on an earlier one: a
 * ship under way that strikes, a lift called to another floor.
 *
 * @param {number[][]} moves `[time, seconds, to]` each, by time: when it is told, how long the way would take, and where to.
 * @param {number} [first=0] Where it is before the first.
 * @returns {(time: number) => number} Where it is then.
 */
export function easedMoves(moves, first = 0) {
  return time => {
    let at = first;
    moves.forEach(([from, seconds, to], i) => {
      if (time > from) at += (to - at) * sstep(from, from + seconds, Math.min(time, moves[i + 1]?.[0] ?? Infinity));
    });
    return at;
  };
}
