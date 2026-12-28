/**
 * The mesh of a mountain that hangs free (`createTornRock`), of basalt columns: one, from every distance.
 *
 * ```js
 * import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
 * import { columnRockMaterial } from 'roamwright/rendering/land/column-rock-material.js';
 * import { tornRockMesh } from 'roamwright/rendering/land/torn-rock-mesh.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(); // a mountain as TORN_ROCK has it
 * scene.add(tornRockMesh(rock, columnRockMaterial({ texture }))); // the grain of its stone
 * ```
 *
 * @level part
 * @need to draw a floating mountain of columns
 * @module
 */
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';

/**
 * Makes it. Its arrays are let go of once the graphics card has them.
 *
 * @param {{ position: Float32Array, normal: Int8Array, color: Uint16Array, face: Uint8Array }} rock The rock's corners.
 * @param {import('three').Material} material `columnRockMaterial`'s own.
 * @returns {Mesh}
 */
export function tornRockMesh({ position, normal, color, face }, material) {
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(position, 3))
    .setAttribute('normal', new BufferAttribute(normal, 4, true))
    .setAttribute('color', new BufferAttribute(color, 4, true))
    .setAttribute('aRock', new BufferAttribute(face, 4, true));
  geometry.computeBoundingSphere();
  for (const attribute of Object.values(geometry.attributes)) attribute.onUpload(releaseArray);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
