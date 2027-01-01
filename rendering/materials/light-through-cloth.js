/**
 * The light under a stretched cloth, a tent, an awning or a stadium's skin: the cloth takes in what falls on it from every side and gives it off below, evenly and in its own colour. So the
 * shade under it is neither the blue of a clear sky on what looks up nor the brown of the ground on what looks down.
 *
 * ```js
 * import { throughCloth } from 'roamwright/rendering/materials/light-through-cloth.js';
 *
 * const statement = `reflectedLight.indirectDiffuse *= ${throughCloth([0.9, 0.8, 0.66])};`; // after `#include <lights_fragment_end>` of a standard material
 * ```
 *
 * @level matter
 * @need things under an awning, a tent or a membrane roof that are not to look blue
 * @module
 */
import { glslVec3 } from '../gpu/glsl-literal.js';

/**
 * @param {readonly number[]} cloth Red, green and blue, linear: how much of the light in the open reaches what is under it.
 * @returns {string} A shader's `vec3`: what the light of the sky at a point, `irradiance` of a standard material, is multiplied by to be the cloth's instead.
 */
export const throughCloth = cloth =>
  `(${glslVec3(cloth)} * dot(irradiance + iblIrradiance, vec3(0.2126, 0.7152, 0.0722)) / max(irradiance + iblIrradiance, vec3(0.0001)))`;
