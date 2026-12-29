/**
 * Old window glass: small panes in lead, each a little uneven.
 *
 * ```js
 * material.onBeforeCompile = shader => {
 *   shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + quarryGlass);
 * };
 * ```
 *
 * @level matter
 * @need old windows of small panes in lead
 * @module
 */

/** Fragment shading for small hand-cut quarries in weathered lead, in metres on an opaque glass face. */
export const quarryGlass = /* glsl */ `
  vec2 field = glassFace * vec2(3.45, 3.05);
  field.y += 0.10 * sin(field.x * 0.56 + field.y * 0.73) + 0.08 * sin(field.x * 0.33 - field.y * 1.47);
  float course = floor(field.y);
  field.x += 0.48 * mod(course, 2.0) + 0.14 * sin(course * 2.6) + 0.13 * sin(field.x * 1.2 + field.y);
  vec2 cell = floor(field);
  vec2 local = fract(field);
  vec2 edge = min(local, 1.0 - local);
  vec2 pixel = max(vec2(0.001), fwidth(glassFace) * vec2(3.45, 3.05));
  vec2 seams = 1.0 - smoothstep(vec2(0.018) - pixel, vec2(0.018) + pixel, edge);
  float lead = max(seams.x, seams.y) * (1.0 - smoothstep(0.12, 0.55, max(pixel.x, pixel.y)));
  float seed = fract(sin(dot(cell, vec2(31.71, 77.53))) * 4375.9);
  float waviness = sin(field.y * 4.5 + 1.8 * sin(field.x * 2.2 + seed)) + 0.55 * sin(field.x * 5.2 + field.y * 1.4);
  float veil = 0.5 + 0.5 * sin(glassFace.y * 2.1 + 2.6 * sin(glassFace.x * 1.7) + waviness * 0.32);
  float trail = 0.5 + 0.5 * sin(glassFace.x * 8.0 + 0.9 * sin(glassFace.y * 2.8) + 0.4 * waviness);
  vec3 mineral = 0.5 + 0.5 * cos(vec3(0.0,2.1,4.2) + veil * 5.4 + trail * 1.6 + edgeOn * 2.6);
  totalEmissiveRadiance *= (0.71 + 0.14 * seed + 0.17 * veil + 0.045 * waviness);
  totalEmissiveRadiance *= vec3(0.91) + mineral * (0.11 + 0.28 * pow(trail, 5.0) + 0.09 * edgeOn);
  totalEmissiveRadiance = mix(totalEmissiveRadiance, paneTone * (vec3(0.09) + 0.22 * uSky * (1.0-uNight)), lead * 0.91);
`;
