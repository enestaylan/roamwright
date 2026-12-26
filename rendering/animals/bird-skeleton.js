/**
 * The bones of a bird as one array of matrices, and the mesh they move.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { BIRD_BONES } from '../../geometry/animals/bird-frame.js';

/**
 * A bird's bones for a skinned mesh, written whole by `poseBird` (motion/animals/bird-pose.js) in place of a tree of Three.js bones: its feathers alone are some thirty bones, which need
 * no objects of their own.
 */
export class BirdSkeleton extends THREE.Skeleton {
  constructor() {
    super(Array.from({ length: BIRD_BONES }, () => new THREE.Bone()));
    this.computeBoneTexture();
  }
  /**
   * The matrices to write, for `poseBird`; call `sent` when they are.
   *
   * @returns {Float32Array} Sixteen numbers a bone.
   */
  get matrices() {
    return this.boneMatrices;
  }
  /**
   * Marks the bones as changed, so that the next draw sends them to the graphics card. Call it once after writing {@link
   * BirdSkeleton.matrices}.
   */
  sent() {
    this.boneTexture.needsUpdate = true;
  }
  // what the renderer calls each frame: the matrices are written already
  update() {}
}

/**
 * A skinned mesh of a bird's body (`geometry/animals/bird-body.js`, as a geometry) on its bones.
 *
 * @param {THREE.BufferGeometry} geometry The body.
 * @param {THREE.Material} material What it is drawn with.
 * @param {BirdSkeleton} skeleton Its bones; one skeleton can move its near and its far mesh.
 * @returns {THREE.SkinnedMesh}
 */
export function birdMesh(geometry, material, skeleton) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bindMode = THREE.DetachedBindMode; // the matrices are the bird's own, whoever carries it
  mesh.bind(skeleton, new THREE.Matrix4());
  return mesh;
}
