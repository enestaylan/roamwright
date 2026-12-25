/**
 * Stands the copies of an instanced thing where a list says, once and for all: the towers of a far city, posts, graves. For copies that come and go
 * as somebody walks there are the instance windows and the towns' cells.
 *
 * ```js
 * import { InstancedMesh, MeshStandardMaterial } from 'three';
 * import { createUnitShapes } from 'roamwright';
 * import { griddedPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 * import { standCopies } from 'roamwright/rendering/batches/stand-copies.js';
 *
 * const places = griddedPlaces({ columns: 6, rows: 4, apart: [12, 12] }).map(({ x, z, turn, share }) => ({ x, z, turn, size: [1, 1 + share, 1] }));
 * const posts = new InstancedMesh(createUnitShapes().box, new MeshStandardMaterial(), places.length);
 * standCopies([posts], places, { opacity: 0.5 });
 * ```
 *
 * @level part
 * @need the same thing standing in many places at one draw, solid or half seen through the air
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);

/**
 * Stands them.
 *
 * @param {import('three').InstancedMesh[]} meshes The meshes of one thing, each with room for all of them (a house kit's `kitInstanced`).
 * @param {{ x?: number, y?: number, z?: number, turn?: number, size?: number | number[] }[]} places Metres, radians about the upright, and how
 *   large it is there, times: one number, or three.
 * @param {object} [options]
 * @param {number} [options.opacity=1] Under 1 they are seen through, each by a material of its own, and cast no shadow.
 * @returns {import('three').InstancedMesh[]} The same meshes, shown, with their bounds worked out.
 */
export function standCopies(meshes, places, { opacity = 1 } = {}) {
  const at = new Matrix4(),
    middle = new Vector3(),
    turned = new Quaternion(),
    large = new Vector3();
  for (const mesh of meshes) {
    if (places.length > mesh.instanceMatrix.count)
      throw new Error(`There is room for ${mesh.instanceMatrix.count} copies, not for ${places.length}`);
    places.forEach(({ x = 0, y = 0, z = 0, turn = 0, size = 1 }, i) => {
      if (Array.isArray(size)) large.fromArray(size);
      else large.setScalar(size);
      mesh.setMatrixAt(i, at.compose(middle.set(x, y, z), turned.setFromAxisAngle(UP, turn), large));
    });
    mesh.count = places.length;
    mesh.visible = mesh.frustumCulled = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (opacity < 1) {
      mesh.material = mesh.material.clone();
      Object.assign(mesh.material, { transparent: true, opacity });
      mesh.castShadow = false;
    }
  }
  return meshes;
}
