/**
 * The soft noise that mist, water and torn air are drawn with, in GLSL: cheap, unseeded and smooth, for what only drifts and stands nowhere.
 * What must lie where the page put it takes `worldNoiseGLSL` instead.
 *
 * ```js
 * material.onBeforeCompile = shader => {
 *   shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + driftNoiseGLSL);
 * };
 * ```
 *
 * @level matter
 * @need mist, smoke or water that drifts, in a shader of my own
 * @module
 */

/** GLSL: `hash2(p)`, `noise2(p)` (0 to 1, a cell to each unit) and `fbm2(p)`, four layers of it (0 to 0.94). */
export const driftNoiseGLSL = /* glsl */ `
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.0), f.x), f.y);
}
float fbm2(vec2 p) {
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise2(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    weight *= 0.5;
  }
  return sum;
}`;
