import { crowdGeometry } from './crowd-rig.js';
import { createCrowdBatch } from './crowd-skinning.js';

// One zero-area figure: what the near crowd's materials need to have their programs made, and nothing to see.
const ONE_TRIANGLE = {
  position: new Float32Array(9),
  normal: new Int8Array(9),
  color: new Uint8Array(9),
  aPalette: new Uint8Array(3),
  aTag: new Uint8Array(3),
  aJoints: new Uint8Array(6),
  aWeight: new Uint8Array(3),
  index: new Uint16Array([0, 1, 2]),
};

/**
 * Makes the near crowd's stand-in for the shader compiler: one zero-area figure in the near materials (colour, depth first and
 * the casting passes), added to `scene` and hidden. The returned `show(on)` draws it while frames are unseen (a scene's
 * curtain), so those frames build its pipelines for every pass a near figure draws in rather than the first frame a near
 * crowd is seen in; called with false it is hidden again.
 *
 * @param {THREE.Object3D} scene Scene the stand-in is added to.
 * @param {THREE.Material} mat The near colour material.
 * @param {THREE.Material[]} casting The near depth and distance materials.
 * @param {THREE.Material | null} first The depth-first colour material, or null without a depth-first pass.
 * @returns {(on: boolean) => void} Shows or hides the stand-in.
 */
export function createCrowdWarmFigure(scene, mat, casting, first) {
  const name = 'Crowd near, for the shader compiler',
    { mesh, first: firstMesh } = createCrowdBatch(scene, crowdGeometry(ONE_TRIANGLE), 1, mat, casting, name, true, first),
    shown = [mesh, firstMesh].filter(Boolean);
  for (const one of shown) one.count = 1; // its one figure, at the identity matrix
  const show = on => {
    for (const one of shown) one.visible = on;
  };
  show(false);
  return show;
}
