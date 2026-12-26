/**
 * The pixels of the plant textures (rendering/materials/plant-textures.js) as work for a worker. Worker-safe: plain arithmetic.
 *
 * ```js
 * const jobs = { 'plant texture': plantPixels }; // for `attachWorker`, asked for by `paintPlantTexturesBy`
 * plantPixels(0); // the pixels of the first bark
 * ```
 *
 * @level matter
 * @need leaves and bark painted on a worker
 * @module
 */

import { barkPixels } from './bark-atlas.js';
import { leafCardAtlas } from './leaf-atlas.js';

const FINE = 2048; // texels to the side of a leaf atlas seen from arm's length on a large screen
/**
 * What one job of `paintPlantTexturesBy` makes: for `leaves` the leaf atlas's levels, for `fine leaves` the same at twice the
 * size, for a bark's number (`BARKS`) its pixels.
 * @param {'leaves' | 'fine leaves' | number} what
 * @returns {Array<{ data: Uint8Array, width: number, height: number }> | Uint8Array}
 */
export function plantPixels(what) {
  if (what === 'leaves') return leafCardAtlas().levels;
  return what === 'fine leaves' ? leafCardAtlas(FINE).levels : barkPixels(what);
}
