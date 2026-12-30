/**
 * Read a skeletal pose on the CPU for static meshes and baked animation.
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
 * let top = 0; // how high it reaches as it is posed now
 * visitSkinnedVertices(dog.hi, dog.hi.geometry, (i, x, y) => (top = Math.max(top, y)));
 * ```
 *
 * @level matter
 * @need the points of a posed body: to freeze it, to measure it, to hang something on it
 * @module
 */
import { Matrix4 } from 'three';
import { numbersOf } from '../../geometry/meshes/dropped-arrays.js';
import { bindOf, unbindOf } from './skin-about-mesh.js';

const boneTransform = new Matrix4();
const outputTransform = new Matrix4();
const unbind = new Matrix4();
let boneRows = new Float64Array(0);

function weightScale(attribute) {
  if (!attribute.normalized) return 1;
  if (attribute.array instanceof Uint8Array || attribute.array instanceof Uint8ClampedArray) return 1 / 255;
  if (attribute.array instanceof Uint16Array) return 1 / 65535;
  if (attribute.array instanceof Uint32Array) return 1 / 4294967295;
  return 1;
}

/**
 * Visits each vertex of a posed mesh in mesh-local space, optionally transformed by an affine placement.
 * Bone matrices are combined once per cast. Normals follow the same weighted linear transform as the
 * skin and are normalized after placement. Attributes must be non-interleaved.
 *
 * @param {THREE.SkinnedMesh} mesh The mesh whose bone pose is current.
 * @param {THREE.BufferGeometry} geometry Skin with positions, normals and four bone influences per vertex.
 * @param {(vertex: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) => void} visit
 * @param {THREE.Matrix4 | null} [placement] Optional rigid placement after skinning.
 */
export function visitSkinnedVertices(mesh, geometry, visit, placement = null) {
  mesh.geometry = geometry;
  mesh.updateMatrixWorld(true);
  const { bones, boneInverses } = mesh.skeleton;
  const { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const positions = numbersOf(position);
  const normals = numbersOf(normal);
  const joints = numbersOf(skinIndex);
  const weights = numbersOf(skinWeight);
  const unit = weightScale(skinWeight);
  if (boneRows.length < bones.length * 12) boneRows = new Float64Array(bones.length * 12);
  const bind = bindOf(mesh); // as the mesh was bound (motion/bodies/skin-about-mesh.js keeps a far-skinned mesh's at identity)
  for (let bone = 0; bone < bones.length; bone++) {
    const matrix = boneTransform.multiplyMatrices(bones[bone].matrixWorld, boneInverses[bone]).multiply(bind).elements;
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) boneRows[bone * 12 + row * 4 + column] = matrix[column * 4 + row];
    }
  }
  unbindOf(mesh, unbind);
  const transform = placement ? outputTransform.multiplyMatrices(placement, unbind) : unbind;
  const placed = transform.elements;
  for (let i = 0; i < position.count; i++) {
    const positionAt = i * position.itemSize;
    const n = i * normal.itemSize;
    const px = positions[positionAt],
      py = positions[positionAt + 1],
      pz = positions[positionAt + 2];
    const nx = normals[n],
      ny = normals[n + 1],
      nz = normals[n + 2]; // Normalization below also removes the storage scale.
    let x = 0,
      y = 0,
      z = 0,
      total = 0;
    let dx = 0,
      dy = 0,
      dz = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const weight = weights[j] * unit;
      if (weight === 0) continue;
      const row = joints[j] * 12;
      x += weight * (boneRows[row] * px + boneRows[row + 1] * py + boneRows[row + 2] * pz + boneRows[row + 3]);
      y += weight * (boneRows[row + 4] * px + boneRows[row + 5] * py + boneRows[row + 6] * pz + boneRows[row + 7]);
      z += weight * (boneRows[row + 8] * px + boneRows[row + 9] * py + boneRows[row + 10] * pz + boneRows[row + 11]);
      total += weight;
      dx += weight * (boneRows[row] * nx + boneRows[row + 1] * ny + boneRows[row + 2] * nz);
      dy += weight * (boneRows[row + 4] * nx + boneRows[row + 5] * ny + boneRows[row + 6] * nz);
      dz += weight * (boneRows[row + 8] * nx + boneRows[row + 9] * ny + boneRows[row + 10] * nz);
    }
    const wx = placed[0] * dx + placed[4] * dy + placed[8] * dz;
    const wy = placed[1] * dx + placed[5] * dy + placed[9] * dz;
    const wz = placed[2] * dx + placed[6] * dy + placed[10] * dz;
    const length = Math.hypot(wx, wy, wz) || 1;
    visit(
      i,
      placed[0] * x + placed[4] * y + placed[8] * z + placed[12] * total,
      placed[1] * x + placed[5] * y + placed[9] * z + placed[13] * total,
      placed[2] * x + placed[6] * y + placed[10] * z + placed[14] * total,
      wx / length,
      wy / length,
      wz / length,
    );
  }
}
