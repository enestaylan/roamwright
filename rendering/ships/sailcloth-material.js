/**
 * A ship's canvas and rope as one ready material that works in the wind, for a world that builds its ships with the ship kit and has
 * no cloth of its own.
 *
 * ```js
 * const canvasCloth = createSailclothMaterial({ time: { value: 0 } });
 * ```
 *
 * @level matter
 * @need sails that the light shines through and the wind moves
 * @module
 */
import * as THREE from 'three';
import { createClothTextures } from '../../math/textures/cloth-textures.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createClothMaterial } from '../materials/cloth-material.js';

const SHEET = 256; // texels a side of its weave and its creases

const sheetOf = (make, colour) => {
  const sheet = new THREE.DataTexture(new Uint8Array(fillPixels({ size: SHEET, make }).buffer), SHEET, SHEET);
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
  if (colour) sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.anisotropy = 4;
  sheet.needsUpdate = true;
  return sheet;
};

/**
 * Woven sailcloth, lit through from behind. Hand it to `createShipMeshes` as `materials.cloth`: her sails fill, shiver or hang slack as
 * the wind blows.
 *
 * @param {object} [options]
 * @param {number} [options.seed=42] - Seeds the weave and the creases.
 * @param {object | null} [options.wind=null] - The uniforms of the wind it works in (`createWind`); it stands still without.
 * @param {{ value: number }} [options.time] - The uniform that holds the world's seconds.
 * @param {readonly number[] | null} [options.cloth=null] - For what hangs under a stretched cloth: how much of the light in the open that cloth lets through, linear.
 * @returns {THREE.MeshStandardMaterial} The material; its two textures are its own.
 */
export const createSailclothMaterial = options => atOnce(sailclothWork(options));

/**
 * The same as work in steps (runtime/frames/in-steps.js), for a cloth that is hung while the world is being walked: its weave and its creases take a good ten milliseconds each.
 *
 * @param {object} [options] As `createSailclothMaterial`.
 * @param {number} [options.seed=42] Seeds the weave and the creases.
 * @param {object | null} [options.wind=null] The uniforms of the wind it works in.
 * @param {{ value: number }} [options.time] The uniform that holds the world's seconds.
 * @param {readonly number[] | null} [options.cloth=null] How much of the light in the open a cloth stretched over it lets through, linear.
 * @returns {Generator<unknown, THREE.MeshStandardMaterial>} For `overFrames` or `inBreaths`.
 */
export function* sailclothWork({ seed = 42, wind = null, time = { value: 0 }, cloth = null } = {}) {
  const { weave, crumple } = createClothTextures({ seed }),
    weaveTexture = sheetOf(weave, true);
  yield;
  const crumpleTexture = sheetOf(crumple, false);
  yield;
  return createClothMaterial({
    weaveTexture,
    crumpleTexture,
    uniforms: { uTime: time },
    wind,
    cloth,
    shadowedTranslucency: false,
    cacheKey: 'sailcloth',
  });
}
