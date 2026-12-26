/**
 * Long-necked birds that pass over in arrowheads, high and far off: cranes, geese, swans on their way. Each is a handful of triangles, seen from
 * below as from above, and all the skeins of a sky are one draw. (Birds that wheel or perch: `createBirdFlock`, `bird-flock.js`.)
 *
 * ```js
 * import * as THREE from 'three';
 * import { createBirdSkeins } from 'roamwright/rendering/animals/bird-skeins.js';
 *
 * const { update } = createBirdSkeins({ parent: new THREE.Group(), skeins: [{ x: 0, y: 60, z: -200, count: 11 }] });
 * update(12.5); // each frame, the seconds that have passed
 * ```
 *
 * @level place
 * @need geese or cranes flying over in a V
 * @module
 */
import * as THREE from 'three';
import { TRS } from '../../geometry/builder/primitives.js';

// Half a bird, its beak to +z, a metre from the middle to a wing's tip: `[x, y, z]` of three corners each.
const HALF = [
  [[0, 0.02, 0.24], [0.4, 0.05, 0.12], [0, 0, -0.16]], // the arm of the wing
  [[0.4, 0.05, 0.12], [0.34, 0.03, -0.16], [0, 0, -0.16]],
  [[0.4, 0.05, 0.12], [1, 0, -0.22], [0.34, 0.03, -0.16]], // the hand
  [[0, 0.03, 0.2], [0.055, 0, 0.1], [0, -0.04, -0.36]], // the body and its tail
  [[0, 0.03, 0.92], [0.035, 0, 0.2], [0, 0.03, 0.16]], // the neck, laid straight out
]; // prettier-ignore

function birdShape() {
  const corners = [];
  for (const triangle of HALF) {
    const other = triangle.map(([x, y, z]) => [-x, y, z]);
    corners.push(...triangle, ...[...triangle].reverse(), ...other, ...[...other].reverse()); // both faces of both halves
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  shape.computeVertexNormals();
  return shape;
}

/**
 * @typedef {object} Skein
 * @property {number} x Where it passes over, metres; `z` likewise.
 * @property {number} y How high.
 * @property {number} z
 * @property {number} count How many birds.
 * @property {number} [heading=0] Which way they fly, radians: 0 to +z, a quarter turn on to +x.
 */

/**
 * @param {object} options
 * @param {THREE.Object3D | null} [options.parent] - What the mesh joins.
 * @param {Skein[]} options.skeins
 * @param {number} [options.wings=2.2] - Metres from one wing's tip to the other.
 * @param {number} [options.speed=9] - Metres a second.
 * @param {number} [options.loop=1400] - Metres after which a skein passes over again.
 * @param {number} [options.beat=1.1] - Wingbeats a second.
 * @param {number} [options.color=0x2a2826] - Against the sky they are dark.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => void, dispose: () => void }}
 */
export function createBirdSkeins({ parent = null, skeins, wings = 2.2, speed = 9, loop = 1400, beat = 1.1, color = 0x2a2826 }) {
  const birds = skeins.flatMap(({ x, y, z, count, heading = 0 }, n) =>
      Array.from({ length: count }, (_, k) => {
        const rank = Math.ceil(k / 2); // behind the first and to either side of it
        return {
          x,
          y,
          z,
          heading,
          n,
          back: rank * wings * 1.45 + (k % 3) * 0.3,
          side: (k % 2 ? 1 : -1) * rank * wings * 1.2,
          size: 1 + (k % 3) * 0.08,
        };
      }),
    ),
    mesh = new THREE.InstancedMesh(birdShape(), new THREE.MeshBasicMaterial({ color }), birds.length);
  mesh.frustumCulled = false; // they are where the frame puts them
  const update = seconds => {
    birds.forEach(({ x, y, z, heading, n, back, side, size }, i) => {
      const run = ((seconds * speed + n * 311 + loop / 2) % loop) - loop / 2 - back,
        [aheadX, aheadZ] = [Math.sin(heading), Math.cos(heading)],
        stroke = Math.sin(seconds * beat * Math.PI * 2 - back * 0.35),
        half = (wings / 2) * size;
      mesh.setMatrixAt(
        i,
        // on the downstroke the wings are spread, on the upstroke drawn in
        TRS(x + aheadX * run + aheadZ * side, y + Math.sin(seconds * 0.3 + n) * 2 + 0.12 * stroke, z + aheadZ * run - aheadX * side, half * (0.9 + 0.1 * stroke), half * (1 + 5 * stroke), half, heading), // prettier-ignore
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  parent?.add(mesh);
  return {
    mesh,
    update,
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
