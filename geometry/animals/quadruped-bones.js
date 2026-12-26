/**
 * The two sides of a quadruped's skeleton (its bones are numbered in motion/animals/quadruped-rig.js).
 *
 * @level part
 * @module
 */
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';

/**
 * The bone on the other side of the body that answers one: a limb is told for the right and mirrored to the left.
 *
 * @param {number} bone A bone's number.
 * @returns {number} Its twin's, or its own where it stands in the middle.
 */
export function mirrorBone(bone) {
  for (const [right, left] of [
    [LEGS[1], LEGS[0]],
    [LEGS[3], LEGS[2]],
  ]) {
    if (bone >= right && bone < right + 4) return bone - right + left;
    if (bone >= left && bone < left + 4) return bone - left + right;
  }
  if (bone === BONE.scapula) return BONE.scapulaL;
  if (bone === BONE.scapulaL) return BONE.scapula;
  return bone;
}
