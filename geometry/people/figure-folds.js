/**
 * The skin of a forearm or a shin that folds halfway down, bound to the joint there (motion/people/figure-folds.js hangs and moves it).
 *
 * ```js
 * const [bone, top, length] = LIMB_FOLDS[0]; // a left forearm, and one point halfway down it
 * const parts = { position: [0.3, top - length / 2, 0], skinIndex: [bone, 0, 0, 0], skinWeight: [255, 0, 0, 0] };
 * weightFolds(parts, 16, [0.04, 0, 0, 0]); // the point now follows the joint added there
 * ```
 *
 * @level part
 * @need an arm or a leg that hangs broken, or bends where no joint is
 * @module
 */

import { FOREARM, FORE_L, FORE_R, HIPS, SHANK, SHIN_L, SHIN_R, SHOULDERS, THIGH, UPPER_ARM } from '../bodies/figure-bones.js';

/**
 * The limbs that may fold between their joints: the bone, the height of its joint, its length (figure units). The main joints still solve
 * the positions of the feet and hands. Each extra joint lies halfway down one lower limb and folds away from that line as the parent
 * bends. Only its own skin follows.
 */
export const LIMB_FOLDS = [
  [FORE_L, SHOULDERS - UPPER_ARM, FOREARM],
  [FORE_R, SHOULDERS - UPPER_ARM, FOREARM],
  [SHIN_L, HIPS - THIGH, SHANK],
  [SHIN_R, HIPS - THIGH, SHANK],
];

/**
 * Bind the skin between each pair of endpoints to its middle joint. Folds are signed offsets in
 * figure metres in left arm, right arm, left shin, right shin order. A zero leaves a limb alone.
 *
 * @param {object} parts The skin's arrays: `position`, `skinIndex`, `skinWeight`; changed.
 * @param {number} firstBone The number of the first of the added bones.
 * @param {number[]} folds How far each fold stands out, metres.
 */
export function weightFolds(parts, firstBone, folds) {
  const { position, skinIndex, skinWeight } = parts;
  for (const [i, [parent, top, length]] of LIMB_FOLDS.entries()) {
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
