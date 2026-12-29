/**
 * Numbers written into GLSL source from a caller's options.
 *
 * ```js
 * const glsl = `color *= ${glslFloat(2)} * ${glslVec3([1, 0.9, 0.8])};`;
 * ```
 *
 * @level matter
 * @need a number or a colour of mine written into a shader's text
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
 * A `vec3(…)` literal, GLSL's vector of three numbers.
 * @param {ArrayLike<number>} value
 * @returns {string}
 */
export const glslVec3 = value => `vec3(${glslFloat(value[0])}, ${glslFloat(value[1])}, ${glslFloat(value[2])})`;

/**
 * A colour in shader text (a `vec3`, its vector of three), told as numbers or as an expression of the shader's own.
 *
 * @param {number[] | string} value Three numbers, or GLSL that gives a `vec3`.
 * @returns {string} GLSL.
 */
export const vec3Expr = value => (typeof value === 'string' ? value : glslVec3(value));
