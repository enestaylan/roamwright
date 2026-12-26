/**
 * Pieces drawn fine near the eye and coarse beyond, the two handed over pixel by pixel across a band (`material-lod.js`): a road's ditches, a
 * wall's courses, a ploughed bank. A piece of either is drawn, and casts its shadow, only while some of it lies on its side of the band.
 *
 * ```js
 * import * as THREE from 'three';
 * import { raiseNearAndFar } from 'roamwright/rendering/batches/near-and-far.js';
 *
 * const scene = new THREE.Scene(),
 *   camera = new THREE.PerspectiveCamera(),
 *   show = raiseNearAndFar({
 *     parent: scene,
 *     pieces: [{ near: new THREE.SphereGeometry(4, 48, 24), far: new THREE.SphereGeometry(4, 8, 5) }],
 *     material: new THREE.MeshStandardMaterial(),
 *     mesh: (geometry, material) => new THREE.Mesh(geometry, material),
 *     camera,
 *     reach: 60,
 *   });
 * show(); // once a frame
 * ```
 *
 * @level part
 * @need something laid over the ground that is fine up close and costs little far off, without a jump between the two
 * @module
 */
import { reachOf } from '../materials/material-lod.js';

/**
 * Raises such pieces.
 * @template T
 * @param {object} options
 * @param {import('three').Object3D} options.parent - Where their meshes are added.
 * @param {{ near: T, far: T }[]} options.pieces - Each piece's two versions, as `mesh` takes them.
 * @param {import('three').Material} options.material - The material of both, copied for each side of the band.
 * @param {(piece: T, material: import('three').Material) => import('three').Mesh} options.mesh - Makes a version's mesh in a copy of that material.
 * @param {{ position: import('three').Vector3 }} options.camera - The eye.
 * @param {number} options.reach - Metres from the eye at which one is handed over to the other,
 * @param {number} [options.band=30] - and across how many metres about that.
 * @returns {() => void} Shows each piece's near and far versions as the eye stands; call it once a frame.
 */
export function raiseNearAndFar({ parent, pieces, material, mesh, camera, reach, band = 30 }) {
  const reached = { value: reach },
    near = reachOf(material, reached, false, band),
    far = reachOf(material, reached, true, band),
    raised = pieces.map(piece => {
      const fine = mesh(piece.near, near),
        coarse = mesh(piece.far, far);
      fine.geometry.computeBoundingBox(); // before its arrays are let go on the graphics card
      fine.visible = coarse.visible = false;
      parent.add(fine, coarse);
      return { fine, coarse, box: fine.geometry.boundingBox };
    });
  return function show() {
    const eye = camera.position;
    for (let i = 0; i < raised.length; i++) {
      const { fine, coarse, box } = raised[i],
        nearest = box.distanceToPoint(eye),
        farthest = Math.hypot(
          Math.max(eye.x - box.min.x, box.max.x - eye.x),
          Math.max(eye.y - box.min.y, box.max.y - eye.y),
          Math.max(eye.z - box.min.z, box.max.z - eye.z),
        );
      fine.visible = nearest < reach + band / 2;
      coarse.visible = farthest > reach - band / 2;
    }
  };
}
