/** Optional intermediate joints in a figure's forearms and shins. */
import { FOREARM, FORE_L, FORE_R, HIPS, SHANK, SHIN_L, SHIN_R, SHOULDERS, THIGH, UPPER_ARM } from './figure-bones.js';

// The main joints still solve the positions of the feet and hands. Each extra joint lies halfway
// down one lower limb and folds away from that line as the parent bends. Only its own skin follows.
const segments = [
  [FORE_L, SHOULDERS - UPPER_ARM, FOREARM],
  [FORE_R, SHOULDERS - UPPER_ARM, FOREARM],
  [SHIN_L, HIPS - THIGH, SHANK],
  [SHIN_R, HIPS - THIGH, SHANK],
];

/** Bind the skin between each pair of endpoints to its middle joint. Folds are signed offsets in
 * figure metres in left arm, right arm, left shin, right shin order. A zero leaves a limb alone. */
export function weightFolds(parts, firstBone, folds) {
  const { position, skinIndex, skinWeight } = parts;
  for (const [i, [parent, top, length]] of segments.entries()) {
    if (!folds[i]) continue;
    for (let k = 0; k < skinIndex.length; k += 4) {
      const share = 1 - Math.abs((2 * (top - position[(k / 4) * 3 + 1])) / length - 1);
      if (share <= 0) continue;
      let source = -1,
        empty = -1;
      for (let j = k; j < k + 4; j++) {
        if (skinWeight[j] && skinIndex[j] === parent) source = j;
        else if (!skinWeight[j]) empty = j;
      }
      if (source < 0 || empty < 0) continue;
      const mass = Math.round(skinWeight[source] * share);
      skinWeight[source] -= mass;
      skinWeight[empty] = mass;
      skinIndex[empty] = firstBone + i;
    }
  }
}

/** Hang the intermediate skin bones on their respective limbs, after the figure's finger bones. */
export function hangFolds(bones, folds, Bone) {
  const joints = [];
  for (const [i, [parent, , length]] of segments.entries()) {
    const bone = new Bone();
    bone.position.y = -length / 2;
    bones[parent].add(bone);
    bones.push(bone);
    if (folds[i]) joints.push({ bone, offset: folds[i] });
  }
  return joints;
}

/** Follow the hinge's current flexion while keeping the wrist or sole on its solved mark. */
export function poseFolds(joints) {
  for (let i = 0; i < joints.length; i++) {
    const { bone, offset } = joints[i];
    bone.position.z = offset * (1 + 0.55 * Math.sin(bone.parent.rotation.x));
  }
}
