/**
 * What an ape's hands and feet do off the ground (motion/animals/beast-bearing.js holds the rest of its body): it sits with its arms on its knees or its knuckles
 * before it, scratches its side, eats what it has picked up; and at a scene's word it beckons, holds a thing up in its fist, or lies on its belly.
 *
 * @level part
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { hold } from './bearing-parts.js';

/**
 * What a scene asks of an ape beside its pose, each from 0 to 1 and eased by whoever sets it (`a.gesture`).
 * @typedef {object} ApeGesture
 * @property {number} prone Flat on its belly, its arms out before it and its legs behind.
 * @property {number} raise Its left fist held up in view, the thumb on top.
 * @property {number} beckon The same hand put out to someone.
 * @property {number} roar Its head thrown back and its jaws wide.
 * @property {number} [climb] Hand over hand up what is before it.
 * @property {number} turn How far its head is turned to its left, radians.
 */
/**
 * An ape that does nothing of its own: the gesture to leave out from, each part from 0 to 1.
 * @type {ApeGesture}
 */
const NO_GESTURE = { prone: 0, raise: 0, beckon: 0, roar: 0, climb: 0, turn: 0 };

/**
 * One limb's claims on its hand or foot. All lengths in the body's frame.
 * @param {object} leg Of the manner. @param {number} k Which: 0 and 1 the hands, 2 and 3 the feet.
 * @param {object} options
 * @param {number} options.sit How far it sits. @param {number} options.py @param {number} options.pz The limb's pivot. @param {number} options.len Its length. @param {number} options.h The hip's height.
 * @param {{ kind: string | null, side: number, time: number }} options.habit @param {number} options.on How far it is into it.
 * @param {number} options.seed @param {number} options.time @param {ApeGesture} options.gesture
 */
function apeLimb(leg, k, { sit, py, pz, len, h: legLength, habit, on, seed, time, gesture: gesture }) {
  const odd = k % 2 ? 1 : -1;
  if (gesture.climb) {
    // the hand of one side goes up with the foot of the other
    const up = 0.5 + 0.5 * Math.sin(time * 5.2 + (k % 3 ? Math.PI : 0));
    if (k > 1) hold(leg, 8 * gesture.climb, (0.06 + 0.3 * up) * legLength, pz + (0.52 - 0.08 * up) * len, 0.1, 0, 0.12 * legLength);
    else hold(leg, 8 * gesture.climb, py + (0.1 + 0.38 * up) * len, pz + 0.5 * len, -2.6, 0.4, 0.03 * legLength);
  }
  if (k > 1) {
    hold(leg, gesture.prone, 0.03 * legLength, pz - 0.8 * len, 2.4, 0.2, 0.1 * legLength);
    return;
  }
  const handed = habit.side > 0 ? 1 : 0,
    slack = seed * 7.7 - Math.floor(seed * 7.7); // how this one likes to sit: an arm or both over its knees
  if (slack > 0.35 && (slack > 0.65 || k === handed))
    hold(leg, sit, 0.5 * legLength, pz + (0.47 + 0.03 * odd) * len, 0.3, 0.7, 0.06 * legLength);
  if (k === handed) {
    if (habit.kind === 'scratch') {
      const rake = Math.sin(habit.time * TAU * 4.3) * (Math.sin(habit.time * 1.7) > -0.3 ? 1 : 0);
      hold(leg, 8 * on * sit, py - (0.42 + 0.035 * rake) * len, pz + 0.05 * len, -2.2, 1.2, 0.05 * legLength);
    } else if (habit.kind === 'eat') {
      // to the mouth, and down again for the next
      const up = 0.5 + 0.5 * Math.sin(Math.min(1, ((habit.time * 0.45) % 1) * 1.6) * TAU - TAU / 4);
      hold(
        leg,
        8 * on * sit,
        py + (0.12 * up - 0.45 * (1 - up)) * len,
        pz + (0.42 + 0.15 * (1 - up)) * len,
        -2.3 * up - 0.4,
        1.3,
        -0.16 * legLength * up,
      );
    }
  }
  hold(leg, gesture.prone, 0.03 * legLength, pz + (0.93 + 0.02 * odd) * len, -1.35, -0.1, 0.05 * legLength);
  if (k !== 1) return;
  hold(leg, 6 * gesture.beckon, py - 0.12 * len, pz + 0.78 * len, -1.6 + 0.35 * Math.sin(time * 3.1), 0.2);
  hold(leg, 6 * gesture.raise, py + 0.12 * len, pz + 0.66 * len, -2.2, 0.5, 0.04 * legLength);
}

export { NO_GESTURE, apeLimb };
