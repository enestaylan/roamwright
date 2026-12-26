/**
 * The further arms of a crowd's people (geometry/people/more-arms.js), posed after everything else of them is: each does what the first arm of the
 * other side does, as a figure's own does (arm-follow.js), so that no pose of a crowd has to know of them.
 *
 * ```js
 * import { CROWD_BONES } from 'roamwright/geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from 'roamwright/geometry/people/crowd-own.js';
import { crowdRig } from 'roamwright/rendering/people/crowd-rig.js';
 * import { walkBones } from 'roamwright/motion/crowds/crowd-bones.js';
 * import { poseMoreArms } from 'roamwright/motion/crowds/crowd-more-arms.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const rig = crowdRig(createPerson({ garb: 'tunic', shoulders: [1.43, 1.24] }, { detail: 1 }).figure),
 *   world = new Float64Array(CROWD_BONES * 12);
 * walkBones(rig, world); // the seventeen that every body has
 * poseMoreArms(rig, world, 0, new Float32Array(2 * CROWD_POSE_WIDTH * 4)); // and those `rig.more` tells of, in two rows of the poses
 * ```
 *
 * @level part
 * @need more than two arms on one of a crowd
 * @module
 */
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';
import { CROWD_CHEST } from '../../geometry/people/crowd-weld.js';
import { SHARE } from '../bodies/arm-follow.js';

/**
 * @typedef {object} CrowdArm
 * @property {number[]} at Where its shoulder is on the chest, [x, y] metres.
 * @property {number} out How far out from the body it hangs, radians toward +x.
 * @property {number[]} from The crowd's bones it follows: an upper arm, a forearm, a hand.
 * @property {number} to The first of its own three.
 * @property {number[][]} bind What takes each back from where it is modelled, metres.
 * @property {number[]} long How far each hangs from the one above it, metres.
 */

const _up = new Float64Array(12), // the bone above: three axes and a place
  _own = new Float64Array(9);

// Turns the axes of `_up` by plain angles about x, y and z, as crowd-bones.js walks a bone.
function turn(x, y, z) {
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  _own[0] = cy * cz;
  _own[1] = cx * sz + sx * cz * sy;
  _own[2] = sx * sz - cx * cz * sy;
  _own[3] = -cy * sz;
  _own[4] = cx * cz - sx * sz * sy;
  _own[5] = sx * cz + cx * sz * sy;
  _own[6] = sy;
  _own[7] = -sx * cy;
  _own[8] = cx * cy;
  for (let axis = 0; axis < 3; axis++) {
    const a = _up[axis],
      b = _up[3 + axis],
      c = _up[6 + axis];
    for (let k = 0; k < 9; k += 3) _up[k + axis] = a * _own[k] + b * _own[k + 1] + c * _own[k + 2];
  }
}

/**
 * Writes the further arms of one of a crowd into the pose texture, once their other bones are posed.
 * @param {{ bones: object[], more: CrowdArm[] }} rig The crowd's rig (rendering/people/crowd-rig.js).
 * @param {Float64Array} world Its bones in the world, twelve numbers each (crowd-bones.js, walkBones).
 * @param {number} row The first of the member's two rows.
 * @param {Float32Array} data The poses.
 */
export function poseMoreArms({ bones, more }, world, row, data) {
  for (const { at, out, from, to, bind, long } of more) {
    for (let k = 0; k < 12; k++) _up[k] = world[CROWD_CHEST * 12 + k];
    for (let axis = 0; axis < 3; axis++) _up[9 + axis] += _up[axis] * at[0] + _up[3 + axis] * at[1];
    turn(0, 0, out);
    let dst = (row * CROWD_POSE_WIDTH + to * 3) * 4;
    for (let i = 0; i < from.length; i++) {
      const { x, y, z } = bones[from[i]].rotation,
        [bx, by, bz] = bind[i];
      for (let axis = 0; axis < 3; axis++) _up[9 + axis] += _up[3 + axis] * long[i];
      turn(x * SHARE, -y * SHARE, -z * SHARE);
      for (let axis = 0; axis < 3; axis++) {
        // (drawn mirrored, as the crowd's other bones are: crowd-pose.js)
        const across = axis ? 1 : -1,
          a = _up[axis] * across,
          b = _up[3 + axis] * across,
          c = _up[6 + axis] * across;
        data[dst++] = -a;
        data[dst++] = b;
        data[dst++] = c;
        data[dst++] = _up[9 + axis] * across + bx * a + by * b + bz * c;
      }
    }
  }
}
