/**
 * How the back of a skirt goes with whoever sits down. Before, a skirt lies on the thighs and goes with them; behind, it hangs from the seat on a
 * bone of its own. As the thighs come up that bone turns with them, so that the cloth lies flat under them, pressed on the seat, instead of standing
 * out behind.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { restPose } from 'roamwright/motion/people/pastimes.js';
 * import { foldSkirt } from 'roamwright/motion/people/seated-skirt.js';
 *
 * const body = bindBody(),
 *   back = { rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }; // the bone, which turns where the thighs do
 * restPose(body, 'sit', { t: 0, own: 0, rest: 0, shift: 0 });
 * foldSkirt(back, body);
 * ```
 *
 * @level part
 * @need a skirt or a dress on somebody who sits
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const FOLDS = [0.6, 1.15], // radians the thighs are raised at which the cloth begins to go with them, and goes wholly
  OVER_EDGE = 0.03, // metres past the knees that what lies under the thighs reaches
  PRESSED = 0.55; // how deep what stands out behind is then, of itself

/**
 * Sets the bone that carries the back of a skirt, by where both thighs point. Of one who stands or walks it is left as it hangs.
 *
 * @param {{ rotation: { x: number, z: number }, scale: { y: number, z: number } }} back The bone. It hangs from the hips' bone, at the height the thighs turn at.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Whose it is, posed: its `legs` are read, and the lengths of its `rig`.
 * @param {number} [hangs=0] How far under the joints of the thighs the skirt reaches, metres.
 * @returns {number} How far it lies, 0 hanging to 1 pressed on the seat.
 */
export function foldSkirt(back, { legs, rig }, hangs = 0) {
  let [aside, down, ahead, least] = [0, 0, 0, Infinity];
  for (const { thigh } of legs) {
    // which way it points, from its turns in the order XYZ
    const { x, y, z } = thigh.rotation,
      plumb = Math.cos(x) * Math.cos(z) - Math.sin(x) * Math.sin(y) * Math.sin(z);
    aside += Math.cos(y) * Math.sin(z);
    down += plumb;
    ahead -= Math.sin(x) * Math.cos(z) + Math.cos(x) * Math.sin(y) * Math.sin(z);
    least = Math.min(least, Math.acos(clamp(plumb, -1, 1)));
  }
  const lies = ahead > 0 ? sstep(FOLDS[0], FOLDS[1], least) : 0,
    long = Math.hypot(aside, down, ahead) || 1;
  back.rotation.x = lies ? -lies * Math.atan2(ahead, down) : 0;
  back.rotation.z = lies ? lies * Math.asin(aside / long) : 0;
  back.scale.z = lerp(1, PRESSED, lies);
  back.scale.y = hangs ? lerp(1, Math.min(1, (rig.thigh + OVER_EDGE) / hangs), lies) : 1; // what is longer falls over the edge of the seat with its sides
  return lies;
}
