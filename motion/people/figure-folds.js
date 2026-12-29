/**
 * Optional intermediate joints in a figure's forearms and shins, as they hang and move (geometry/people/figure-folds.js binds the skin to them).
 *
 * ```js
 * const bones = Array.from({ length: 16 }, () => new THREE.Bone()); // a figure's own
 * const joints = hangFolds(bones, [0.05, 0, 0, 0], THREE.Bone); // the left forearm gives by 5 cm
 * poseFolds(joints); // each frame
 * ```
 *
 * @level part
 * @need a broken arm that swings, or a leg that gives halfway
 * @module
 */

import { LIMB_FOLDS } from '../../geometry/people/figure-folds.js';

/**
 * Hang the intermediate skin bones on their respective limbs, after the figure's finger bones.
 *
 * @param {Function} Bone The class of a bone (`THREE.Bone`).
 * @param {number[]} folds As `weightFolds`'s.
 * @returns {object[]} The added bones, for {@link poseFolds}.
 */
export function hangFolds(bones, folds, Bone) {
  const joints = [];
  for (const [i, [parent, , length]] of LIMB_FOLDS.entries()) {
    const bone = new Bone();
    bone.position.y = -length / 2;
    bones[parent].add(bone);
    bones.push(bone);
    if (folds[i]) joints.push({ bone, offset: folds[i] });
  }
  return joints;
}

/**
 * Follow the hinge's current flexion while keeping the wrist or sole on its solved mark.
 *
 * @param {object[]} joints What {@link hangFolds} gave.
 */
export function poseFolds(joints) {
  for (let i = 0; i < joints.length; i++) {
    const { bone, offset } = joints[i];
    bone.position.z = offset * (1 + 0.55 * Math.sin(bone.parent.rotation.x));
  }
}
