/**
 * The material of somebody seen near by in clothes of today: the weave, seams, plackets, pockets, buttoned cuffs and creases of what they
 * wear (clothes-surface.js), on the plain colours of their body.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
 * import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
 *
 * const wears = [{ cut: 'jeans', colour: 0x2f3d55 }, { cut: 'buttoned shirt', colour: 0xe9ebee, pocket: true }];
 * const friend = createPerson({ wears }, { kinds: todaysGarments(), material: sewnClothes() });
 * ```
 *
 * @level part
 * @need seams, pockets and creases in the clothes of one person of today who is seen near by
 * @module
 */
import * as THREE from 'three';
import { CREASE_TILE, creasePixels } from '../../math/textures/cloth-textures.js';
import { drawClothes } from './clothes-surface.js';

let creases = null,
  clothes = null;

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
 * The material itself, for `createPerson`'s `material`: one for the page, whoever wears it.
 *
 * @returns {THREE.MeshStandardMaterial} Do not dispose of it.
 */
export function sewnClothes() {
  if (clothes) return clothes;
  clothes = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  clothes.onBeforeCompile = shader => drawClothes(shader, { value: creaseTile() }, { fine: true, steps: 1 });
  clothes.customProgramCacheKey = () => 'sewn-clothes';
  return clothes;
}
