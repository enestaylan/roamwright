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
import { Box3, Sphere, Vector3 } from 'three';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { cityMesh } from './city-mesh.js';

const PER_FACE = 6; // corners in the index

/**
 * @param {ReturnType<typeof import('../../geometry/towns/furnished-ways.js').buildNearAndFar>[number]} square The `faces`, how many of them are `plain` and how many `shared` by both forms, and where the `fine` things stand.
 * @param {import('three').Material} material One of the town's own (`createCityMaterial`).
 * @param {object} [o]
 * @param {number} [o.reach=26] Metres from the eye within which any of them being near has them all drawn in full. At that distance a bicycle's wheel is some forty pixels high.
 * @param {ReturnType<import('../../motion/visitor/world-comers.js').createWorldComers>} [o.comers] Who has those in full built as somebody comes near, where the square is built with `isLater` (`world.comers`).
 * @returns {import('three').Mesh} The mesh; each eye that draws it goes by its own distance, and its shadow is always that of the plain ones.
 */
export function nearFarMesh({ faces, plain, shared, fine, inFull }, material, { reach = 26, comers = null } = {}) {
  const mesh = cityMesh(faces, material);
  if (!plain) return mesh;
  const { geometry } = mesh,
    [far, near] = [
      [0, plain + shared],
      [plain, faces.faces - plain],
    ].map(stretch => stretch.map(count => count * PER_FACE)),
    isNear = nearEye(mesh, fine, reach);
  let full = inFull ? null : mesh; // where those in full are
  geometry.setDrawRange(...far);
  mesh.onBeforeRender = (_renderer, _scene, camera) => geometry.setDrawRange(...(full && isNear(camera) ? near : far));
  mesh.onBeforeShadow = () => geometry.setDrawRange(...far);
  if (inFull && comers)
    comers.add([
      {
        ...ballAbout(fine),
        reach: () => reach,
        make: async () => (await overFrames(inFull())).parts(),
        stand(parts) {
          full = fullMesh(parts, material, isNear);
          mesh.add(full);
          return {
            show() {}, // (each eye that draws it sees for itself)
            letGo() {
              full.removeFromParent();
              full.geometry.dispose();
              full = null;
            },
          };
        },
      },
    ]);
  return mesh;
}

// Whether an eye is near any of the things.
function nearEye(mesh, things, reach) {
  const eye = new Vector3();
  return camera => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    return things.some(({ x, y, z }) => Math.hypot(x - eye.x, y - eye.y, z - eye.z) < reach);
  };
}

function ballAbout(things) {
  const box = new Box3().setFromPoints(things.map(({ x, y, z }) => new Vector3(x, y, z))),
    { center, radius } = box.getBoundingSphere(new Sphere());
  return { x: center.x, y: center.y, z: center.z, radius };
}

// Those in full by themselves: drawn for an eye that is near, and never in a shadow, which is the plain ones'.
function fullMesh(parts, material, isNear) {
  const mesh = cityMesh(parts, material),
    { geometry } = mesh,
    whole = geometry.index.count;
  cardOnly(geometry, { isOwn: true });
  mesh.castShadow = false;
  mesh.onBeforeRender = (_renderer, _scene, camera) => geometry.setDrawRange(0, isNear(camera) ? whole : 0);
  return mesh;
}
