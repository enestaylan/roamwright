/**
 * Both feet of somebody who stands kept flat where they stand, while the hips go from the one over to the other. The leg that bears them is as good as
 * straight and the other bends by as much as its hip has sunk, as a person's do; the crowd's quicker way eases the free knee and lifts its heel, which is seen
 * from a step away. No foot slides, for its place is the person's own and not the weight's; and the hips go along
 * with feet that step, so that whoever stands is over them and never leans back on their heels.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { plantBothFeet } from 'roamwright/motion/people/both-feet.js';
 *
 * const body = bindBody();
 * body.root.rotation.z = 0.07; // the hips over one leg
 * plantBothFeet(body, { ahead: 0.06 }); // the left foot half a shoe before the right one, both on the ground
 * ```
 *
 * @level part
 * @module
 */
import { TAU, clamp } from '../../math/numbers/scalar.js';

const STRAIGHT = 0.9985, // the share of its length a bearing leg is long: nobody locks a knee
  TOES_OUT = 0.14, // radians each foot points out
  OVER = 0.038, // how far before their ankles the hips of somebody who stands are, metres: the weight is over the middle of the foot
  TOES_HANG = 5, // and how far the toes of one that is lifted hang, for each metre
  STAYS = Object.freeze({ x: 0, z: 0, up: 0, turn: 0 });

// The hip of a leg in the world, and the root's turns, as `plantBothFeet` works on them.
const _r = new Float64Array(9),
  _hip = [0, 0, 0];

function turnsOf({ x, y, z }) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  _r[0] = cy * cz;
  _r[1] = -cy * sz;
  _r[2] = sy;
  _r[3] = cx * sz + sx * sy * cz;
  _r[4] = cx * cz - sx * sy * sz;
  _r[5] = -sx * cy;
  _r[6] = sx * sz - cx * sy * cz;
  _r[7] = sx * cz + cx * sy * sz;
  _r[8] = cx * cy;
}
// A bone that was never given a place has its skeleton's length.
const longOf = ({ position }, own) => (position.y ? -position.y : own);
const hipOf = ({ thigh, at }, k) => {
  const { x, y, z } = thigh.position;
  return y ? (k ? (k === 1 ? y : z) : x) : at[k];
};
function hipInWorld(root, leg) {
  const [x, y, z] = [hipOf(leg, 0), hipOf(leg, 1), hipOf(leg, 2)],
    { position } = root;
  _hip[0] = position.x + _r[0] * x + _r[1] * y + _r[2] * z;
  _hip[1] = position.y + _r[3] * x + _r[4] * y + _r[5] * z;
  _hip[2] = position.z + _r[6] * x + _r[7] * y + _r[8] * z;
}

/**
 * Sets the legs of a body that was posed standing, and brings its hips over them.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed: its root leans, turns and stands to a side as it will. Its legs' turns are
 *   written, and its root is moved over the feet.
 * @param {object} [how]
 * @param {number} [how.ahead=0] How far before the right foot the left one stands (metres, of a person of common size; under 0 behind it).
 * @param {number} [how.apart=0] How much further out than under its hip each foot stands.
 * @param {number} [how.over=0.038] How far before the middle of both ankles the hips are kept. They go along with feet that are moved, or one would lean back over their heels.
 * @param {number} [how.out=0.14] How far each foot points out, radians.
 * @param {{ x: number, z: number, up: number, turn: number }[]} [how.moved] For each leg, in the body's order, how far its foot is from there: aside, forward and up in metres of a
 *   person of common size, and how far it is turned, radians. One who takes a small step has theirs lifted over (small-steps.js).
 */
export function plantBothFeet(body, { ahead = 0, apart = 0, over = OVER, out = TOES_OUT, moved } = {}) {
  const { root, legs, size } = body;
  let [aside, on] = [0, over];
  for (let i = 0; i < legs.length; i++) {
    const { x, z } = moved?.[i] ?? STAYS;
    aside += x / legs.length;
    on += z / legs.length;
  }
  root.position.x += aside * size;
  root.position.z += on * size;
  turnsOf(root.rotation);
  let rise = Infinity;
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i],
      { x: aside, z: on, up } = moved?.[i] ?? STAYS;
    hipInWorld(root, leg);
    const [upper, lower] = [longOf(leg.shin, leg.long[0]), longOf(leg.foot, leg.long[1])],
      ankle = hipOf(leg, 1) - upper - lower + up * size,
      far = (upper + lower) * STRAIGHT,
      x = hipOf(leg, 0) + (leg.side * apart + aside) * size - _hip[0],
      z = footAhead(body, leg, ahead) + on * size - _hip[2];
    rise = Math.min(rise, ankle + Math.sqrt(Math.max(0, far * far - x * x - z * z)) - _hip[1]);
  }
  if (rise === Infinity) return;
  root.position.y += rise;
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i],
      { x: aside, z: on, up, turn } = moved?.[i] ?? STAYS;
    hipInWorld(root, leg);
    const { thigh, shin, foot, side } = leg,
      [upper, lower] = [longOf(shin, leg.long[0]), longOf(foot, leg.long[1])],
      wx = hipOf(leg, 0) + (side * apart + aside) * size - _hip[0],
      wy = hipOf(leg, 1) - upper - lower + up * size - _hip[1],
      wz = footAhead(body, leg, ahead) + on * size - _hip[2],
      // from the hip to the ankle, as the hips are turned
      x = _r[0] * wx + _r[3] * wy + _r[6] * wz,
      y = _r[1] * wx + _r[4] * wy + _r[7] * wz,
      z = _r[2] * wx + _r[5] * wy + _r[8] * wz,
      far = Math.min(Math.hypot(x, y, z), upper + lower),
      knee = Math.acos(clamp((far * far - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)),
      behind = lower * Math.sin(knee),
      down = Math.sqrt(Math.max(1e-9, far * far - behind * behind)),
      splay = Math.asin(clamp(x / down, -1, 1));
    let swing = Math.atan2(z, y) - Math.atan2(-behind, -down * Math.cos(splay));
    if (swing > Math.PI) swing -= TAU;
    else if (swing < -Math.PI) swing += TAU;
    thigh.rotation.set(swing, 0, splay);
    shin.rotation.x = knee;
    foot.rotation.set(-swing - knee - root.rotation.x + up * TOES_HANG, side * out + turn - root.rotation.y, -splay - root.rotation.z);
  }
}

// How far forward of the hips' rest a foot stands: the one half the way before it, the other as far behind. A body's left is the side its right hand is not on.
const footAhead = ({ size, hand }, { side }, ahead) => (side === hand ? -0.5 : 0.5) * ahead * size;
