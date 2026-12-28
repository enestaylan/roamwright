/**
 * Where a thing is at a moment of its scene, told as rows and words: what comes down out of the sky and grows as it nears, a pillar of dust that
 * leans and goes over, a sheet of hail that falls again and again, what is flung and hops before it rolls to rest, a shadow that sways. Each
 * of its ways (`x`, `turn`, `size` and so on) is told by itself, and what is not told is left as it was. Any moment may be asked for, in any
 * order. A prop of several parts, built and moved at once, is `createMovingProp`'s (`rendering/props/moving-prop.js`).
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createTimedPose } from 'roamwright/motion/machines/timed-pose.js';
 *
 * const star = new Object3D();
 * const fall = createTimedPose(star, {
 *   x: [[0, -40], [16, 150, 'even']],
 *   y: [[0, 210], [16, 30, 'gathers']],
 *   size: [[0, 0.7], [16, 3.3, 'gathers']],
 *   turn: { pace: 0.4 }, // radians a second, without end
 *   tip: { sways: [0.14, 1] },
 *   shown: [0, 16],
 * });
 * fall(8); // half way
 * ```
 *
 * @level part
 * @need something of a scene that falls, hops, leans, grows or sways as its seconds go by
 * @module
 */
import { GRAVITY } from '../physics/free-fall.js';

const EASES = {
  smooth: u => u * u * (3 - 2 * u), // at rest at both ends
  even: u => u,
  gathers: u => u * u, // from rest, faster and faster
  slows: u => 1 - (1 - u) ** 2, // and comes to rest
  flung: u => u, // and the pull of the ground besides (`keyed`)
};

/**
 * A number told in time: itself; rows of `[second, number, ease?]`, the ease that of the way to that row, a word (`smooth` unless told, `even`,
 * `gathers`, `slows`, or `flung`: thrown up from the row before so that it comes down by its weight at this one) or a function of 0 to 1; or words together.
 *
 * @typedef {number | Array<[number, number, (string | Function)?]> | TimedWords} TimedNumber
 */

/**
 * @typedef {object} TimedWords
 * @property {number} [at=0] Where it begins.
 * @property {number} [pace=0] What is added each second.
 * @property {Array<[number, number, (string | Function)?]>} [keys] Rows, added to that.
 * @property {number} [every] Seconds after which all this begins anew.
 * @property {number} [ahead=0] Seconds it is ahead of the others, for several told alike.
 * @property {[number, number, number?]} [sways] So far to either side, so many radians of a sine a second, the third where in it it begins.
 * @property {TimedNumber} [plus] A number told in time by itself, added at last.
 * @property {TimedNumber} [times] One that all before it is multiplied by.
 */

function keyed(rows, seconds) {
  let k = 0;
  while (k + 1 < rows.length && seconds >= rows[k + 1][0]) k++;
  const [start, from] = rows[k],
    next = rows[k + 1];
  if (!next || seconds <= start) return from;
  const [end, to, ease = 'smooth'] = next,
    share = (seconds - start) / (end - start),
    eased = typeof ease === 'function' ? ease : EASES[ease];
  if (!eased) throw new Error(`Rows go over ${Object.keys(EASES).join(', ')}, not "${ease}"`);
  const way = from + (to - from) * eased(share);
  return ease === 'flung' ? way + (GRAVITY / 2) * (seconds - start) * (end - seconds) : way;
}

/**
 * The number at a moment.
 *
 * @param {TimedNumber} told
 * @param {number} seconds
 * @returns {number}
 */
export function timedNumber(told, seconds) {
  if (typeof told === 'number') return told;
  if (Array.isArray(told)) return keyed(told, seconds);
  const { at = 0, pace = 0, keys, every, ahead = 0, sways, plus, times } = told,
    since = seconds + ahead,
    own = every ? since - Math.floor(since / every) * every : since;
  let sum = at + pace * own;
  if (keys) sum += keyed(keys, own);
  if (sways) sum += sways[0] * Math.sin(seconds * sways[1] + (sways[2] ?? 0));
  if (times !== undefined) sum *= timedNumber(times, seconds);
  return plus === undefined ? sum : sum + timedNumber(plus, seconds);
}

const WAYS = {
  x: (object, to, from) => (object.position.x = from.x + to),
  y: (object, to, from) => (object.position.y = from.y + to),
  z: (object, to, from) => (object.position.z = from.z + to),
  tip: (object, to) => (object.rotation.x = to),
  turn: (object, to) => (object.rotation.y = to),
  roll: (object, to) => (object.rotation.z = to),
  size: (object, to) => object.scale.setScalar(to),
  wide: (object, to) => (object.scale.x = to),
  high: (object, to) => (object.scale.y = to),
  deep: (object, to) => (object.scale.z = to),
};
const ORIGIN = Object.freeze({ x: 0, y: 0, z: 0 });

/**
 * Makes what puts one thing where it is at any moment.
 *
 * @param {import('three').Object3D} object
 * @param {{ x?: TimedNumber, y?: TimedNumber, z?: TimedNumber, turn?: TimedNumber, tip?: TimedNumber, roll?: TimedNumber, size?: TimedNumber,
 *   wide?: TimedNumber, high?: TimedNumber, deep?: TimedNumber, shown?: [number, number] }} told Metres from `from`; `turn` about the upright, `tip`
 *   about its x, `roll` about its z, radians; `size` as a whole, or `wide`, `high` and `deep` by themselves; `shown` from when to when it is seen,
 *   always if not said.
 * @param {{ x: number, y: number, z: number }} [from] What its places are told from.
 * @param {(x: number, z: number) => number} [groundAt] The ground under it, which its `y` is then told over.
 * @returns {(seconds: number) => boolean} Puts it there; answers whether it is seen. Nothing is moved while it is not.
 */
export function createTimedPose(object, { shown, ...ways }, from = ORIGIN, groundAt) {
  // the height last, for it may lie over the ground at the other two
  const told = Object.entries(ways).sort(([a], [b]) => (a === 'y') - (b === 'y'));
  for (const [word] of told)
    if (!Object.hasOwn(WAYS, word)) throw new Error(`A thing is told by ${Object.keys(WAYS).join(', ')} and shown, not "${word}"`);
  return seconds => {
    if (shown) object.visible = seconds >= shown[0] && seconds < shown[1];
    if (!object.visible) return false;
    for (let i = 0; i < told.length; i++) WAYS[told[i][0]](object, timedNumber(told[i][1], seconds), from);
    if (groundAt) object.position.y += groundAt(object.position.x, object.position.z);
    return true;
  };
}
