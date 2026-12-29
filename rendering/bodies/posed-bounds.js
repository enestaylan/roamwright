/**
 * A skinned mesh's bounds fitted to its pose, once a frame The frustum test of a skinned mesh reads its bounding sphere. Three.js
 * either works one out from every skinned vertex (far too slow to do each frame) or keeps whatever sphere it is given, which must then
 * hold the body in any pose: a figure's reaches 2.4 m round its middle, so a camera a step from a crowd draws every body beside and
 * behind it. Here each bone's reach (how far from it the vertices it moves lie, as bound) is measured once; each frame the sphere is
 * fitted round every bone where it stands now, padded by its reach. A skinned vertex is a weighted mean of where its bones would put
 * it, and each of those lies within its bone's reach of the bone, so the sphere holds every vertex of the pose.
 *
 * ```js
 * fitPosedBounds(actor.hi); // each frame, after its pose
 * ```
 *
 * @level part
 * @need a figure that does not vanish at the picture's edge as it stretches out
 * @module
 */

import * as THREE from 'three';
import { bindOf, unbindOf } from '../../motion/bodies/skin-about-mesh.js';

/** Metres, in the mesh's own measure, added round the fitted bounds for what a material moves in its vertex shader (cloth in the wind, a breath). */
export const POSED_BOUNDS_MARGIN = 0.12;

const _toMesh = new THREE.Matrix4(),
  _bone = new THREE.Vector3(),
  _vertex = new THREE.Vector3(),
  reaches = new WeakMap(), // mesh -> { geometry, reach }: each bone's reach for the geometry the mesh had when it was measured
  NONE = null;
let placed = new Float64Array(0); // each bone's place and padded reach, the fit's scratch (grown, never shrunk)

/**
 * Each bone's reach: the furthest any vertex it weighs on lies from it in the bind pose, in the bone's own measure (so a bone
 * scaled in a pose scales its reach), or 0 for a bone that moves no vertex.
 * @param {THREE.BufferGeometry} geometry - With `position`, `skinIndex` and `skinWeight` still on the CPU.
 * @param {THREE.Skeleton} skeleton - Its bones' inverses as bound.
 * @param {THREE.Matrix4} bind - The bind the vertices are taken through first (`bindOf`).
 * @returns {Float32Array | null} One reach to a bone; null when the geometry's arrays are gone or it is not skinned.
 */
export function measureBoneReach(geometry, skeleton, bind) {
  const position = geometry.attributes.position?.array,
    joints = geometry.attributes.skinIndex,
    weights = geometry.attributes.skinWeight;
  if (!position || !joints?.array || !weights?.array) return NONE;
  const count = skeleton.bones.length,
    reach = new Float32Array(count),
    toBone = [];
  for (let i = 0; i < count; i++) toBone.push(new THREE.Matrix4().multiplyMatrices(skeleton.boneInverses[i], bind));
  for (let v = 0, n = geometry.attributes.position.count; v < n; v++)
    for (let k = 0; k < 4; k++) {
      if (!(weights.getComponent(v, k) > 0)) continue;
      const bone = joints.getComponent(v, k);
      if (bone >= count) continue;
      const far = _vertex
        .fromArray(position, v * 3)
        .applyMatrix4(toBone[bone])
        .length();
      if (far > reach[bone]) reach[bone] = far;
    }
  return reach;
}

/**
 * Fits `mesh.boundingSphere` round the pose its skeleton stands in, after each of its world-matrix walks (once a frame where
 * the world's matrices are walked once a frame), while the mesh is shown. Until its geometry can be measured (no skin, its
 * arrays gone), the sphere is `fallback`. Call it once, after the mesh is bound (and after `skinAboutMesh`, if that is used).
 * @param {THREE.SkinnedMesh} mesh
 * @param {object} [options]
 * @param {THREE.Sphere} [options.fallback] - The bounds while the geometry cannot be measured: any pose's (the sphere is copied).
 * @param {number} [options.margin=POSED_BOUNDS_MARGIN] - Metres added round the fitted bounds, in the mesh's own measure.
 * @returns {THREE.SkinnedMesh} The same mesh.
 */
export function fitPosedBounds(mesh, { fallback = mesh.boundingSphere, margin = POSED_BOUNDS_MARGIN } = {}) {
  const any = fallback ? fallback.clone() : null,
    walk = mesh.updateMatrixWorld;
  mesh.boundingSphere = any ? any.clone() : new THREE.Sphere();
  mesh.updateMatrixWorld = function updateAndFit(force) {
    walk.call(this, force);
    if (this.visible) fitPose(this, any, margin);
  };
  return mesh;
}

// The sphere round every bone where it stands, padded by its reach, in the mesh's own space: centred on the box round those
// padded bones, and as wide as the furthest of them reaches from that centre (tighter than the sphere round the box, which a
// long spear in one hand would make half as large again).
function fitPose(mesh, any, margin) {
  let own = reaches.get(mesh);
  if (!own || own.geometry !== mesh.geometry) {
    own = { geometry: mesh.geometry, reach: measureBoneReach(mesh.geometry, mesh.skeleton, bindOf(mesh)) };
    reaches.set(mesh, own);
  }
  const reach = own.reach,
    sphere = mesh.boundingSphere;
  if (!reach) {
    if (any) sphere.copy(any);
    return;
  }
  const toMesh = unbindOf(mesh, _toMesh),
    meshScale = toMesh.getMaxScaleOnAxis(),
    bones = mesh.skeleton.bones;
  if (placed.length < bones.length * 4) placed = new Float64Array(bones.length * 4);
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity,
    count = 0;
  for (let i = 0; i < bones.length; i++) {
    if (reach[i] === 0 || !bones[i]) continue;
    const world = bones[i].matrixWorld,
      radius = reach[i] * world.getMaxScaleOnAxis() * meshScale;
    _bone.setFromMatrixPosition(world).applyMatrix4(toMesh);
    placed[count * 4] = _bone.x;
    placed[count * 4 + 1] = _bone.y;
    placed[count * 4 + 2] = _bone.z;
    placed[count * 4 + 3] = radius;
    count++;
    if (_bone.x - radius < x0) x0 = _bone.x - radius;
    if (_bone.y - radius < y0) y0 = _bone.y - radius;
    if (_bone.z - radius < z0) z0 = _bone.z - radius;
    if (_bone.x + radius > x1) x1 = _bone.x + radius;
    if (_bone.y + radius > y1) y1 = _bone.y + radius;
    if (_bone.z + radius > z1) z1 = _bone.z + radius;
  }
  if (count === 0) {
    if (any) sphere.copy(any);
    return;
  }
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    cz = (z0 + z1) / 2;
  let radius = 0;
  for (let k = 0; k < count; k++) {
    const far = Math.hypot(placed[k * 4] - cx, placed[k * 4 + 1] - cy, placed[k * 4 + 2] - cz) + placed[k * 4 + 3];
    if (far > radius) radius = far;
  }
  sphere.center.set(cx, cy, cz);
  sphere.radius = radius + margin;
}
