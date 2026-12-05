/**
 * Specialized rock and mineral materials for subterranean and geological sets.
 * @module
 */

import * as THREE from 'three';

/**
 * Create a glossy, flat-shaded, softly self-lit `MeshStandardMaterial` for faceted cavern crystals.
 *
 * @param {object} [options]
 * @param {number} [options.roughness=0.12] - Surface roughness.
 * @param {number} [options.metalness=0] - Metallic factor.
 * @param {number} [options.emissive=0x2a2838] - Faint inner mineral glow sRGB hex colour.
 * @param {boolean} [options.flatShading=true] - Keep crystal facets crisp.
 * @param {boolean} [options.vertexColors=true] - Read per-prism tints from vertex colours.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createCrystalMaterial({
  roughness = 0.12,
  metalness = 0,
  emissive = 0x2a2838,
  flatShading = true,
  vertexColors = true,
} = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors, roughness, metalness, emissive, flatShading });
}
