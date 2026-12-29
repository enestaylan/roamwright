/**
 * Turf, soil and rock drawn in the colours their vertices carry, with a grain of their own near by.
 *
 * ```js
 * const ground = new THREE.Mesh(geometry, createOpenGroundMaterial());
 * ```
 *
 * @level matter
 * @need open ground in the colours I gave its points, with a little grain
 * @module
 */

import * as THREE from 'three';
import { createLandMaterial } from './land-material.js';
import { landscapeGrainGLSL } from './landscape-grain.js';
import { defaultGrainTexture } from './paved-ground.js';

/**
 * A plain material for open ground in its vertices' colours, with grain of its own near by: crumbs, stalks and the unevenness of turf,
 * none of it repeating as seen from above, and fading into the plain colour where it would only shimmer.
 * @param {object} [options]
 * @param {number} [options.strength=0.8] - How strongly the grain shows, 0 to 1.
 * @param {number} [options.relief=0.05] - How high it stands, metres.
 * @param {THREE.Texture} [options.grain] - Its texture; the engine's own (`defaultGrainTexture`) if not given.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createOpenGroundMaterial({ strength = 0.8, relief = 0.05, grain = defaultGrainTexture() } = {}) {
  return createLandMaterial({
    parameters: { vertexColors: true, roughness: 0.96 },
    uniforms: [{ uGrain: { value: grain }, uGrainShape: { value: new THREE.Vector2(strength, relief) } }],
    vertex: {
      common: '#include <common>\nvarying vec3 vGround;',
      begin_vertex: '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;',
    },
    fragment: {
      common: `#include <common>\n${landscapeGrainGLSL}\nvarying vec3 vGround; uniform sampler2D uGrain; uniform vec2 uGrainShape; float grainHeight = 0.0;`,
      color_fragment: `#include <color_fragment>
{
  vec3 fineGrain, middleGrain;
  vec3 grained = landscapeGrain(uGrain, vGround.xz, fineGrain, middleGrain);
  float nearBy = 1.0 - smoothstep(30.0, 260.0, length(vViewPosition));
  diffuseColor.rgb *= mix(vec3(1.0), grained, uGrainShape.x * (0.45 + 0.55 * nearBy));
  grainHeight = (fineGrain.r * 0.65 + middleGrain.r * 0.35) * uGrainShape.y * nearBy;
}`,
      normal_fragment_maps: `#include <normal_fragment_maps>
{
  vec3 alongX = dFdx(-vViewPosition), alongY = dFdy(-vViewPosition);
  vec3 r1 = cross(alongY, normal), r2 = cross(normal, alongX);
  float det = dot(alongX, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(grainHeight) * r1 + dFdy(grainHeight) * r2));
}`,
    },
    cacheKey: 'open-ground',
  });
}
