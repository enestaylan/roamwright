/**
 * How a thing of a scene goes by the clock: it stands, sways, turns at an even pace, or goes from place to place at moments that are told.
 * What it does is said in numbers and worked out afresh for the moment asked, so a film may be wound back or looked at out of turn.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { moveByClock } from 'roamwright/motion/machines/clock-ways.js';
 *
 * const BUOY = {
 *   x: 4, // it stays there
 *   y: { from: 0.2, sways: [[0.3, 5]] }, // up and down 0.3 m, once in 5 seconds
 *   z: [[0, -20], [12, -3]], // comes nearer in the first twelve
 *   turn: { pace: 0.1 },
 * };
 * const buoy = new Object3D();
 * moveByClock(buoy, BUOY, 6);
 * console.log(buoy.position.z.toFixed(1)); // -11.5
 * ```
 *
 * @level part
 * @need something that drifts, bobs, sways or goes on its way in a scene, told in numbers
 * @module
 */
import { easedKeys } from '../../math/numbers/eased-keys.js';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * One number by the clock: a number that stays, rows of `[second, value]` that ease into each other, or the sum of what the words say.
 *
 * @typedef {number | number[][] | { from?: number, pace?: number, keys?: number[][], steady?: boolean, sways?: number[][] }} ClockWay
 *   `from`: where it begins; `pace`: how much it gains every second; `keys`: rows of `[second, value]`, two or more; `steady`: it goes from one
 *   to the next at an even pace in place of easing; `sways`: rows of `[how far to either side, seconds of a whole sway, radians it is ahead]`.
 */

const said = [0];

// Between two keys at an even pace.
function evenKeys(keys, seconds) {
  let k = 0;
  while (k + 2 < keys.length && keys[k + 1][0] <= seconds) k++;
  const [[t0, a], [t1, b]] = [keys[k], keys[k + 1]];
  return a + (b - a) * Math.min(1, Math.max(0, (seconds - t0) / (t1 - t0)));
}

/**
 * What a way says at a moment.
 *
 * @param {ClockWay} way
 * @param {number} seconds
 * @returns {number}
 */
export function clockValue(way, seconds) {
  if (typeof way === 'number') return way;
  if (Array.isArray(way)) return easedKeys(way, seconds, said)[0];
  const { from = 0, pace = 0, keys, steady = false, sways } = way;
  let value = from + pace * seconds;
  if (keys) value += steady ? evenKeys(keys, seconds) : easedKeys(keys, seconds, said)[0];
  if (sways) for (const [by, every, ahead = 0] of sways) value += by * Math.sin((TAU * seconds) / every + ahead);
  return value;
}

/**
 * Puts a thing where its ways say at a moment. What they do not name stays as it is.
 *
 * @param {import('three').Object3D} thing Its `position`, `rotation` and `scale` are written.
 * @param {{ x?: ClockWay, y?: ClockWay, z?: ClockWay, tip?: ClockWay, turn?: ClockWay, roll?: ClockWay, size?: ClockWay }} ways Metres; radians
 *   about x (`tip`), y (`turn`) and z (`roll`); `size`: times as large every way.
 * @param {number} seconds
 */
export function moveByClock(thing, { x, y, z, tip, turn, roll, size }, seconds) {
  const { position, rotation, scale } = thing;
  if (x !== undefined) position.x = clockValue(x, seconds);
  if (y !== undefined) position.y = clockValue(y, seconds);
  if (z !== undefined) position.z = clockValue(z, seconds);
  if (tip !== undefined) rotation.x = clockValue(tip, seconds);
  if (turn !== undefined) rotation.y = clockValue(turn, seconds);
  if (roll !== undefined) rotation.z = clockValue(roll, seconds);
  if (size !== undefined) scale.setScalar(clockValue(size, seconds));
}
