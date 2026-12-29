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

const reaches = new Map(); // one shared distance to a number of metres, so that a material has one copy to each

// How near to the eye a box begins and how far from it it ends, metres.
const spanOf = ({ min, max }, { x, y, z }) => [
  Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.y - y, 0, y - max.y), Math.max(min.z - z, 0, z - max.z)),
  Math.hypot(Math.max(x - min.x, max.x - x), Math.max(y - min.y, max.y - y), Math.max(z - min.z, max.z - z)),
];

/**
 * Hands meshes that stand still over from their fine forms to their coarse ones, where the two are cut into pieces each its own way (`tileGeometry`): the
 * furniture of a wide room. Only a piece that lies across the band is drawn by the copy of its material that leaves pixels out; the others keep their own.
 *
 * ```js
 * const handing = createFineAndCoarse({ reach: 14, band: 2 });
 * for (const mesh of fine) handing.add(mesh);
 * for (const mesh of coarse) handing.add(mesh, true);
 * handing.show(camera.position); // once a frame, the eye in the frame of the meshes
 * ```
 *
 * @param {object} o
 * @param {number} o.reach Metres from the eye at which the one gives way to the other, @param {number} [o.band=2] and across how many about that.
 * @returns {{ add: (mesh: import('three').Mesh, isFar?: boolean) => void, show: (eye: { x: number, y: number, z: number }) => void }} `add` takes a mesh with a bounding box and its own material.
 */
export function createFineAndCoarse({ reach, band = 2 }) {
  if (!reaches.has(reach)) reaches.set(reach, { value: reach });
  const reached = reaches.get(reach),
    held = [];
  return {
    add(mesh, isFar = false) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      held.push({
        mesh,
        isFar,
        box: mesh.geometry.boundingBox,
        plain: mesh.material,
        shared: reachOf(mesh.material, reached, isFar, band),
      });
    },
    show(eye) {
      for (const { mesh, isFar, box, plain, shared } of held) {
        const [nearest, farthest] = spanOf(box, eye),
          hasNear = nearest < reach + band / 2,
          hasFar = farthest > reach - band / 2;
        mesh.visible = isFar ? hasFar : hasNear;
        mesh.material = hasNear && hasFar ? shared : plain;
      }
    },
  };
}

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
        [nearest, farthest] = spanOf(box, eye);
      fine.visible = nearest < reach + band / 2;
      coarse.visible = farthest > reach - band / 2;
    }
  };
}
