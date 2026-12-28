/**
 * How a surface reads the light that screens throw (`screen-light.js` reckons it): the uniforms it needs, dark until there are screens, and the
 * shader's function that looks the light up by place and by the way a surface looks.
 *
 * ```js
 * import { screenLightRead, screenLightUniforms } from 'roamwright/rendering/light/screen-light-read.js';
 *
 * const uniforms = screenLightUniforms(); // shared with `createScreenLight`
 * const fragment = `${screenLightRead}
 *   vec3 lit(vec3 colour, vec3 at, vec3 way) { return colour * screenLightAt(at, way); }`;
 * ```
 *
 * @level matter
 * @need a material of one's own under the light of screens
 * @module
 */

import * as THREE from 'three';

/** The heights at which the light is known: how many, and how many metres from the first to the second; each further step is twice as long. */
export const SCREEN_LIGHT_HEIGHTS = Object.freeze({ layers: 5, base: 3 });
const { layers: LAYERS, base: BASE } = SCREEN_LIGHT_HEIGHTS;

/** What `screenLightAt` reads, dark until a {@link rendering/light/screen-light!createScreenLight | createScreenLight} fills it. */
export function screenLightUniforms() {
  const dark = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  dark.needsUpdate = true;
  return {
    uScreenLight: { value: dark },
    uScreenLightRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uScreenLightGrid: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
}

/** The declarations with `vec3 screenLightAt(vec3 at, vec3 way)`: the light that falls at a place of the world on a face turned that way, as a
 * share of what a white wall would throw back; without screens it costs one comparison. */
export const screenLightRead = /* glsl */ `
#ifndef SCREEN_LIGHT_READ
#define SCREEN_LIGHT_READ
uniform sampler2D uScreenLight; uniform highp vec4 uScreenLightRect, uScreenLightGrid;
vec3 screenLightAt(vec3 at, vec3 way) {
  if (uScreenLightGrid.w <= 0.0) return vec3(0.0);
  vec2 p = (at.xz - uScreenLightRect.xy) * uScreenLightRect.zw, edge = smoothstep(0.0, 0.04, p) * smoothstep(1.0, 0.96, p);
  if (edge.x * edge.y <= 0.0) return vec3(0.0);
  p = clamp(p, uScreenLightGrid.xy, 1.0 - uScreenLightGrid.xy);
  float layer = clamp(log2(1.0 + max(at.y - uScreenLightGrid.z, 0.0) / ${BASE.toFixed(1)}), 0.0, ${(LAYERS - 1).toFixed(1)} - 0.001), low = floor(layer), up = layer - low;
  vec4 turned = vec4(way, 1.0); vec3 shone;
  for (int i = 0; i < 3; i++) {
    float x = (float(i) + p.x) / 3.0;
    shone[i] = dot(mix(textureLod(uScreenLight, vec2(x, (low + p.y) / ${LAYERS}.0), 0.0), textureLod(uScreenLight, vec2(x, (low + 1.0 + p.y) / ${LAYERS}.0), 0.0), up), turned);
  }
  return max(shone, 0.0) * edge.x * edge.y * uScreenLightGrid.w;
}
#endif
`;
