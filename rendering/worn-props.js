/** Place a costume piece on its joint. An optional local offset fits items whose origin rests on the ground when dropped. */
export function placeWornProp(prop) {
  const { bone, obj } = prop;
  if (obj.userData.wearOffset) bone.localToWorld(obj.position.fromArray(obj.userData.wearOffset));
  else bone.getWorldPosition(obj.position);
  bone.getWorldQuaternion(obj.quaternion);
}
