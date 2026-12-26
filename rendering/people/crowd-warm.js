/**
 * Stand-ins that make the graphics card ready for a crowd before the first person is in sight, so that nobody's arrival holds a frame.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { crowdGeometry } from '../../geometry/people/crowd-geometry.js';
import { createCrowdBatch } from './crowd-skinning.js';

// One zero-area figure: what the near crowd's materials need to have their programs made, and nothing to see.
const ONE_TRIANGLE = {
  position: new Float32Array(9),
  normal: new Int8Array(9),
  color: new Uint8Array(9),
  aPalette: new Float32Array(3),
  aTag: new Int16Array(3), // as the welded figures carry it (geometry/people/crowd-weld.js): a pipeline is built per vertex layout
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
  const { mesh, first: firstMesh } = createCrowdBatch(scene, crowdGeometry(ONE_TRIANGLE), {
      name: 'Crowd near, for the shader compiler',
      capacity: 1,
      material: mat,
      casting,
      depthFirst: first,
    }),
    shown = [mesh, firstMesh].filter(Boolean);
  for (const one of shown) one.count = 1; // its one figure, at the identity matrix
  const show = on => {
    for (const one of shown) one.visible = on;
  };
  show(false);
  return show;
}

/**
 * A triangle with no area laid out as `source` is: each of its attributes in the same array type, size and normalization (what a
 * pipeline is built per), but for the per-instance rows, which `createCrowdBatch` adds. Needs the source's arrays, so it is made
 * before the card has taken them.
 *
 * @param {THREE.BufferGeometry} source A crowd batch's geometry.
 * @returns {THREE.BufferGeometry}
 */
function zeroAreaLike(source) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    if (name === 'aCrowdRows') continue;
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(new attribute.array.constructor(3 * attribute.itemSize), attribute.itemSize, attribute.normalized),
    );
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  return geometry;
}

/**
 * Makes the far crowd's stand-ins for the shader compiler: for each far batch (the distant, remote, press and mass tiers, with and
 * without shadows) one zero-area figure in that batch's own materials and passes, added to `scene` and hidden, so the first far
 * figure a scene shows builds no pipeline: the far batches draw nothing until the crowd's first members walk out of the near
 * range, which is after a scene's curtain has lifted. Call it as the far batches are built, while their arrays are still held.
 *
 * @param {THREE.Object3D} scene Scene the stand-ins are added to.
 * @param {Array<object | null | undefined>} batches The far batches (`createCrowdBatch`'s handles).
 * @param {Set<string>} [warmed] What earlier calls made stand-ins for (a batch drawn in the same materials and passes needs none).
 * @returns {((on: boolean) => void) | null} Shows or hides the stand-ins, as `createCrowdWarmFigure`'s; null if all were made before.
 */
export function createFarCrowdWarmFigures(scene, batches, warmed = new Set()) {
  const shown = [];
  for (const batch of new Set(batches)) {
    if (!batch?.mesh.geometry.attributes.position.array) continue;
    const kind = `${batch.mesh.material.uuid} ${batch.casts} ${batch.depthFirst?.uuid}`;
    if (warmed.has(kind)) continue;
    warmed.add(kind);
    const { mesh, first } = createCrowdBatch(scene, zeroAreaLike(batch.mesh.geometry), {
      name: 'Crowd far, for the shader compiler',
      capacity: 1,
      material: batch.mesh.material,
      casting: batch.casting,
      casts: batch.casts,
      depthFirst: batch.depthFirst,
    });
    for (const one of [mesh, first]) if (one) shown.push(one);
  }
  for (const one of shown) one.count = 1; // its one figure, at the identity matrix
  const show = on => {
    for (const one of shown) one.visible = on;
  };
  show(false);
  return shown.length ? show : null;
}
