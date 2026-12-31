/**
 * The two textures every plant is drawn with, one of each to a page: the leaf atlas its leaf cards are cut out of
 * (geometry/plants/leaf-atlas.js) and the barks its wood wears (geometry/plants/bark-atlas.js). Their pixels are drawn in code: by an
 * application's workers where it offers them (`paintPlantTexturesBy`), else here on first use.
 *
 * ```js
 * askForPlantTextures(what => pool.run('plant texture', what), { fine: true });
 * await plantTexturesPainted();
 * ```
 *
 * @level matter
 * @need leaves and bark for every plant of a page
 * @module
 */
import * as THREE from 'three';
import { BARKS, barkPixels } from '../../geometry/plants/bark-atlas.js';
import { plantPixels } from '../../geometry/plants/plant-pixels.js';
import { onCardOnly } from '../gpu/textures.js';

const BARK_SIZE = 512, // texels to a side of a bark, painted by workers
  BARK_SIZE_HERE = 256, // and painted on the page, which it holds up
  BARK_COUNT = Object.keys(BARKS).length;

let leaves = null,
  bark = null,
  painter = null,
  fineLeaves = false,
  sharpness = 1;
const painting = [];

/**
 * Has the plant textures' pixels painted off the page: call it before the first plant material is made, and draw no plant before
 * `plantTexturesPainted()` is kept.
 * @param {((what: 'leaves' | 'fine leaves' | number) => Promise<any>) | null} request - Runs `plantPixels(what)`
 *   (geometry/plants/plant-pixels.js) on a worker; null to paint here.
 * @param {object} [options]
 * @param {boolean} [options.fine=false] - Leaves painted twice as fine, for a large screen (11 MB on the card in place of 3).
 * @param {number} [options.sharp=1] - How often a leaf card seen aslant is read (three's `anisotropy`): the level boughs of a cedar or a spruce, whose needles
 *   run together into plates at 1, keep them at 8.
 */
export function paintPlantTexturesBy(request, { fine = false, sharp = 1 } = {}) {
  painter = request;
  fineLeaves = fine;
  sharpness = sharp;
}
let askedFor = false;
/**
 * Asks for the textures every plant wears, the leaves and the bark, once: off the page where there is a worker.
 * @param {((what: 'leaves' | 'fine leaves' | number) => Promise<any>) | null} request As {@link paintPlantTexturesBy} takes it.
 * @param {object} [options] The same.
 * @param {boolean} [options.fine=false] Leaves painted twice as fine. @param {number} [options.sharp=1] How often one seen aslant is read.
 */
export function askForPlantTextures(request, options) {
  if (askedFor) return;
  askedFor = true;
  if (request) paintPlantTexturesBy(request, options);
  leafCardTexture();
  barkTexture();
}
/** Kept when every plant texture asked for so far has its pixels. */
export const plantTexturesPainted = () => Promise.all(painting.splice(0));

// Gives `fill` what `plantPixels(what)` makes: from the application's worker, or from here where there is none or it fails.
function paint(what, fill) {
  if (!painter) return fill(plantPixels(what));
  painting.push(painter(what).then(fill, () => fill(plantPixels(what))));
}

/**
 * The page's leaf atlas: two bytes a texel (tone, coverage), its coverage-keeping mipmaps uploaded as made. Kept: every leafy
 * plant reads it.
 * @returns {THREE.DataTexture}
 */
export function leafCardTexture() {
  if (leaves) return leaves;
  leaves = new THREE.DataTexture(null, 1, 1, THREE.RGFormat, THREE.UnsignedByteType);
  leaves.generateMipmaps = false;
  leaves.minFilter = THREE.LinearMipmapLinearFilter;
  leaves.magFilter = THREE.LinearFilter;
  leaves.wrapS = leaves.wrapT = THREE.ClampToEdgeWrapping;
  leaves.anisotropy = sharpness;
  leaves.unpackAlignment = 1; // a row of the smallest mipmaps is two bytes
  leaves.colorSpace = THREE.NoColorSpace;
  paint(painter && fineLeaves ? 'fine leaves' : 'leaves', levels => {
    leaves.image = { data: levels[0].data, width: levels[0].width, height: levels[0].height };
    leaves.mipmaps = levels.map(level => ({ ...level })); // (the levels are kept for whoever bakes by them)
    onCardOnly(leaves).needsUpdate = true;
  });
  return leaves;
}

/**
 * The page's barks: a texture array, a layer to each of `BARKS`, two bytes a texel (relief, tone), repeating both ways. Kept.
 * @returns {THREE.DataArrayTexture}
 */
export function barkTexture() {
  if (bark) return bark;
  const size = painter ? BARK_SIZE : BARK_SIZE_HERE,
    data = new Uint8Array(size * size * 2 * BARK_COUNT);
  bark = new THREE.DataArrayTexture(data, size, size, BARK_COUNT);
  bark.format = THREE.RGFormat;
  bark.type = THREE.UnsignedByteType;
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  bark.minFilter = THREE.LinearMipmapLinearFilter;
  bark.magFilter = THREE.LinearFilter;
  bark.generateMipmaps = true;
  bark.anisotropy = 4;
  bark.colorSpace = THREE.NoColorSpace;
  let left = BARK_COUNT;
  const lay = kind => pixels => {
    data.set(pixels, size * size * 2 * kind);
    if (--left) return;
    bark.needsUpdate = true;
    onCardOnly(bark, { isOwn: true });
  };
  for (let kind = 0; kind < BARK_COUNT; kind++) {
    if (painter) paint(kind, lay(kind));
    else lay(kind)(barkPixels(kind, size));
  }
  return bark;
}
