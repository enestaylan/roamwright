/**
 * What the bearings of the four-legged kinds share (animal-canine-bearing.js, beast-bearing.js): a foot taken off the ground to a place of its own, and
 * the turn of a head towards what holds the animal's attention.
 *
 * @level part
 * @module
 */
import { clamp, TAU } from '../../math/numbers/scalar.js';

/** The speed, against its leg's length, over which a body's feet go by its gait and none of them is lent to a rest or a wash. */
const HALTED = 0.04;

/**
 * The manner of a body for `stepRig` (motion/animals/quadruped.js), at rest.
 *
 * @returns {object} A new record: the body's shifts and turns, all none, and no foot held.
 */
const restingManner = () => ({
  dy: 0,
  dz: 0,
  pitch: 0,
  roll: 0,
  flip: 0,
  hips: 0,
  chest: 0,
  bend: 0, // to a side, the forehand and the quarters each: a beast curled up
  legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, out: 0, w: 0 })),
});

/**
 * Takes a foot off the ground towards a place of its own, by `weight`; several such claims on one foot are averaged.
 *
 * @param {{ y: number, z: number, a3: number, a4: number, w: number }} leg The foot's own record; changed.
 * @param {number} weight How strong this claim is, 0 to 1.
 * @param {number} y How high the foot is to be, in the body's frame.
 * @param {number} z How far ahead.
 * @param {number} a3 The angle of the leg's third joint, radians.
 * @param {number} a4 And of its foot.
 * @param {number} [out=0] How far to the side.
 */
function hold(leg, weight, y, z, a3, a4, out = 0) {
  if (weight <= 0) return;
  const k = weight / (leg.w + weight);
  leg.y += (y - leg.y) * k;
  leg.z += (z - leg.z) * k;
  leg.a3 += (a3 - leg.a3) * k;
  leg.a4 += (a4 - leg.a4) * k;
  leg.out += (out - leg.out) * k;
  leg.w = Math.min(1, leg.w + weight);
}

/**
 * Where the head should turn to, as a turn of the neck to the side: towards the place it watches ({ x, z }), if it is in sight.
 *
 * @param {{ x: number, z: number } | null} focus The place, metres; null for none.
 * @returns {number | null} Radians, at most 1 to a side; null for a place out of sight or too near.
 */
function gazeYaw(a, focus) {
  if (!focus) return null;
  const dx = focus.x - a.x,
    dz = focus.z - a.z;
  if (dx * dx + dz * dz < 2) return null;
  let dy = Math.atan2(dx, dz) - a.yaw;
  dy -= Math.round(dy / TAU) * TAU;
  return Math.abs(dy) < 1.9 ? clamp(dy, -1, 1) : null;
}

export { HALTED, gazeYaw, hold, restingManner };
