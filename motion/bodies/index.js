/** What any moving body rests on: limbs brought to a place and eased there, tables of poses, skins read back from their bones: what `roamwright` gives of them. @module */

export { hangBody } from './hung-body.js';
export { keepPose, mixFrom, mixOnFeet } from './kept-pose.js';
export { drawOf, wander } from './wander.js';
export { setFigurePose, supportFor } from './figure-support.js';
export { CAST_KINDS, createCastKinds, statureOf } from './cast-kinds.js';
export { LIMB_EASE, createLimbEase } from './limb-ease.js';
export { visitSkinnedVertices } from './skin-vertices.js';
export {
  solveEquineBearing,
  solveCollapseReaction,
  gatherSpeed,
  distalLagTime,
  solveCollapseBiomechanics,
  stepCloakBillow,
  stepGestureSprings,
  createCloakState,
  resetCloakState,
} from './action-dynamics.js';
export { footOnward, footHeight } from './foot-swing.js';
export { STILL, about, bindLimbChain, carried, turnedAfter } from './limb-chain.js';
export { skinAboutMesh, bindOf, unbindOf } from './skin-about-mesh.js';
export {
  POSE_LIE,
  FIGURE_POSES,
  POSE_OUT_L,
  POSE_TRUNK,
  LEGS_FREE,
  POSE_HIPS,
  POSE_THIGH_L,
  POSE_THIGH_R,
  POSE_ARM_L,
  POSE_ARM_R,
  POSE_OUT_R,
  easePose,
  editable,
  stanceOf,
  takePose,
  easeRateOf,
} from './figure-pose-table.js';
export { acrossOf, mirrorTurn, isMirrored, turnInWorld } from './body-side.js';
export { isRightHanded } from '../../geometry/people/handedness.js';
export { forgetPlacement } from './world-matrices.js';
export { createArmReach } from './arm-reach.js';
export { angleTo, anklePoints, footLine, goRound, leanTo, shank, shinLine, sideOf } from './limb-lines.js';
export { packPoseTable } from './pose-table.js';
export { PoseMix, MIX_SLOTS, MIX_CODE } from './pose-mix.js';
export { neckBetween, NeckBone } from './neck-turn.js';
