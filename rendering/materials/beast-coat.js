/**
 * What a crowd's beasts are drawn with where each has a coat of its own: the colour of its instance holds that coat packed (`wearCoat`, geometry/animals/coat-breeds.js), and this
 * paints it hair by hair. A plain material would take the packed numbers for a light brighter than the sun.
 *
 * ```js
 * const material = createBeastMaterial();
 * ```
 *
 * @level part
 * @need cows and horses of a crowd that each have their own coat, with white and dark
 * @module
 */
import * as THREE from 'three';
import { createSurfaceMaterialFactory } from './surface-material.js';

const EVEN = 168; // the grey of a texture without a pattern,
let even = null;
function evenTexture() {
  if (even) return even;
  even = new THREE.DataTexture(new Uint8Array([EVEN, EVEN, EVEN, 255]), 1, 1);
  even.needsUpdate = true;
  return even;
}

/**
 * Makes the material of beasts in their own coats.
 *
 * @returns {THREE.MeshStandardMaterial} For `herdMaterial` of `createCrowdSystem`; another is made each time.
 */
export function createBeastMaterial() {
  const plain = evenTexture(),
    { surfaceMaterial } = createSurfaceMaterialFactory();
  return surfaceMaterial({
    kind: 'tri',
    vc: true,
    relief: false,
    skin: true,
    tex: plain,
    folds: [plain, plain],
    gain: 255 / EVEN,
    rough: 0.9,
  }); // (as bright as without)
}
