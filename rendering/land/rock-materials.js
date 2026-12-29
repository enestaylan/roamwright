/**
 * Specialized rock and mineral materials for subterranean and geological sets.
 *
 * ```js
 * const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), createCrystalMaterial());
 * const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 1), createWetStoneMaterial());
 * ```
 *
 * @level matter
 * @need rock that glitters: crystal, dark volcanic glass, wet stone in a cave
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

/**
 * Volcanic glass that one sees into: dark, polished and half clear, so that what stands in it or behind it shows as a shape. Drawn after what is
 * solid, and it hides nothing in the depth.
 *
 * @param {object} [options]
 * @param {number} [options.color=0xffffff] - What its vertices' colours are darkened by, sRGB hex.
 * @param {number} [options.opacity=0.58] - How much of what is behind it it hides.
 * @param {number} [options.roughness=0.14] - Under 0.1 it mirrors what stands before it.
 * @param {THREE.Texture | null} [options.around=null] - What it mirrors, if not the scene's own surroundings, and `shine` how strongly.
 * @param {number} [options.shine=1]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createDarkGlassMaterial({ color = 0xffffff, opacity = 0.58, roughness = 0.14, around = null, shine = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    ...{ color, vertexColors: true, transparent: true, opacity, roughness, depthWrite: false },
    ...{ envMap: around, envMapIntensity: shine },
  });
}

/**
 * Stones that a wash has just left: their own colours, dark and with a gleam on them.
 *
 * @param {object} [options]
 * @param {number} [options.roughness=0.44] - How wet they are: 0.3 under the wash, 0.9 dry.
 * @returns {THREE.MeshStandardMaterial}
 */
export const createWetStoneMaterial = ({ roughness = 0.44 } = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0.04 });
