/**
 * Meshes that stand by the eye. A crowd of small bodies is one instanced mesh, and each body's place is a number of 32 bits: tens of
 * kilometres from the world's origin such a number steps by two to four millimetres, which tears a body a hand wide into shreds and
 * makes a wing tremble. So the mesh itself is moved to where the eye is, and each body is put down from there. The mesh's own
 * place reaches the graphics card already taken from the camera's, worked out in 64 bits, so nothing is lost.
 *
 * ```js
 * const origin = createEyeOrigin(); // the crowd's bodies are put down from it
 * ```
 *
 * @level matter
 * @need small things that tremble far from the middle of a great world, held still
 * @module
 */

import * as THREE from 'three';

const GRID = 32; // metres: the meshes stand on a grid this wide, so that they seldom move

/**
 * The origin a crowd's bodies are put down from.
 *
 * @returns {{ base: THREE.Vector3, eye: THREE.Vector3, stand: (frame: THREE.Object3D | null, eye: { x: number, y: number, z: number }, meshes: THREE.Object3D[]) => void }}
 *   `stand(frame, eye, meshes)`: called each time before the bodies are put down, it moves `meshes` by the eye (given in the
 *   world); `frame` is the object they hang in, or null for the world itself. After it `base` is where they stand in the frame:
 *   a body at (x, y, z) of the frame is written as (x - base.x, y - base.y, z - base.z); and `eye` is the eye in the frame. Before
 *   it both are the frame's own origin.
 */
export function createEyeOrigin() {
  const base = new THREE.Vector3(),
    eye = new THREE.Vector3();
  function stand(frame, viewer, meshes) {
    eye.set(viewer.x, viewer.y, viewer.z);
    if (frame) {
      frame.updateWorldMatrix(true, false);
      frame.worldToLocal(eye);
    }
    base.set(Math.round(eye.x / GRID) * GRID, Math.round(eye.y / GRID) * GRID, Math.round(eye.z / GRID) * GRID);
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      if (mesh.position.equals(base)) continue;
      mesh.position.copy(base);
      mesh.updateMatrix();
      mesh.updateWorldMatrix(false, true);
    }
  }
  return { base, eye, stand };
}
