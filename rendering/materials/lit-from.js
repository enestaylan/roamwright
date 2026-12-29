/**
 * From where a surface is lit at all, as the cosine between its normal and the way to the light. A plain surface turned away from
 * a light takes none of it, so its shadow there is never read (far-shadow.js, local-lights.js). Skin, hair and nap carry light past
 * that edge: one that does says how far by its own `#define LIT_FROM`, or it would be lit there through whatever stands in the way,
 * a bright line along the edge of the light on a face in shade.
 *
 * ```js
 * const chunk = litFrom('float lit = step(LIT_FROM, cosine);');
 * ```
 *
 * @level matter
 * @need skin that takes light past the edge where a wall would be dark
 * @module
 */
const PLAIN = '#ifndef LIT_FROM\n#define LIT_FROM 0.0\n#endif\n';

/**
 * @param {string} chunk - GLSL of the lights' loops that reads LIT_FROM.
 * @returns {string} The same, with a plain surface's value where the material gives none; once, however often it is asked.
 */
const litFrom = chunk => (chunk.startsWith(PLAIN) ? chunk : PLAIN + chunk);

export { litFrom };
