import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Builds the two-handed scene prop placement function. The caller runs it while both arms
 * are free to support the load. Scratch vectors belong to this prop registry.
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

  function placeFrame(obj, offset, scale, sin, cos, yaw) {
    if (offset) {
      const [x, y, z] = offset;
      obj.position.x += (cos * x + sin * z) * scale;
      obj.position.y += y * scale;
      obj.position.z += (-sin * x + cos * z) * scale;
    } else obj.position.y += 0.025;
    obj.quaternion.setFromAxisAngle(UP, yaw);
  }

  return function placeCarriedProp(prop) {
    const { hand, left, obj, s, carrySpan, carryGrips, carryOffset, carryYaw } = prop,
      radius = prop.grip * s,
      position = obj.position,
      sin = Math.sin(hand.yaw),
      cos = Math.cos(hand.yaw);
    inHand(hand, radius, otherHand, !left);
    position.lerp(otherHand, 0.5);
    if (carryGrips) {
      // Set the load's frame before solving either arm so the two palms share the same rigid body.
      placeFrame(obj, carryOffset, s, sin, cos, hand.yaw + carryYaw);
      leftTarget.fromArray(carryGrips[0]).multiplyScalar(s).applyQuaternion(obj.quaternion).add(position);
      rightTarget.fromArray(carryGrips[1]).multiplyScalar(s).applyQuaternion(obj.quaternion).add(position);
      guideCarryHand(hand, true, leftTarget, radius, 1);
      guideCarryHand(hand, false, rightTarget, radius, 1);
      return;
    }
    if (carrySpan > 0 && hand.armL && hand.armR) {
      const span = carrySpan * s;
      leftTarget.set(position.x - cos * span, position.y, position.z + sin * span);
      rightTarget.set(position.x + cos * span, position.y, position.z - sin * span);
      guideCarryHand(hand, true, leftTarget, radius, 0.92);
      guideCarryHand(hand, false, rightTarget, radius, 0.92);
      inHand(hand, radius, position, left);
      inHand(hand, radius, otherHand, !left);
      position.lerp(otherHand, 0.5);
    }
    placeFrame(obj, carryOffset, s, sin, cos, hand.yaw + carryYaw);
  };
}
