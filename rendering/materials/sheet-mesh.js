/**
 * A thin sheet whose corners a worker has worked out (a stretched roof, a hung cloth, a net of glass, the pierced shell of a chair) as three.js takes it.
 * It lets go of its numbers once the card has them.
 *
 * ```js
 * import * as THREE from 'three';
 * import { sheetMesh } from 'roamwright/rendering/materials/sheet-mesh.js';
 *
 * const corners = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), uv: new Float32Array([0, 0, 1, 0, 0, 1]) };
 * const sheet = sheetMesh(corners, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
 * ```
 *
 * @level matter
 * @need a sheet of cloth, net or pierced metal whose corners came from a worker, as a mesh
 * @module
 */
import { BufferAttribute, Mesh } from 'three';
import { geometryOf, releaseArray } from '../../geometry/meshes/geometry-view.js';

/**
 * @param {{ position: Float32Array, normal?: Float32Array, uv?: Float32Array, index?: Uint16Array | Uint32Array }} corners With whatever else `geometryOf` knows, as `color`
 *   and `aTag`. Without `normal` they are worked out: smooth where corners are shared.
 * @returns {import('three').BufferGeometry}
 */
export function sheetGeometry(corners) {
  const geometry = geometryOf(corners);
  if (corners.uv) geometry.setAttribute('uv', new BufferAttribute(corners.uv, 2).onUpload(releaseArray));
  if (!corners.normal) {
    geometry.computeVertexNormals();
    geometry.attributes.normal.onUpload(releaseArray);
  }
  return geometry;
}

/**
 * @param {Parameters<typeof sheetGeometry>[0]} corners
 * @param {import('three').Material} material
 * @param {object} [o]
 * @param {boolean} [o.shadows=true] Whether it throws a shadow and takes one: not for glass.
 * @returns {import('three').Mesh}
 */
export function sheetMesh(corners, material, { shadows = true } = {}) {
  const mesh = new Mesh(sheetGeometry(corners), material);
  mesh.castShadow = mesh.receiveShadow = shadows;
  return mesh;
}
