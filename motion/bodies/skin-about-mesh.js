/**
 * Skinning that stays exact far from the world's origin. Three.js hands the GPU each bone's matrix in world space and takes the mesh's
 * place back out in the shader, so a skinned body's vertices pass through world coordinates in 32-bit floats: some kilometres out (a
 * room, a vision or a land laid well apart from the others) they snap to steps of millimetres, and a face whose brows, lids, lips and
 * hair lie a few millimetres over the skin trembles and tears as the body breathes and turns. Here each bone's matrix is taken
 * relative to the mesh in JavaScript's doubles instead, and the bind matrices are left at identity, so the shader only ever sees the
 * body's own metres; the mesh's place joins in the model-view matrix, which Three.js forms in doubles on the CPU. What is drawn is the
 * same; only the rounding goes.
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
 * skinAboutMesh(dog.hi.skeleton, dog.hi);
 * ```
 *
 * @level matter
 * @need people far from the middle of a great world who do not tremble
 * @module
 */

import * as THREE from 'three';

const _toMesh = new THREE.Matrix4(),
  _offset = new THREE.Matrix4(),
  IDENTITY = new THREE.Matrix4(),
  boneTransformOf = THREE.SkinnedMesh.prototype.applyBoneTransform,
  aboutMesh = new WeakMap(); // each mesh this has turned: its bind, and how to take world space to its own

/**
 * The bind a skinned mesh's vertices are taken through before their bones move them, as Three.js's skinning reads it: its
 * own bind matrix, or for a mesh `skinAboutMesh` has turned, the bind it had. A CPU skinning (a baked pose, a cast) reads
 * this and `unbindOf` rather than the mesh's bind matrices, which such a mesh keeps at identity for the shader.
 *
 * @param {THREE.SkinnedMesh} mesh
 * @returns {THREE.Matrix4}
 */
export function bindOf(mesh) {
  return aboutMesh.get(mesh)?.bind ?? mesh.bindMatrix;
}

/**
 * Write into `out` the matrix that takes a skinned vertex from world space (bones' world matrices) into `mesh`'s own space.
 *
 * @param {THREE.SkinnedMesh} mesh
 * @param {THREE.Matrix4} out
 * @returns {THREE.Matrix4} `out`.
 */
export function unbindOf(mesh, out) {
  const about = aboutMesh.get(mesh);
  return about ? about.toMesh(out) : out.copy(mesh.bindMatrixInverse);
}

/**
 * Make `skeleton` place its bones relative to `mesh`, for `mesh` and any other meshes skinned on it that stand where `mesh`
 * stands (a near and a far body side by side in one group). Call it once, after the meshes are bound: it turns each of
 * them to Three.js's detached bind mode with identity bind matrices, and folds their bind matrix (the same for all of them)
 * into the bone matrices the skeleton writes each frame. The bones' world matrices are read as Three.js reads them, so a
 * skeleton is updated wherever the renderer updates it; the result is the same transform as Three.js's own, in mesh space,
 * and so is each mesh's `applyBoneTransform` (raycasts and bounds).
 *
 * @param {THREE.Skeleton} skeleton The skeleton the meshes are bound to.
 * @param {THREE.SkinnedMesh} mesh The mesh whose space the bone matrices are given in.
 * @param {THREE.SkinnedMesh[]} [others=[]] Further meshes bound to `skeleton` with `mesh`'s bind matrix, at `mesh`'s place.
 * @returns {THREE.Skeleton} The same skeleton.
 */
export function skinAboutMesh(skeleton, mesh, others = []) {
  const bind = mesh.bindMatrix.clone(), // the bind as Three.js would apply it, folded into each bone's matrix
    attached = mesh.bindMode === THREE.AttachedBindMode,
    unbind = attached ? null : bind.clone().invert(), // a detached mesh took its bind back out with its own inverse
    // world to the mesh's own space: for an attached mesh where it stands now, for a detached one its bind's inverse
    toMesh = out => (attached ? out.copy(mesh.matrixWorld).invert() : out.copy(unbind));
  for (const skinned of [mesh, ...others]) {
    aboutMesh.set(skinned, { bind, toMesh });
    skinned.bindMode = THREE.DetachedBindMode;
    skinned.bindMatrix.copy(IDENTITY);
    skinned.bindMatrixInverse.copy(IDENTITY);
    // Set a padded bind-pose bounding sphere if none was supplied, so Three.js frustum culling never runs
    // per-vertex CPU SkinnedMesh.computeBoundingSphere() on the first rendered frame.
    if (!skinned.boundingSphere && skinned.geometry?.attributes?.position) {
      if (!skinned.geometry.boundingSphere) skinned.geometry.computeBoundingSphere();
      if (skinned.geometry.boundingSphere) {
        const sphere = skinned.geometry.boundingSphere.clone();
        sphere.radius = sphere.radius * 1.35 + 0.6;
        skinned.boundingSphere = sphere;
      }
    }
    skinned.applyBoneTransform = function applyBoneTransformAboutMesh(index, target) {
      boneTransformOf.call(this, index, target.applyMatrix4(bind));
      return target.applyMatrix4(toMesh(_toMesh));
    };
  }
  skeleton.update = function updateAboutMesh() {
    const { bones, boneInverses, boneMatrices, boneTexture } = this;
    toMesh(_toMesh);
    for (let i = 0, n = bones.length; i < n; i++) {
      _offset.multiplyMatrices(bones[i] ? bones[i].matrixWorld : IDENTITY, boneInverses[i]);
      _offset.premultiply(_toMesh).multiply(bind);
      _offset.toArray(boneMatrices, i * 16);
    }
    if (boneTexture !== null) boneTexture.needsUpdate = true;
  };
  return skeleton;
}
