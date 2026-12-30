/**
 * Crowd figure GPU geometry and lightweight Euler skeleton rig for instanced crowd
 * pose-texture skinning.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import {
  ARM_L,
  ARM_R,
  BELT,
  BROW_L,
  BROW_R,
  CHEST,
  CHEST_AT,
  CLOAK,
  EYE_L,
  EYE_R,
  FORE_L,
  FORE_R,
  HAIR,
  HAND_L,
  HAND_R,
  HEAD,
  HEAD_JOINT,
  JAW,
  LEG_L,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  ARM_BONES,
  NAPE,
  ROOT,
  SHANK,
} from '../../geometry/bodies/figure-bones.js';
import { armOut } from '../../motion/bodies/arm-follow.js';
import { PERSON_SKELETON, bindBody } from '../../geometry/bodies/skeleton.js';

import { CROWD_BONES, CROWD_BONE_OF, CROWD_CHEST, CROWD_HAIR, CROWD_MORE } from '../../geometry/people/crowd-weld.js';

/** Number of sampled frames per baked faraway gait clip. */
export const CROWD_FAR_FRAMES = 40;

/** Ground speeds (m/s) baked into the distant/remote gait clips (idle, stroll, walk, brisk walk, run). */
export const CROWD_FAR_SPEEDS = [0, 0.75, 1.25, 1.85, 2.8];

/** Clip index immediately following the gait clips, from where on `CROWD_FAR_STILLS` lie one after another. */
export const CROWD_FAR_SIT = CROWD_FAR_SPEEDS.length;

/** What is done on the spot that is baked after them. */
export const CROWD_FAR_STILLS = ['sit', 'kneel', 'ground', 'ride', 'cycle', 'cross', 'heels', 'lie', 'prone', 'lean'];

/** The speed (m/s) a rider's far still is baked at: with the feet on the pedals. */
export const CROWD_FAR_CYCLE = 3;

/** Frames of each of those. */
export const CROWD_FAR_STILL = 8;

/**
 * Extracts the crowd rig from an assembled figure skeleton, reparenting upper-body bones
 * onto `CROWD_CHEST` and weapon bones onto the shins as ankles, and detaching plain XYZ Euler rotations
 * so crowd posing can evaluate forward kinematics without Three.js quaternion churn.
 *
 * @param {{ hi: { skeleton: THREE.Skeleton } }} figure Assembled figure with a `hi.skeleton`.
 * @returns {{
 *   bones: THREE.Bone[],
 *   body: import('../../geometry/bodies/skeleton.js').Body,
 *   boneInverses: THREE.Matrix4[],
 *   parentOf: number[],
 *   order: number[],
 *   base: THREE.Matrix4,
 *   sockets: Record<number, number[]>,
 *   more: import('../../motion/crowds/crowd-more-arms.js').CrowdArm[],
 * }} `more`: the arms past the first two. `sockets`: where each bone of the face turns, metres in the figure as it is modelled, for the near heads (crowd-heads.js).
 */
export function crowdRig(figure) {
  const skeleton = figure.hi.skeleton,
    skeletonBones = skeleton.bones;
  // a head's own size is the poser's (a look's `headSize`), and not part of how the rig is bound
  skeletonBones[HEAD].scale.setScalar(1);
  // (nor is how long its neck is and how it leans: figure-skeleton.js)
  const hair = skeletonBones[HAIR],
    stands = skeletonBones[HEAD].position.clone(),
    hangs = hair.position.clone(),
    thick = hair.scale.x;
  skeletonBones[HEAD].position.set(HEAD_JOINT[0], HEAD_JOINT[1] - CHEST_AT, HEAD_JOINT[2]);
  hair.position.set(0, NAPE[0] - CHEST_AT, NAPE[1]);
  hair.scale.setScalar(1);
  // and so is that of a broad one's hands: a crowd's bones are bound by a shift alone, and larger from the wrist on once they are
  const hands = [HAND_L, HAND_R].map(i => skeletonBones[i].scale.x);
  for (const i of [HAND_L, HAND_R]) skeletonBones[i].scale.setScalar(1);
  if (skeletonBones[ROOT].parent) skeletonBones[ROOT].parent.scale.x = 1; // the rig as it is modelled: the crowd's mirror is the poser's own (motion/crowds/crowd-pose.js)
  skeletonBones[ROOT].updateWorldMatrix(true, true);
  // (a look's own height is a scale over the whole figure: a crowd puts it on whoever is drawn, and it is none of the model's)
  const modelled = new THREE.Matrix4();
  if (skeletonBones[ROOT].parent) modelled.copy(skeletonBones[ROOT].parent.matrixWorld).invert();
  const sockets = Object.fromEntries(
    [LIDS, JAW, BROW_L, BROW_R, MOUTH_L, MOUTH_R, EYE_L, EYE_R].map(i => [
      i,
      new THREE.Vector3().setFromMatrixPosition(skeletonBones[i].matrixWorld).applyMatrix4(modelled).toArray(),
    ]),
  );
  // The crowd's chest stands where the named rig's does, and carries the head, arms, and cloak.
  const chest = skeletonBones[CROWD_CHEST];
  chest.position.copy(skeletonBones[CHEST].position);
  skeletonBones[ROOT].add(chest);
  for (const hung of [HEAD, ARM_L, ARM_R, CLOAK, HAIR]) chest.add(skeletonBones[hung]);
  // what hangs behind from the belt turns where the thighs do, and folds with them into a seat (motion/people/seated-skirt.js)
  skeletonBones[ROOT].add(skeletonBones[BELT]);
  skeletonBones[BELT].position.set(0, skeletonBones[LEG_L].position.y, 0);
  // Weapon slots 15 and 16 are repurposed as the left and right ankles for crowd figures.
  skeletonBones[7].add(skeletonBones[15]);
  skeletonBones[9].add(skeletonBones[16]);
  skeletonBones[15].position.set(0, -SHANK, 0);
  skeletonBones[16].position.set(0, -SHANK, 0);
  skeletonBones[11].rotation.x = 0;
  for (const [arm] of figure.moreArms ?? []) arm.parent.rotation.z = 0; // (it hangs out from the body by its shoulder: bound straight, posed so)
  skeletonBones[0].updateWorldMatrix(true, true);
  skeleton.calculateInverses();
  skeletonBones[HEAD].position.copy(stands);
  hair.position.copy(hangs);
  hair.scale.setScalar(thick);
  [HAND_L, HAND_R].forEach((i, n) => skeletonBones[i].scale.setScalar(hands[n]));
  const ownBones = all => [...all.slice(0, CROWD_HAIR), all[HAIR]], // the hair's comes last
    bones = ownBones(skeletonBones),
    parentOf = bones.map(bone => bones.indexOf(bone.parent)),
    order = [ROOT, CROWD_CHEST];
  for (let i = 1; i < CROWD_BONES; i++) if (i !== CROWD_CHEST) order.push(i);
  if (order.some((i, n) => (n ? !order.slice(0, n).includes(parentOf[i]) : parentOf[i] !== -1)))
    throw new Error('crowdRig: a crowd bone hangs from one outside its nineteen, or from one walked after it');
  for (const bone of bones) {
    if (bone.rotation.order !== 'XYZ') throw new Error('crowdRig: the walk reads angles in XYZ order');
    Object.defineProperty(bone, 'rotation', { value: bone.rotation.clone(), configurable: true, enumerable: true });
  }
  // further arms, whose shoulders hang from the chest as a figure's do
  const more = (figure.moreArms ?? []).map((arm, place) => ({
    at: [arm[0].parent.position.x, arm[0].parent.position.y],
    out: armOut(place),
    from: place % 2 ? [ARM_L, FORE_L, HAND_L] : [ARM_R, FORE_R, HAND_R], // the left one follows the right
    to: CROWD_MORE + place * ARM_BONES,
    bind: arm.map(bone => skeleton.boneInverses[skeletonBones.indexOf(bone)].elements.slice(12, 15)),
    long: [0, arm[1].position.y, arm[2].position.y],
  }));
  return {
    more,
    bones,
    body: bindBody(PERSON_SKELETON, name => bones[CROWD_BONE_OF[name]]),
    boneInverses: ownBones(skeleton.boneInverses),
    parentOf,
    order,
    base: (skeletonBones[0].parent?.matrixWorld ?? new THREE.Matrix4()).clone(),
    sockets,
  };
}
