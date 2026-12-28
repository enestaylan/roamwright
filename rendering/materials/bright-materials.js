/**
 * Three plain materials: one for what is dull, as hide, cloth and earth; one that takes the light as metal, polished stone or something wet does, by the name of its look, and one that no
 * light changes, for coals, a light in ice, or a shadow that goes by itself. All take the colours of the builders' corners.
 *
 * ```js
 * import { createMatteMaterial, createShinyMaterial, createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';
 *
 * const coins = createShinyMaterial('struck'),
 *   embers = createUnlitMaterial(),
 *   rats = createMatteMaterial(), // the cheapest that takes the light
 *   shadow = createUnlitMaterial({ opacity: 0.24 }),
 *   threads = createUnlitMaterial({ color: 0xdde6f6, opacity: 0.4, both: true });
 * ```
 *
 * @level part
 * @need fur, sacks, earth, coins, blades, crowns, polished stone, obsidian, coals
 * @module
 */
import { DoubleSide, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';

/** How much of a metal each look is, and how rough: struck coin, a blade in use, hammered iron left in the weather, polished stone, what is wet, water
 * that stands still, blown glass, black glass
 * as a volcano leaves it, and lacquered wood, as a coach's body. */
export const LOOKS = Object.freeze({
  struck: { metalness: 0.72, roughness: 0.36 },
  blade: { metalness: 0.25, roughness: 0.45 },
  iron: { metalness: 0.35, roughness: 0.62 },
  polished: { metalness: 0.21, roughness: 0.18 },
  wet: { metalness: 0.52, roughness: 0.2 },
  still: { metalness: 0, roughness: 0.12 },
  glass: { metalness: 0.08, roughness: 0.1 },
  obsidian: { metalness: 0.38, roughness: 0.23 },
  ice: { metalness: 0, roughness: 0.5 },
  lacquer: { metalness: 0.05, roughness: 0.45 },
});

/**
 * Makes one that is dull: it takes the light and gives none of it back as a gleam, the cheapest to draw of all that do.
 * @param {object} [o]
 * @param {number} [o.color] sRGB, for a mesh with no colours at its corners; they are read, if it is not said.
 * @param {number} [o.opacity=1] Under 1 what is behind it is seen through it.
 * @param {boolean} [o.both=false] Seen from both sides, as cloth is.
 * @returns {MeshLambertMaterial}
 */
export function createMatteMaterial({ color, opacity = 1, both = false } = {}) {
  const own = color === undefined ? { vertexColors: true } : { color };
  if (opacity < 1) Object.assign(own, { opacity, transparent: true });
  if (both) own.side = DoubleSide;
  return new MeshLambertMaterial(own);
}

/**
 * Makes one that shines.
 * @param {string} [look='struck'] One of {@link LOOKS}.
 * @param {object} [o]
 * @param {number} [o.color] sRGB, for a mesh with no colours at its corners; they are read, if it is not said.
 * @param {number} [o.glow] sRGB: what little light it gives back in the dark.
 * @param {number} [o.shines=1] How many times that; over 1 for what is lit from within, as the horn of a lantern.
 * @param {number} [o.opacity=1] Under 1 what is behind it is seen through it, as through a phial.
 * @param {boolean} [o.beaten=false] Flat facets seen from both sides, as beaten sheet metal is.
 * @returns {MeshStandardMaterial}
 */
export function createShinyMaterial(look = 'struck', { color, glow, shines = 1, opacity = 1, beaten = false } = {}) {
  if (!Object.hasOwn(LOOKS, look)) throw new Error(`No look "${look}". Did you mean "${nearestWord(look, Object.keys(LOOKS))}"?`);
  const own = color === undefined ? { vertexColors: true } : { color };
  if (glow !== undefined) Object.assign(own, { emissive: glow, emissiveIntensity: shines });
  if (opacity < 1) Object.assign(own, { opacity, transparent: true });
  if (beaten) Object.assign(own, { side: DoubleSide, flatShading: true });
  return new MeshStandardMaterial({ ...LOOKS[look], ...own });
}

/**
 * Makes one that no light changes.
 * @param {object} [o]
 * @param {number} [o.color] sRGB, for a mesh with no colours at its corners; they are read, if it is not said.
 * @param {number} [o.opacity] Under 1 it lets through what is behind it, and writes no depth. Nought too, for what fades in.
 * @param {boolean} [o.fog=true] Whether fog takes it.
 * @param {boolean} [o.both=false] Seen from both sides, as a thread, a web or a pane is.
 * @param {number} [o.gain=1] How many times its colour it shines; over 1 it blooms, as a flame behind glass does.
 * @returns {MeshBasicMaterial}
 */
export function createUnlitMaterial({ color, opacity = 1, fog = true, both = false, gain = 1 } = {}) {
  const own = { fog, ...(both && { side: DoubleSide }), ...(color === undefined ? { vertexColors: true } : { color }) };
  const material = new MeshBasicMaterial(opacity < 1 ? { ...own, opacity, transparent: true, depthWrite: false } : own);
  material.color.multiplyScalar(gain);
  return material;
}
