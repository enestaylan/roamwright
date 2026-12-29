/**
 * What the streets of a small place are made of: cobbles in rows, stones as they were found, trodden earth, and earth with the ruts of carts in it, for ribbons laid over the ground (`layRoads`).
 *
 * ```js
 * const { cobbles, earth } = createStreetSurfaces(); // each its material and its tone
 * ```
 *
 * @level matter
 * @need cobbles, field stones or a rutted earth track for a village's roads
 * @module
 */

import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createSurfaceTextures, fillPixels } from '../../math/textures/surface-textures.js';
import { createCartTrackMaterial } from './cart-track.js';
import { createPavedGroundMaterial } from './paved-ground.js';

// A strip lies on ground of nearly its own height: it is drawn a little nearer, and its edge fades.
const LAID_ON = { transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 };

const GRIT_SEED = 61;
// Pebbles and cracks for who stands on it, painted when a rutted street is first asked for.
function gritTexture() {
  const size = 128,
    grit = new THREE.DataTexture(
      fillPixels({ size, make: createSurfaceTextures({ noise: createNoise(GRIT_SEED), hash2: createHash(GRIT_SEED) }).roadGrit }),
      size,
      size,
    );
  grit.wrapS = grit.wrapT = THREE.RepeatWrapping;
  grit.minFilter = THREE.LinearMipmapLinearFilter;
  grit.magFilter = THREE.LinearFilter;
  grit.generateMipmaps = grit.needsUpdate = true;
  return grit;
}

/**
 * @param {object} [options] The colours, sRGB hex.
 * @param {number} [options.cobbles=0xa39a88] The soil between cobbles.
 * @param {number} [options.stones=0x958b7a] Stones of the field, and the soil between them.
 * @param {number} [options.earth=0x9c8a69] Trodden earth.
 * @param {number} [options.verge=0x74794c] The grass beside a street.
 * @returns {{ cobbles: { material: THREE.Material, tone: THREE.Color }, fieldstones: { material: THREE.Material, tone: THREE.Color }, earth: { material: THREE.Material, tone: THREE.Color },
 *   ruts: { material: THREE.Material, tone: THREE.Color }, verge: THREE.Color }}
 *   Each surface's material, with the colour of the soil it lies on, and the colour of the grass beside a street; `ruts` is made when it is first asked for.
 */
export function createStreetSurfaces({ cobbles = 0xa39a88, stones = 0x958b7a, earth = 0x9c8a69, verge = 0x74794c } = {}) {
  let rutted = null;
  const surface = (look, tone) => ({ material: Object.assign(createPavedGroundMaterial(look), LAID_ON), tone: new THREE.Color(tone) });
  return {
    cobbles: surface({ cobble: 0.2, earth: 0.35 }, cobbles),
    fieldstones: surface({ cobble: 0.27, rough: true, earth: 0.4 }, stones),
    earth: surface({ cobble: 0 }, earth),
    get ruts() {
      return (rutted ??= {
        material: Object.assign(createCartTrackMaterial({ grit: gritTexture() }), LAID_ON),
        tone: new THREE.Color(earth),
      });
    },
    verge: new THREE.Color(verge),
  };
}
