/**
 * What the streets of a small place are made of: cobbles in rows, stones as they were found, and trodden earth, for ribbons laid over the ground (`layRoads`).
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { createPavedGroundMaterial } from './paved-ground.js';

// A strip lies on ground of nearly its own height: it is drawn a little nearer, and its edge fades.
const LAID_ON = { transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 };

/**
 * @param {object} [options] The colours, sRGB hex.
 * @param {number} [options.cobbles=0xa39a88] The soil between cobbles.
 * @param {number} [options.stones=0x958b7a] Stones of the field, and the soil between them.
 * @param {number} [options.earth=0x9c8a69] Trodden earth.
 * @param {number} [options.verge=0x74794c] The grass beside a street.
 * @returns {{ cobbles: { material: THREE.Material, tone: THREE.Color }, fieldstones: { material: THREE.Material, tone: THREE.Color }, earth: { material: THREE.Material, tone: THREE.Color }, verge: THREE.Color }}
 *   Each surface's material, with the colour of the soil it lies on, and the colour of the grass beside a street.
 */
export function createStreetSurfaces({ cobbles = 0xa39a88, stones = 0x958b7a, earth = 0x9c8a69, verge = 0x74794c } = {}) {
  const surface = (look, tone) => ({ material: Object.assign(createPavedGroundMaterial(look), LAID_ON), tone: new THREE.Color(tone) });
  return {
    cobbles: surface({ cobble: 0.2, earth: 0.35 }, cobbles),
    fieldstones: surface({ cobble: 0.27, rough: true, earth: 0.4 }, stones),
    earth: surface({ cobble: 0 }, earth),
    verge: new THREE.Color(verge),
  };
}
