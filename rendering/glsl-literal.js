/**
 * Numbers written into GLSL source from a caller's options.
 * @module
 */

/**
 * A float literal: whole numbers gain `.0` (GLSL ES 1.0 has no implicit int-to-float conversion), others are written as
 * JavaScript writes them.
 * @param {number} value
 * @returns {string}
 */
export const glslFloat = value => (Number.isInteger(value) ? value.toFixed(1) : String(value));

/**
 * A `vec3(…)` literal of three numbers.
 * @param {ArrayLike<number>} value
 * @returns {string}
 */
export const glslVec3 = value => `vec3(${glslFloat(value[0])}, ${glslFloat(value[1])}, ${glslFloat(value[2])})`;
