/**
 * Hats, packs and swords that are not part of a figure's skin and follow one of its bones.
 *
 * @level part
 * @module
 */

/**
 * Place a costume piece on its joint. An optional local offset fits items whose origin rests on the ground when dropped.
 *
 * @param {{ bone: THREE.Bone, obj: THREE.Object3D }} prop The piece and its joint.
 */
export function placeWornProp(prop) {
  const { bone, obj } = prop;
  if (obj.userData.wearOffset) bone.localToWorld(obj.position.fromArray(obj.userData.wearOffset));
  else bone.getWorldPosition(obj.position);
  bone.getWorldQuaternion(obj.quaternion);
}
