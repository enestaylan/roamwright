/**
 * Draws beds of bedding flowers (`flowerBed`), all of them as one mesh.
 *
 * ```js
 * import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
 *
 * const beds = createFlowerBeds([{ points: [[0, 0], [0, 2], [3, 2], [3, 0]], groundAt: () => 0, blossoms: [0xe0b52f] }]);
 * scene.add(beds.mesh);
 * ```
 *
 * @level whole
 * @need flowers planted in beds, tubs or round trees, drawn in one call
 * @module
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flowerBed } from '../../geometry/plants/flower-bed.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { letGo } from '../../math/numbers/array-room.js';

/**
 * @param {object[]} beds At least one, each as `flowerBed` takes it.
 * @returns {{ mesh: THREE.Mesh, count: number, dispose: () => void }} `count` plants.
 */
export function createFlowerBeds(beds) {
  let count = 0;
  const shapes = beds.map(bed => {
      const { position, normal, color, index, count: own } = flowerBed(bed),
        shape = new THREE.BufferGeometry();
      count += own;
      for (const [name, numbers] of Object.entries({ position, normal, color }))
        shape.setAttribute(name, new THREE.BufferAttribute(numbers, 3));
      return shape.setIndex(new THREE.BufferAttribute(index, 1));
    }),
    mesh = new THREE.Mesh(
      cardOnly(mergeGeometries(shapes), { isOwn: true }),
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }),
    );
  for (const { index, attributes } of shapes) letGo(...[index, ...Object.values(attributes)].map(({ array }) => array));
  mesh.receiveShadow = true;
  return {
    ...{ mesh, count },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
