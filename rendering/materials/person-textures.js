/**
 * The images every person's skin is drawn with (math/people/skin-textures.js), made once for the page and shared: by an application's
 * workers where it offers them (`paintPersonTexturesBy`), else here on first use.
 *
 * ```js
 * paintPersonTexturesBy(what => pool.run('skin texture', what)); // or leave it out, and the page paints them
 * await personTexturesPainted();
 * ```
 *
 * @level matter
 * @need the grain and the marks of skin, one image for everybody
 * @module
 */
import * as THREE from 'three';
import { onCardOnly } from '../gpu/textures.js';
import { MARKS } from '../../geometry/people/face-marks.js';
import { CHARTS, GRAIN, skinPixels } from '../../math/people/skin-textures.js';

const FINE = 8; // samples along a slanting view, up close

let grain = null,
  chart = null,
  painter = null;
const painting = [];

/**
 * Has the skins' pixels painted off the page, which they would hold up for a third of a second: call it before the first person's
 * material is made, and draw no person before `personTexturesPainted()` is kept.
 * @param {((what: 'grain' | 'chart') => Promise<Uint8Array>) | null} request - Runs `skinPixels(what)` (math/people/skin-textures.js) on a
 *   worker; null to paint here.
 */
function paintPersonTexturesBy(request) {
  painter = request;
}
/** Kept when both images, if asked for so far, have their pixels. */
const personTexturesPainted = () => Promise.all(painting);

// One of the two images, empty until its pixels come: from the application's worker, or from here where there is none or it fails.
function skinTexture(what, across, up, wrap) {
  const texture = new THREE.DataTexture(null, across, up, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = wrap;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = FINE;
  texture.colorSpace = THREE.NoColorSpace;
  const fill = pixels => {
    texture.image.data = pixels;
    onCardOnly(texture).needsUpdate = true;
  };
  if (painter) painting.push(painter(what).then(fill, () => fill(skinPixels(what))));
  else fill(skinPixels(what));
  return texture;
}
/**
 * A small repeating texture of pores and fine lines, made once and laid close over every skin.
 *
 * @returns {THREE.DataTexture} Do not dispose of it.
 */
function skinGrainTexture() {
  return (grain ??= skinTexture('grain', GRAIN.size, GRAIN.size, THREE.RepeatWrapping));
}
/**
 * The texture that says where a face and a hand have their lines and creases, and a hand its nails (`math/people/skin-textures.js`,
 * `math/people/hand-chart.js`), made once and shared by everybody.
 *
 * @returns {THREE.DataTexture} Do not dispose of it.
 */
function faceChartTexture() {
  return (chart ??= skinTexture('chart', CHARTS.across, CHARTS.up, THREE.ClampToEdgeWrapping));
}

/**
 * The image of what is drawn on one face (geometry/people/face-marks.js), let go by whoever holds it.
 *
 * @param {Uint8Array} data Two bytes to a texel, as `geometry/people/face-marks.js` draws them.
 * @returns {THREE.DataTexture} The image.
 */
function marksTexture(data) {
  const texture = new THREE.DataTexture(data, MARKS.across, MARKS.up, THREE.RGFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = FINE;
  texture.needsUpdate = true;
  return texture;
}

export { faceChartTexture, marksTexture, paintPersonTexturesBy, personTexturesPainted, skinGrainTexture };
