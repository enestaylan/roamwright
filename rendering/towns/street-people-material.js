/**
 * What the people of a town of today are drawn with: their clothes by how they are sewn (clothes-surface.js), and everything about them lit
 * by the street lamps by night.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { CREASE_TILE, creasePixels } from '../../math/textures/cloth-textures.js';
import { drawClothes } from '../materials/clothes-surface.js';
import { putUnderLamps, standUnderLamps } from '../light/lamp-light.js';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';

let creases = null;
/**
 * The tile of creases in everybody's clothes, made once for the page.
 *
 * @param {Uint8Array} [pixels] Its bytes (`creasePixels`), if they were worked out already.
 * @returns {THREE.DataTexture} Do not dispose of it.
 */
export function creaseTile(pixels) {
  if (creases) return creases;
  creases = new THREE.DataTexture(pixels ?? creasePixels(), CREASE_TILE.size, CREASE_TILE.size);
  creases.wrapS = creases.wrapT = THREE.RepeatWrapping;
  creases.magFilter = THREE.LinearFilter;
  creases.minFilter = THREE.LinearMipmapLinearFilter;
  creases.generateMipmaps = true;
  creases.anisotropy = 4;
  creases.needsUpdate = true;
  return creases;
}

/**
 * Makes the material of a crowd that stands under a town's lamps, for `createCrowdSystem`'s `createColourMaterial`.
 *
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} uniforms What the town's surfaces share: the hour and the lamps.
 * @param {object} [options]
 * @param {boolean} [options.far=false] For those far off (`createFarMaterial`), whose clothes are only their colours.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createStreetPeopleMaterial(uniforms, { far = false } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: far ? 0.86 : 0.62, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    if (!far) drawClothes(shader, { value: creaseTile() });
    standUnderLamps(shader, uniforms, 'modelMatrix * instanceMatrix');
  };
  material.customProgramCacheKey = () => (far ? 'street-people-far' : 'street-people');
  return material;
}

const EVEN = 168; // the grey of a texture without a pattern,
let even = null;
function evenTexture() {
  if (even) return even;
  even = new THREE.DataTexture(new Uint8Array([EVEN, EVEN, EVEN, 255]), 1, 1);
  even.needsUpdate = true;
  return even;
}

// A surface of the world's own under a town's lamps, in all its passes one program for each of its kinds.
function underLamps(options, uniforms, world) {
  const { surfaceMaterial } = createSurfaceMaterialFactory();
  return putUnderLamps(surfaceMaterial({ kind: 'tri', vc: true, relief: false, skin: true, ...options }), uniforms, world);
}

/**
 * Makes the material of the beasts that go with such a crowd, for `createCrowdSystem`'s `herdMaterial`: it paints each its own coat, which
 * the colour of its instance holds packed (geometry/animals/coat-breeds.js), hair by hair.
 *
 * @param {Parameters<typeof createStreetPeopleMaterial>[0]} uniforms What the town's surfaces share.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createStreetBeastMaterial(uniforms) {
  const plain = evenTexture();
  return underLamps({ tex: plain, folds: [plain, plain], gain: 255 / EVEN, rough: 0.9 }, uniforms, 'modelMatrix * instanceMatrix');
}

const WASHED = 1; // the gloss of hair of today (person-strands.js): clean, and dry, for more of it looks wet

/**
 * Makes what the near heads of such a crowd are drawn with, for `createCrowdSystem`'s `nearHeads.createMaterials`: the surface
 * materials of a known person's skin and hair, standing under the town's lamps.
 *
 * @param {Parameters<typeof createStreetPeopleMaterial>[0]} uniforms What the town's surfaces share.
 * @returns {() => { flesh: THREE.Material, hair: THREE.Material }} Makes the two materials of one head.
 */
export function streetHeadMaterials(uniforms) {
  const make = (person, side, gloss) => underLamps({ tex: null, folds: [null, null], person, side, gloss }, uniforms);
  return () => ({ flesh: make('flesh', THREE.FrontSide), hair: make('strands', THREE.DoubleSide, WASHED) });
}
