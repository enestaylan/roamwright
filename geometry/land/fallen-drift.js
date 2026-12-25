/**
 * Where bodies come to lie that fell or were driven down a cliff: in a long drift along its foot, heaped against the rock and thinning out over
 * the flat. None stays on ground too steep for it: it comes down to where a body will lie, and lies along the slope there.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { fallenDrift } from 'roamwright/geometry/land/fallen-drift.js';
 *
 * const lying = [...fallenDrift({ count: 40, x: [-12, -4], z: [-24, 24], groundAt, random: mulberry32(9) })];
 * ```
 *
 * @level part
 * @need beasts or soldiers lying where they fell at the foot of a cliff
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

const UP = new Vector3(0, 1, 0),
  ABOUT = 0.6, // metres to either side of a place that its slope is read over
  STEP = 0.4; // metres it slides at a time

/**
 * Lays them.
 *
 * @param {object} drift
 * @param {number} drift.count - How many.
 * @param {[number, number]} drift.x - From the rock, where they lie thickest, to the last of them on the flat, metres.
 * @param {[number, number]} drift.z - From one end of the drift to the other.
 * @param {(x: number, z: number) => number} drift.groundAt - The ground's height, metres.
 * @param {() => number} drift.random - Numbers from 0 to 1.
 * @param {[number, number]} [drift.size=[0.8, 1.04]] - The least and the greatest of them, times their shape's own.
 * @param {number} [drift.heaped=0.7] - How high they are piled against the rock, metres.
 * @param {number} [drift.steep=0.5] - Metres up for one along: nothing stays on more.
 * @returns {Generator<Matrix4>} Where each lies, for a shape that lies on its side with its lowest point at the origin. One at a time, so that whoever
 *   lays them may draw what else each is like from the same numbers.
 */
export function* fallenDrift({ count, x: [rock, flat], z: [from, to], groundAt, random, size = [0.8, 1.04], heaped = 0.7, steep = 0.5 }) {
  const tilt = new Matrix4(),
    turn = new Quaternion(),
    up = new Vector3();
  // how steep the ground is about a point, and the way up from it into `up`
  const slopeAt = (x, z) => {
    const alongX = groundAt(x + ABOUT, z) - groundAt(x - ABOUT, z),
      alongZ = groundAt(x, z + ABOUT) - groundAt(x, z - ABOUT);
    up.set(-alongX, ABOUT * 2, -alongZ).normalize();
    return Math.hypot(alongX, alongZ) / (ABOUT * 2);
  };
  for (let i = 0; i < count; i++) {
    const out = random() ** 1.7,
      z = from + (to - from) * random(),
      over = (1 - out) * random() * heaped,
      scale = size[0] + random() * (size[1] - size[0]);
    let x = rock + (flat - rock) * out;
    while (x < flat + 2 && slopeAt(x, z) > steep) x += STEP;
    const lying = TRS(0, 0, 0, scale, scale, scale, random() * TAU, (random() - 0.5) * 0.5 * over).clone();
    lying.premultiply(tilt.makeRotationFromQuaternion(turn.setFromUnitVectors(UP, up)));
    yield lying.setPosition(x, groundAt(x, z) + over, z);
  }
}
