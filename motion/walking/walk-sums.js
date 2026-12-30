/**
 * What a walk is reckoned with: how far along it is at a moment, the smallest turn between two headings, how heavy what a walker carries
 * is, and who stands in the way, and how fast nobody is sent.
 *
 * ```js
 * const other = { active: true, space: actor.space, speed: 0, pose: 'idle' };
 * const isInTheWay = isStationaryObstacle(other, actor);
 * const share = paced(0.5, 0.1, 0.1); // how far along a walk is halfway through its time
 * ```
 *
 * @level matter
 * @need whether somebody stands in the way of a walker
 * @module
 */

import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Whether somebody stands in a walker's way: here, on their feet, and going nowhere.
 *
 * @param {object} other @param {object} self The walker.
 * @returns {boolean}
 */
function isStationaryObstacle(other, self) {
  return (
    other !== self &&
    other.active &&
    other.space === self.space &&
    !(other.primary && other.primary.inScene) &&
    other.speed < 0.25 &&
    !other.move &&
    other.pose !== 'dead' &&
    other.pose !== 'lie' &&
    other.pose !== 'prone' &&
    !other.link &&
    (!self.hosting || self.hosting.subject !== other)
  );
}

/**
 * Metres a second, taken over a whole move, that nobody is sent faster than: a person afoot, a rider, and any other kind by
 * name (a kind not named is not held back).
 * @type {Object<string, number>}
 */
const TOP_PACE = { afoot: 4.6, mounted: 9.5 };

/** How heavy each way of carrying somebody is, of their weight, and an armful; what is too light to be felt, and how soon the legs go under a load. */
const HAULS = { carry: 1, shoulderCarry: 1, drag: 0.7, travois: 0.6, acrossBack: 1 },
  ARMFUL = 0.4,
  LIGHT = 0.01,
  TAKES_LOAD = 4; // a second, how soon the legs go under a load

/**
 * How heavy what an actor carries is, of a grown body's weight: another in its arms or on its shoulder, or whatever a pose has it
 * carry before it, which may be a stool or a chest.
 *
 * @returns {number} 0 for empty hands.
 */
const loadOf = a => (a.hosting ? (HAULS[a.hosting.kind] ?? 0) : a.pose === 'carry' ? ARMFUL : 0);

/**
 * The share of the way covered at share k of the time, with a ramp up over the first `into` and down over the last `out` of it.
 *
 * @returns {number} 0 to 1.
 */
function paced(k, into, out) {
  const top = 1 / (1 - into / 2 - out / 2);
  if (k < into) return (top * k * k) / (2 * into);
  if (k > 1 - out) return 1 - (top * (1 - k) * (1 - k)) / (2 * out);
  return top * (k - into / 2);
}

/**
 * The smallest turn from one heading to another, in radians (to the left is more).
 * @param {number} from - Radians.
 * @param {number} to - Radians.
 * @returns {number} Radians, between -π and π.
 */
function turnBetween(from, to) {
  return cycleDelta(from, to, TAU);
}

export { LIGHT, TAKES_LOAD, TOP_PACE, isStationaryObstacle, loadOf, paced, turnBetween };

/**
 * @param {Object<string, {flier?: boolean}>} creatures A world's creatures by kind.
 * @param {{ kind: string }} actor
 * @returns {boolean} Whether the actor is of a kind that flies.
 */
export const isFlier = (creatures, actor) => !!creatures[actor.kind]?.flier;
