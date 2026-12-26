/**
 * The skeleton a hound and a horse share: its bones by number, a rig made of them, bound to a skin, and where each bone rests.
 *
 * ```js
 * import * as THREE from 'three';
 * import { BONE, QUADRUPED_BONES, rememberBoneRest, restoreBoneRest } from 'roamwright/motion/animals/quadruped-rig.js';
 *
 * const bones = Array.from({ length: QUADRUPED_BONES }, () => new THREE.Bone()), // a beast's own are its rig's `bones`
 *   jaw = bones[BONE.jaw];
 * rememberBoneRest(jaw);
 * jaw.position.y -= 0.02; // metres
 * restoreBoneRest(jaw); // back to where it was
 * ```
 *
 * @level matter
 * @need a bone of a beast by its name, to hang something on or to move
 * @module
 */

import * as THREE from 'three';
import { skinAboutMesh } from '../bodies/skin-about-mesh.js';
import { createGaitState } from './quadruped-gaits.js';
import { slope } from './quadruped-legs.js';
import { createTrunk } from './trunk-sway.js';

/**
 * The skeleton of a beast on four legs, by numbers. `BONE` names the bones ("L" is the left side), `LEGS` holds the first bone of each
 * leg (fore left, fore right, hind left, hind right), `QUADRUPED_BONES` is how many a beast with all of them has and `MANE_BONES` how many hang
 * its mane.
 */
const BONE = {
    ...{ root: 0, hips: 1, chest: 2, neck: 3, neck2: 4, head: 5, jaw: 6, earL: 7, earR: 8, lip: 9, tail: 26, crest: 29 },
    ...{ ribs: 30, neck3: 31, scapulaL: 32, scapula: 33, mane: 34, forelock: 39, tail4: 40 },
    ...{ eyeL: 41, eyeR: 42, lidL: 43, lidR: 44 },
    tongue: 39, // a beast without a forelock has a tongue that can hang out on that bone
  },
  MANE_BONES = 5,
  QUADRUPED_BONES = 41, // how many a creature with all of them has
  LEGS = [10, 14, 18, 22],
  PARENT = [
    -1, 0, 0, 2, 3, 4, 5, 5, 5, 5, 2, 10, 11, 12, 2, 14, 15, 16, 1, 18, 19, 20, 1, 22, 23, 24, 1, 26, 27, 2, 2, 4, 2, 2, 2, 3, 4, 31, 31, 5,
    28, 5, 5, 5, 5,
  ],
  THIRD_NECK = { [BONE.head]: BONE.neck3 }, // where a neck of three bones hangs its head
  IDLE_FOLD = 0.6; // radians its wrist folds in such a step

/**
 * The skeleton and the state of one beast. joints: where each bone's joint is at rest; feet: where each foot meets the ground;
 * options: its kind's gaits and the habits of its legs; hung: the bones that hang from another than is usual, `{ [bone]: parent }`.
 *
 * @returns {object} The rig: `bones`, `legs` and what they keep from frame to frame.
 */
function makeRig(joints, feet, options, hung = {}) {
  const bones = joints.map(() => new THREE.Bone());
  for (let i = 0; i < bones.length; i++) {
    const parentIndex = hung[i] ?? (joints[BONE.neck3] && THIRD_NECK[i]) ?? PARENT[i];
    if (parentIndex < 0) bones[i].position.set(joints[i][0], joints[i][1], joints[i][2]);
    else {
      bones[i].position.set(
        joints[i][0] - joints[parentIndex][0],
        joints[i][1] - joints[parentIndex][1],
        joints[i][2] - joints[parentIndex][2],
      );
      bones[parentIndex].add(bones[i]);
    }
  }
  const legs = LEGS.map((legBone, k) => {
    const girdle = joints[k > 1 ? BONE.hips : BONE.chest],
      pts = [joints[legBone], joints[legBone + 1], joints[legBone + 2], joints[legBone + 3], feet[k]],
      len = [],
      rest = [];
    for (let i = 0; i < 4; i++) {
      len.push(Math.hypot(pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]));
      rest.push(slope(pts[i][1], pts[i][2], pts[i + 1][1], pts[i + 1][2]));
    }
    return {
      bone: legBone,
      hind: k > 1,
      habit: k > 1 ? options.hind : options.fore,
      px: joints[legBone][0],
      py: joints[legBone][1] - girdle[1], // the pivot from its girdle's joint
      pz: joints[legBone][2] - girdle[2],
      fx: feet[k][0], // the foot's own place under the body
      fz: feet[k][2],
      len,
      rest,
      line: slope(joints[legBone][1], joints[legBone][2], joints[legBone + 3][1], joints[legBone + 3][2]), // the whole leg's slope at rest
      air: 0, // 1 while the foot is being carried
      slow: 1, // how much longer than another its step takes,
      tall: 1, // how much higher it goes
      fold: IDLE_FOLD, // and how far its wrist folds in it, radians
      s: 0, // how far through its step,
      up: 0, // and how high in it, 1 at the top
      now: [0, 0, 0, 0], // the slopes of its bones as they were last posed
      gives: 0, // how far its shoulder has come down for it
      gx: 0, // where it is to land, in the world
      gz: 0,
      wx: 0, // where it is planted, or was lifted from, in the world
      wz: 0,
      x: feet[k][0], // where it is now, in the body's frame
      y: 0,
      z: feet[k][2],
      high: null, // the height of the ground under it, in the world,
      floor: 0, // and against its body's place
      stance: 0.5, // how far through its time on the ground
      heel: 0, // how far its heel is up, 0 to 1,
      left: 0, // and was when it left the ground
      flick: 0, // how far the foot is flung back in its step, a little before the joints over it are folded,
      toe: 0, // and how far its toe is up as it comes down on its heel
      load: 0, // how much weight it bears, 0 to 1
    };
  });
  return {
    bones,
    legs,
    o: options,
    joints,
    leg: joints[LEGS[2]][1], // the hip's height: the length everything is measured against
    span: joints[LEGS[0]][2] - joints[LEGS[2]][2], // from hip to shoulder
    ph: options.phase ?? Math.random(),
    beat: 0, // the quarter of the stride its hooves last struck in
    v: 0,
    u: 0, // its speed against its leg's length
    px: null,
    pz: 0,
    pyaw: null,
    yawRate: 0,
    bank: 0,
    wait: 0,
    ground: [0, 0], // the height of the ground under the fore and hind girdles
    pitch: 0,
    y: 0,
    aside: 0, // how far the trunk is to the side, over the feet that bear it
    trunk: createTrunk(),
    moving: false,
    stopped: 0, // seconds its body has not gone on,
    stood: 0, // and since it came to a stand
    gait: createGaitState(options.gaits),
    stride: 0, // how far one stride carries it at its pace, before its own size
  };
}

/**
 * Puts a rig's skeleton under a skinned mesh: its root bone made a child of the mesh, the bones' matrices brought up to date, and
 * the mesh bound to them as they stand (the rest pose, for a rig just made).
 * @param {THREE.SkinnedMesh} mesh The beast's skin.
 * @param {{ bones: THREE.Bone[] }} rig A rig from `makeRig`.
 * @param {THREE.SkinnedMesh[]} [others=[]] Lighter skins of the same beast, beside `mesh` in its group, bound to the same bones.
 * @returns {THREE.Skeleton} The skeleton, its bones placed relative to `mesh` (`skinAboutMesh`).
 */
function bindRig(mesh, rig, others = []) {
  mesh.add(rig.bones[0]);
  rig.bones[0].updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(rig.bones);
  mesh.bind(skeleton);
  for (const other of others) other.bind(skeleton, mesh.bindMatrix);
  return skinAboutMesh(skeleton, mesh, others); // exact far from the origin (motion/bodies/skin-about-mesh.js)
}

// Keyed by bone identity rather than bone.userData: Object3D.clone() deep-copies userData,
// so storing a bone's rest position on userData would carry one bone's rest onto any clone.
const boneRestPositions = new WeakMap();

/**
 * Records a bone's current local position as its rest position if not already stored, and returns it.
 * @param {THREE.Bone} bone The bone whose rest position is remembered.
 * @returns {THREE.Vector3} The remembered rest position.
 */
function rememberBoneRest(bone) {
  let rest = boneRestPositions.get(bone);
  if (!rest) {
    rest = bone.position.clone();
    boneRestPositions.set(bone, rest);
  }
  return rest;
}

/**
 * Restores a bone's local position to its remembered rest position, if one has been recorded.
 * @param {THREE.Bone} bone The bone to restore.
 * @returns {boolean} True when a remembered rest position existed and was restored.
 */
function restoreBoneRest(bone) {
  const rest = boneRestPositions.get(bone);
  if (!rest) return false;
  bone.position.copy(rest);
  return true;
}

export { BONE, IDLE_FOLD, LEGS, MANE_BONES, QUADRUPED_BONES, bindRig, makeRig, rememberBoneRest, restoreBoneRest };
