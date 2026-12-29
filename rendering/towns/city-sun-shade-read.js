/**
 * How the materials of a town read the wide shadow of its houses (`city-sun-shade.js`): beyond the sharp shadow round the visitor a tower's shadow goes on over streets, roofs and
 * the towers behind it.
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';

/**
 * The uniforms of the shadow, with no shadow in them.
 *
 * @param {THREE.Texture} empty Any texture, read by nobody until there is a shadow.
 * @returns {{ uShadeMap: object, uShadeAt: object, uShadeOn: object, uShadeSun: object }} `uShadeAt` leads from the world to the map; `uShadeOn`: the radius it covers, metres, 0 for none,
 *   and its centre's x and z; `uShadeSun`: the way to the light.
 */
export const sunShadeUniforms = empty => ({
  uShadeMap: { value: empty },
  uShadeAt: { value: new THREE.Matrix4() },
  uShadeOn: { value: new THREE.Vector4(0, 0, 0, 0) },
  uShadeSun: { value: new THREE.Vector3(0, 1, 0) },
});

/**
 * What a shader declares to read it: `townShade(place, way)` gives the share of the sun that reaches a place, 0 to 1, for a surface that looks that way; 1 near the visitor, whose
 * shadow is the world's own.
 */
export const sunShadeRead = /* glsl */ `
uniform vec3 uUnglow;
uniform highp sampler2D uShadeMap; uniform mat4 uShadeAt; uniform vec4 uShadeOn; uniform vec3 uShadeSun;
float shadeTexel(ivec2 at, float deep) { return step(deep, texelFetch(uShadeMap, clamp(at, ivec2(0), textureSize(uShadeMap, 0) - 1), 0).r); }
float townShade(vec3 place, vec3 way) {
  if (uShadeOn.x <= 0.0 || dot(way, uShadeSun) <= 0.0) return 1.0; // what looks away from the sun has none to lose
  vec2 off = place.xz - cameraPosition.xz; float away = dot(off, off);
  if (away < uShadeOn.w * uShadeOn.w * 0.49) return 1.0;
  float from = length(place.xz - uShadeOn.yz), here = (1.0 - smoothstep(0.86, 1.0, from / uShadeOn.x)) * smoothstep(uShadeOn.w * 0.7, uShadeOn.w * 0.95, sqrt(away));
  if (here <= 0.0) return 1.0;
  vec3 at = (uShadeAt * vec4(place + way * 1.6 + uShadeSun * 1.2, 1.0)).xyz;
  vec2 spot = at.xy * vec2(textureSize(uShadeMap, 0)) - 0.5, part = fract(spot); ivec2 low = ivec2(floor(spot));
  float lit = mix(mix(shadeTexel(low, at.z), shadeTexel(low + ivec2(1, 0), at.z), part.x), mix(shadeTexel(low + ivec2(0, 1), at.z), shadeTexel(low + ivec2(1, 1), at.z), part.x), part.y);
  return mix(1.0, lit, here);
}
// what looks towards a low sun keeps the glow of the sky there, what looks away loses it
vec3 unglow(vec3 way) { if (uUnglow.x == 1.0) return uUnglow; float to = max(0.0, dot(way.xz, normalize(uShadeSun.xz + vec2(1e-5)))); return mix(uUnglow, vec3(1.0), to * to); }
`;

/**
 * The statement that lays it on what the lights gave.
 *
 * @param {string} place GLSL of the place in the world. @param {string} way GLSL of the way the surface looks.
 * @returns {string} GLSL for after `lights_fragment_end`.
 */
export const layTownShade = (place, way) =>
  `{ float townLit = townShade(${place}, ${way}); reflectedLight.directDiffuse *= townLit; reflectedLight.directSpecular *= townLit; }`;
