/**
 * Soft shadow edges without grain: every pixel reads the shadow map in the same pattern.
 *
 * ```js
 * const chunk = steadyShadowFilter(THREE.ShaderChunk.shadowmap_pars_fragment);
 * ```
 *
 * @level matter
 * @need soft shadows without grain
 * @module
 */

// Three.js turns its five taps by a noise of the pixel's place on the screen. The noise is the same in every frame, so it stays in the
// picture, as a checker of single pixels along every soft edge.

const SUN_BLOCK = /if \( frustumTest \) \{[\s\S]*?\n\s*\}\s*(?=return mix\( 1\.0, shadow, shadowIntensity \);)/;
const POINT_TURN = /float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;/;

// A tent four texels wide, from four taps set between texels so that the sampler's own blending weighs all sixteen: on each axis
// the taps' weights are 3 - 2s and 1 + 2s, s being how far past a texel's middle the point lies, and the four products add up to 16.
const TENT = /* glsl */ `if ( frustumTest ) {
  vec2 tentAt = shadowCoord.xy * shadowMapSize + 0.5;
  vec2 tentBase = floor( tentAt );
  vec2 s = tentAt - tentBase;
  vec2 w0 = 3.0 - 2.0 * s;
  vec2 w1 = 1.0 + 2.0 * s;
  vec2 p0 = ( tentBase - 1.5 + ( 2.0 - s ) / w0 ) / shadowMapSize;
  vec2 p1 = ( tentBase + 0.5 + s / w1 ) / shadowMapSize;
  shadow = (
    w0.x * w0.y * texture( shadowMap, vec3( p0, shadowCoord.z ) ) +
    w1.x * w0.y * texture( shadowMap, vec3( p1.x, p0.y, shadowCoord.z ) ) +
    w0.x * w1.y * texture( shadowMap, vec3( p0.x, p1.y, shadowCoord.z ) ) +
    w1.x * w1.y * texture( shadowMap, vec3( p1, shadowCoord.z ) )
  ) * 0.0625;
}
`;

/**
 * Three.js's filtered shadow reads (`PCFShadowMap`) with a fixed pattern in place of one turned by noise at every pixel. Directional
 * and spot lights read a smooth tent four texels wide with four taps; `shadow.radius` no longer widens it, a coarser map does.
 * Point lights keep their five taps and their radius, all turned alike.
 *
 * @param {string} glsl The `shadowmap_pars_fragment` chunk.
 * @returns {string} The chunk with steady reads.
 */
export function steadyShadowFilter(glsl) {
  if (!SUN_BLOCK.test(glsl) || !POINT_TURN.test(glsl.slice(glsl.indexOf('float getPointShadow('))))
    throw new Error('shadow-filter: Three.js shadow chunk not as expected');
  const point = glsl.indexOf('float getPointShadow(');
  return glsl.slice(0, point).replace(SUN_BLOCK, TENT) + glsl.slice(point).replace(POINT_TURN, 'const float phi = 0.0;');
}

/**
 * Replaces the filtered read of directional and spot lights by other statements, whether or not it is steady already.
 *
 * @param {string} glsl The `shadowmap_pars_fragment` chunk.
 * @param {string} block Statements that set `shadow` from `shadowMap` and `shadowCoord`.
 * @returns {string} The chunk with that read in place.
 */
export const withShadowRead = (glsl, block) => glsl.replace(SUN_BLOCK, block);
