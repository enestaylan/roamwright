/**
 * A limp body hanging from what holds it (`hangBody`): every joint, from the held part outwards, falls towards the ground as far
 * as it can turn, and what hangs from it falls in its turn, so a neck lolls over, a tail hangs straight and a wing droops from its
 * shoulder. For anything built on bones; the frame it is held in is set first.
 *
 * ```js
 * const [arm, hand] = [new THREE.Bone(), new THREE.Bone()];
 * hand.position.z = 0.5;
 * arm.add(hand);
 * new THREE.Group().add(arm);
 * hangBody([{ bone: arm, along: [0, 0, 1], limit: 1.2 }, { bone: hand, along: [0, 0, 1] }]); // from the held part outwards
 * ```
 *
 * @level part
 * @need a limp body carried in somebody's arms, or hung by a rope
 * @module
 */
import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { isMirrored } from './body-side.js';

const down = new THREE.Vector3(),
  way = new THREE.Vector3(),
  axis = new THREE.Vector3(),
  parent = new THREE.Quaternion(),
  turn = new THREE.Quaternion(),
  rest = new THREE.Quaternion();

/**
 * One joint of a hanging body.
 * @typedef {object} HungJoint
 * @property {THREE.Object3D} bone - The bone that turns there.
 * @property {number[]} along - The way the part beyond the joint lies when the bone is not turned, in the bone's own frame.
 * @property {number} [limit=1] - The furthest it turns from its rest, radians.
 * @property {number} [give=1] - How far it goes of the way to hanging straight down (1), as stiff as it still is (0).
 * @property {number[]} [set=[0, 0, 0]] - Radians about x, y and z it is turned by first: the way it was left when it stiffened.
 */

/**
 * Hangs a body's joints, in the order given: a joint before those it carries.
 * @param {HungJoint[]} joints
 * @param {{ pull?: number[] }} [options] - `pull`: the way things fall, a world direction ([0, -1, 0]).
 */
export function hangBody(joints, { pull = [0, -1, 0] } = {}) {
  for (const { bone, along, limit = 1, give = 1, set = [0, 0, 0] } of joints) {
    bone.rotation.set(set[0], set[1], set[2]);
    rest.copy(bone.quaternion);
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(parent).invert();
    down.fromArray(pull).normalize().applyQuaternion(parent);
    if (isMirrored(bone.parent)) down.x = -down.x;
    way.fromArray(along).normalize().applyQuaternion(rest);
    const angle = Math.acos(clamp(way.dot(down), -1, 1));
    axis.crossVectors(way, down);
    // straight up there is no way it would rather fall: it stays as it is
    if (axis.lengthSq() < 1e-10) continue;
    turn.setFromAxisAngle(axis.normalize(), Math.min(angle * give, limit));
    bone.quaternion.premultiply(turn);
  }
}
