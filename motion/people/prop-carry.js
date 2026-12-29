/**
 * Carries a load in both hands: the thing goes between them and the hands follow its grips. Taken up out of one hand, or let go into it, it does so
 * over a moment, so that neither the load nor an arm is elsewhere from one frame to the next.
 *
 * ```js
 * const crate = { hand: 'keeper' };
 * const share = borneShare(crate, true, dt); // 0 in one hand to 1 in both
 * ```
 *
 * @level part
 * @need a crate or a tray borne in both hands
 * @module
 */

import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { acrossOf } from '../bodies/body-side.js';

const UP = new THREE.Vector3(0, 1, 0),
  TAKES_UP = 0.4; // seconds in which a load goes from one hand into both, and back

/**
 * How far a thing in somebody's hand is borne by both this frame.
 * @param {object} prop Its record: `hand`, who has it. What is found is kept on it (`borne`, 0 to 1 by the clock, and `borneBy`).
 * @param {boolean} both Whether both hands bear it now. Who is first seen with it so has had it all along.
 * @param {number} dt Seconds.
 * @returns {number} 0, in the one hand, to 1, between the two.
 */
export function borneShare(prop, both, dt) {
  const to = both ? 1 : 0;
  if (prop.borneBy !== prop.hand) {
    prop.borneBy = prop.hand;
    prop.borne = to;
  } else prop.borne = both ? Math.min(1, prop.borne + dt / TAKES_UP) : Math.max(0, prop.borne - dt / TAKES_UP);
  return sstep(0, 1, prop.borne);
}

/**
 * Builds the two-handed scene prop placement function. The caller runs it while both arms
 * are free to support the load. Scratch vectors belong to this prop registry.
 *
 * @param {Function} inHand Puts a thing into one hand.
 * @param {Function} reachArm Brings a hand to a place (`motion/bodies/arm-reach.js`).
 * @returns {(prop: object, share?: number) => void} Places one that stands in its first hand, by how far both bear it (`borneShare`; 1, if not said).
 */
export function createPropCarry(inHand, reachArm) {
  const otherHand = new THREE.Vector3(),
    rest = new THREE.Vector3(),
    localGrip = new THREE.Vector3(),
    leftTarget = new THREE.Vector3(),
    rightTarget = new THREE.Vector3();

  function guideCarryHand(actor, left, target, radius, weight) {
    const arm = left ? actor.armL : actor.armR,
      fore = left ? actor.foreL : actor.foreR,
      wrist = left ? actor.handL : actor.handR;
    if (!arm || !fore || !wrist || !arm.parent) return;
    arm.parent.updateWorldMatrix(true, false);
    inHand(actor, radius, localGrip, left);
    wrist.worldToLocal(localGrip);
    reachArm(arm, fore, wrist, rest, localGrip, target, left ? -1 : 1, weight);
    arm.updateWorldMatrix(false, true);
  }

  function placeFrame({ obj, s, carryOffset: offset, carryYaw, hand }, share, sin, cos) {
    const scale = s * share;
    if (offset) {
      const [x, y, z] = offset;
      obj.position.x += (cos * x + sin * z) * scale;
      obj.position.y += y * scale;
      obj.position.z += (-sin * x + cos * z) * scale;
    } else obj.position.y += 0.025 * share;
    obj.quaternion.setFromAxisAngle(UP, hand.yaw + carryYaw * share);
  }

  return function placeCarriedProp(prop, share = 1) {
    const { hand, left, obj, s: scale, carrySpan, carryGrips } = prop,
      radius = prop.grip * scale,
      position = obj.position,
      sin = Math.sin(hand.yaw),
      cos = Math.cos(hand.yaw),
      near = acrossOf(hand); // 1: the arm named left is at the load's own -x side; -1: at its +x side (body-side.js)
    inHand(hand, radius, otherHand, !left);
    position.lerp(otherHand, 0.5 * share);
    if (carryGrips) {
      // Set the load's frame before solving either arm so the two palms share the same rigid body.
      placeFrame(prop, share, sin, cos);
      leftTarget.fromArray(carryGrips[0]).multiplyScalar(scale).applyQuaternion(obj.quaternion).add(position);
      rightTarget.fromArray(carryGrips[1]).multiplyScalar(scale).applyQuaternion(obj.quaternion).add(position);
      guideCarryHand(hand, near > 0, leftTarget, radius, share);
      guideCarryHand(hand, near < 0, rightTarget, radius, share);
      return;
    }
    if (carrySpan > 0 && hand.armL && hand.armR) {
      const span = carrySpan * scale;
      leftTarget.set(position.x - cos * span, position.y, position.z + sin * span);
      rightTarget.set(position.x + cos * span, position.y, position.z - sin * span);
      guideCarryHand(hand, near > 0, leftTarget, radius, 0.92 * share);
      guideCarryHand(hand, near < 0, rightTarget, radius, 0.92 * share);
      inHand(hand, radius, position, left);
      inHand(hand, radius, otherHand, !left);
      position.lerp(otherHand, 0.5 * share);
    }
    placeFrame(prop, share, sin, cos);
  };
}
