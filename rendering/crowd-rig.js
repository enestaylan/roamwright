/**
 * Crowd figure GPU geometry and lightweight 17-bone Euler skeleton rig for instanced crowd
 * pose-texture skinning.
 * @module
 */

import * as THREE from 'three';
import { ARM_L, ARM_R, CHEST, CLOAK, HEAD, ROOT, SHANK } from '../motion/figure-bones.js';
import { CROWD_BONES, CROWD_CHEST, CROWD_DYE, CROWD_PANTS, crowdArrays } from '../geometry/crowd-weld.js';

/** Number of per-instance tint slots appended after the bone rows in the pose texture (tunic, skin, hair). */
export const CROWD_TINTS = 3;

/** Width of the crowd pose texture in RGBA float texels (3 texels per bone + 3 tint texels). */
export const CROWD_POSE_WIDTH = CROWD_BONES * 3 + CROWD_TINTS;

/** Number of sampled frames per baked faraway gait clip. */
export const CROWD_FAR_FRAMES = 40;

/** Ground speeds (m/s) baked into the distant/remote gait clips (idle, stroll, walk, brisk walk, run). */
export const CROWD_FAR_SPEEDS = [0, 0.75, 1.25, 1.85, 2.8];

/** Clip index immediately following the gait clips, holding still poses in `CROWD_FAR_STILLS` order. */
export const CROWD_FAR_SIT = CROWD_FAR_SPEEDS.length;

/** Still focuses packed into the final baked faraway clip. */
export const CROWD_FAR_STILLS = ['sit', 'kneel', 'ground', 'ride'];

/** Frames allotted to each still focus in the final baked faraway clip. */
export const CROWD_FAR_STILL = Math.floor(CROWD_FAR_FRAMES / CROWD_FAR_STILLS.length);

export { CROWD_BONES, CROWD_CHEST, CROWD_DYE, CROWD_PANTS };

/**
 * Borrows the welded typed arrays from `crowdArrays` into a `THREE.BufferGeometry` ready for instanced crowd skinning.
 *
 * @param {ReturnType<typeof crowdArrays>} arrays Welded crowd arrays.
 * @returns {THREE.BufferGeometry}
 */
export function crowdGeometry(arrays) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3, true));
  geo.setAttribute('aPalette', new THREE.BufferAttribute(arrays.aPalette, 1));
  geo.setAttribute('aTag', new THREE.BufferAttribute(arrays.aTag, 1));
  geo.setAttribute('aJoints', new THREE.BufferAttribute(arrays.aJoints, 2));
  geo.setAttribute('aWeight', new THREE.BufferAttribute(arrays.aWeight, 1, true));
  geo.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  return geo;
}

/**
 * Extracts raw attribute arrays from a `BufferGeometry` in the shape expected by `crowdArrays`.
 *
 * @param {THREE.BufferGeometry|null} g Geometry to inspect.
 * @returns {object|null}
 */
export function arraysOf(g) {
  return (
    g && {
      position: g.attributes.position.array,
      normal: g.attributes.normal.array,
      color: g.attributes.color.array,
      aTag: g.attributes.aTag?.array,
      skinIndex: g.attributes.skinIndex.array,
      skinWeight: g.attributes.skinWeight.array,
      index: g.index?.array,
    }
  );
}

/**
 * Welds a built figure geometry and optional accessory geometry into one crowd-skinned `BufferGeometry`.
 *
 * @param {THREE.BufferGeometry} g Base figure geometry.
 * @param {THREE.BufferGeometry|null} [extras=null] Optional accessory geometry.
 * @returns {THREE.BufferGeometry}
 */
export function crowdFigure(g, extras = null) {
  return crowdGeometry(crowdArrays(arraysOf(g), arraysOf(extras)));
}

/**
 * Extracts the 17-bone crowd rig from an assembled figure skeleton, reparenting upper-body bones
 * onto `CROWD_CHEST` and weapon bones onto the shins as ankles, and detaching plain XYZ Euler rotations
 * so crowd posing can evaluate forward kinematics without Three.js quaternion churn.
 *
 * @param {{ hi: { skeleton: THREE.Skeleton } }} figure Assembled figure with a `hi.skeleton`.
 * @returns {{
 *   bones: THREE.Bone[],
 *   boneInverses: THREE.Matrix4[],
 *   parentOf: number[],
 *   order: number[],
 *   base: THREE.Matrix4,
 * }}
 */
export function crowdRig(figure) {
  const s = figure.hi.skeleton,
    b = s.bones;
  // The crowd's chest stands where the named rig's does, and carries the head, arms, and cloak.
  const chest = b[CROWD_CHEST];
  chest.position.copy(b[CHEST].position);
  b[ROOT].add(chest);
  for (const hung of [HEAD, ARM_L, ARM_R, CLOAK]) chest.add(b[hung]);
  // Weapon slots 15 and 16 are repurposed as the left and right ankles for crowd figures.
  b[7].add(b[15]);
  b[9].add(b[16]);
  b[15].position.set(0, -SHANK, 0);
  b[16].position.set(0, -SHANK, 0);
  b[11].rotation.x = 0;
  b[0].updateMatrixWorld(true);
  s.calculateInverses();
  const bones = b.slice(0, CROWD_BONES),
    parentOf = bones.map(bone => bones.indexOf(bone.parent)),
    order = [ROOT, CROWD_CHEST];
  for (let i = 1; i < CROWD_BONES; i++) if (i !== CROWD_CHEST) order.push(i);
  if (order.some((i, n) => (n ? !order.slice(0, n).includes(parentOf[i]) : parentOf[i] !== -1)))
    throw new Error('crowdRig: a crowd bone hangs from one outside the seventeen, or from one walked after it');
  for (const bone of bones) {
    if (bone.rotation.order !== 'XYZ') throw new Error('crowdRig: the walk reads angles in XYZ order');
    Object.defineProperty(bone, 'rotation', { value: bone.rotation.clone(), configurable: true, enumerable: true });
  }
  return {
    bones,
    boneInverses: s.boneInverses.slice(0, CROWD_BONES),
    parentOf,
    order,
    base: (b[0].parent?.matrixWorld ?? new THREE.Matrix4()).clone(),
  };
}
