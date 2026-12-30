/**
 * The things of one square of a town as one mesh that draws those with two forms in full while one stands by, and plainly from farther off: both lie in the same geometry, so it costs
 * one draw either way and nothing is loaded or built when they change.
 *
 * ```js
 * import * as THREE from 'three';
 * import { buildNearAndFar } from 'roamwright/geometry/towns/furnished-ways.js';
 * import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
 * import { nearFarMesh } from 'roamwright/rendering/towns/near-far-mesh.js';
 *
 * const scene = new THREE.Scene(),
 *   material = createCityMaterial(cityUniforms()),
 *   rows = [{ kind: 'bicycles', x: 0, z: 0, ax: 1, az: 0, pick: 0.4, count: 6, parked: 0.8 }];
 * for (const square of buildNearAndFar(rows, { heightAt: () => 0 })) scene.add(nearFarMesh(square, material));
 * ```
 *
 * @level part
 * @need bicycles, market carts or hydrants that are fine near by and cost little from afar
 * @module
 */
import { Vector3 } from 'three';
import { cityMesh } from './city-mesh.js';

const PER_FACE = 6; // corners in the index

/**
 * @param {ReturnType<typeof import('../../geometry/towns/furnished-ways.js').buildNearAndFar>[number]} square The `faces`, how many of them are `plain` and how many `shared` by both forms, and where the `fine` things stand.
 * @param {import('three').Material} material One of the town's own (`createCityMaterial`).
 * @param {object} [o]
 * @param {number} [o.reach=26] Metres from the eye within which any of them being near has them all drawn in full. At that distance a bicycle's wheel is some forty pixels high.
 * @returns {import('three').Mesh} The mesh; each eye that draws it goes by its own distance, and its shadow is always that of the plain ones.
 */
export function nearFarMesh({ faces, plain, shared, fine }, material, { reach = 26 } = {}) {
  const mesh = cityMesh(faces, material);
  if (!plain) return mesh;
  const { geometry } = mesh,
    eye = new Vector3(),
    [far, near] = [
      [0, plain + shared],
      [plain, faces.faces - plain],
    ].map(stretch => stretch.map(count => count * PER_FACE)),
    isNear = () => fine.some(({ x, y, z }) => Math.hypot(x - eye.x, y - eye.y, z - eye.z) < reach);
  geometry.setDrawRange(...far);
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    geometry.setDrawRange(...(isNear() ? near : far));
  };
  mesh.onBeforeShadow = () => geometry.setDrawRange(...far);
  return mesh;
}
