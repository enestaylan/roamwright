/**
 * A skinned mesh fixed where its bones now leave it, as plain geometry: a creature's stance and the moments of its walk baked once, so
 * a host of hundreds can be drawn as instances of a few frames with no bones to move. Works for any skinned mesh, whatever made its
 * skeleton (a jointed creature, an assembled figure).
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'wolf' }, material);
 * const statue = posedSkinGeometry(dog.hi);
 * ```
 *
 * @level part
 * @need a figure on bones frozen in its pose as plain geometry
 * @module
 */

import * as THREE from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';

const _blend = new THREE.Matrix4(),
  _skin = new THREE.Matrix4(),
  _bone = new THREE.Matrix4(),
  _normalMatrix = new THREE.Matrix3(),
  _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  SKINNING = new Set(['skinIndex', 'skinWeight']),
  POINTS = 2048; // posed in one step: about a millisecond's work

/**
 * The geometry of a skinned mesh in its present pose: each vertex moved by its bones' blended matrices, in the mesh's own
 * space (as the mesh draws it), its normal turned with it. The bones' world matrices are read as they stand, so set the pose
 * and call `updateMatrixWorld(true)` on the figure's root first. Its new arrays are released once uploaded. The skin's other attributes (colour, tags, uvs) and its index
 * are the same objects as the mesh's, so many poses of one skin share them on the GPU; only position and normal are new.
 * A hide (`aHide`) also keeps where each point was built, as `aBuilt`: its scales are laid out there, and stay with the skin
 * from one moment to the next when it is drawn in a `POSED_HIDE` (rendering/materials/creature-hide.js).
 * @param {THREE.SkinnedMesh} mesh - The skinned mesh, bound (`mesh.bind`) to its skeleton.
 * @returns {THREE.BufferGeometry} Plain geometry of position, normal and the mesh's other attributes, without skin weights.
 */
export const posedSkinGeometry = mesh => atOnce(posedSkinWork(mesh));

/**
 * The same as work in steps (runtime/frames/in-steps.js), one for each two thousand points: a moment of a dense skin, posed in one go while the page
 * draws, would hold a frame. The pose is the one at its first step, whatever is done with the bones between two of them.
 * @param {THREE.SkinnedMesh} mesh - As `posedSkinGeometry` takes it.
 * @returns {Generator<void, THREE.BufferGeometry>}
 */
export function* posedSkinWork(mesh) {
  const source = mesh.geometry,
    position = source.attributes.position,
    normal = source.attributes.normal,
    skinIndex = source.attributes.skinIndex,
    skinWeight = source.attributes.skinWeight,
    count = position.count,
    positions = new Float32Array(count * 3),
    normals = normal ? new Float32Array(count * 3) : null;
  mesh.skeleton.update();
  const boneMatrices = mesh.skeleton.boneMatrices.slice();
  for (let i = 0; i < count; i++) {
    if (i && i % POINTS === 0) yield;
    const blend = _blend.elements;
    blend.fill(0);
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k);
      if (weight === 0) continue;
      const offset = skinIndex.getComponent(i, k) * 16;
      for (let e = 0; e < 16; e++) blend[e] += weight * boneMatrices[offset + e];
    }
    // the same order as three's skinning shader: out of bind space, through the bones, back into the mesh's space
    _skin.multiplyMatrices(mesh.bindMatrixInverse, _bone.multiplyMatrices(_blend, mesh.bindMatrix));
    _p.fromBufferAttribute(position, i)
      .applyMatrix4(_skin)
      .toArray(positions, i * 3);
    if (normals) {
      _normalMatrix.setFromMatrix4(_skin);
      _n.fromBufferAttribute(normal, i)
        .applyMatrix3(_normalMatrix)
        .normalize()
        .toArray(normals, i * 3);
    }
  }
  const posed = new THREE.BufferGeometry();
  // its own arrays leave the CPU once they are on the GPU; the bounding sphere is worked out first, while they are here
  posed.setAttribute('position', new THREE.BufferAttribute(positions, 3).onUpload(releaseArray));
  if (normals) posed.setAttribute('normal', new THREE.BufferAttribute(normals, 3).onUpload(releaseArray));
  for (const name in source.attributes)
    if (name !== 'position' && name !== 'normal' && !SKINNING.has(name)) posed.setAttribute(name, source.attributes[name]);
  if (source.attributes.aHide) posed.setAttribute('aBuilt', position);
  if (source.index) posed.setIndex(source.index);
  posed.computeBoundingSphere();
  return posed;
}

/**
 * A skinned creature's stance and the moments of one stride, baked as plain geometries (`posedSkinGeometry`) for
 * `createFrameBeasts`. `pose(phase, moving)` sets the creature's bones: `moving` false for the stance, true for the walk at
 * `phase` (0 to 1 round one full stride). The figure's root is updated after each pose. `breathe` is awaited after each bake and,
 * in a dense skin, within each (`posedSkinWork`), so that a set can be raised while the page draws: give it a breather that lets a frame go only
 * when it is due (`createBreather`, runtime/loading/lazy-sets.js).
 * @param {object} options
 * @param {THREE.SkinnedMesh} options.mesh - The skin to bake (a far or remote skin, bound to the figure's bones).
 * @param {THREE.Object3D} options.root - The figure's root, updated before each bake.
 * @param {(phase: number, moving: boolean) => void} options.pose - Sets the bones for a moment of the stride, or the stance.
 * @param {number} [options.moments=8] - Moments baked round one stride.
 * @param {() => Promise<void>} [options.breathe] - Gives a frame back between two steps.
 * @returns {Promise<{ stand: THREE.BufferGeometry, walk: THREE.BufferGeometry[] }>}
 */
export async function bakeStrideFrames({ mesh, root, pose, moments = 8, breathe = async () => {} }) {
  const bake = (phase, moving) => {
    pose(phase, moving);
    root.updateMatrixWorld(true);
    return inBreaths(posedSkinWork(mesh), breathe);
  };
  const stand = await bake(0, false),
    walk = [];
  await breathe();
  for (let k = 0; k < moments; k++) {
    walk.push(await bake(k / moments, true));
    await breathe();
  }
  return { stand, walk };
}
