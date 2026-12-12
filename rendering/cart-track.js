/**
 * A rutted cart track: packed earth with a wandering edge, two wheel ruts that drift across the way as a pair, grass on the
 * crown between them, and puddles lying in the ruts after rain.
 * @module
 */

import * as THREE from 'three';
import { glslFloat } from './glsl-literal.js';

const TRACK_COMMON = `/* glsl */ varying vec4 vRoad; varying vec3 vRW; float gPud = 0.0;
  float rh(vec2 samplePosition){ vec3 mixed = fract(vec3(samplePosition.xyx) * .1031); mixed += dot(mixed, mixed.yzx + 33.33); return fract((mixed.x + mixed.y) * mixed.z); }
  float rn(vec2 samplePosition){ vec2 cell = floor(samplePosition), blend = fract(samplePosition); blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(rh(cell), rh(cell + vec2(1, 0)), blend.x), mix(rh(cell + vec2(0, 1)), rh(cell + vec2(1, 1)), blend.x), blend.y); }
  varying vec3 vVerge; uniform sampler2D uGrit; uniform float uRoadDamp;`;
const trackSurface = ({ gauge, gaugeSpread, rutWidth, rutDepth }) => `/* glsl */
  float x = vRoad.x, s = vRoad.y, hw = vRoad.z, vd = length(vViewPosition);
  float fine = smoothstep(160.0, 45.0, vd), near = smoothstep(70.0, 6.0, vd);      // fine grain fades out before it can shimmer
  vec2 rwDx = dFdx(vRW.xz), rwDy = dFdy(vRW.xz);
  float nw = fine > 0.0 ? mix(0.5, rn(vRW.xz * 1.9), fine) : 0.5, nb = rn(vRW.xz * 0.37), ns = rn(vRW.xz * 0.11 + 7.0);
  float side = x > 0.0 ? 3.1 : 9.4;                                                                          // each edge meanders on its own
  float edge = hw + (rn(vec2(s * 0.018, side + 1.0)) - 0.5) * 1.4 + (rn(vec2(s * 0.06, side)) - 0.5) * 1.2 + (rn(vec2(s * 0.24, side + 2.0)) - 0.5) * 0.5 + (fine > 0.0 ? (rn(vec2(s * 0.9, side + 4.0)) - 0.5) * 0.3 * fine : 0.0) - abs(x);   // metres inside the travelled edge
  float drift = (rn(vec2(s * 0.02, 1.3)) - 0.5) * 1.3 + (rn(vec2(s * 0.09, 2.3)) - 0.5) * 0.3, gauge = ${glslFloat(gauge)} + (rn(vec2(s * 0.05, 5.1)) - 0.5) * ${glslFloat(gaugeSpread)};   // the ruts wander as a pair
  float c = x - drift, r1 = c - gauge, r2 = c + gauge, rw = ${glslFloat(rutWidth[0])} + ${glslFloat(rutWidth[1])} * ns, deep = ${glslFloat(rutDepth[0])} + ${glslFloat(rutDepth[1])} * rn(vec2(s * 0.07, 6.6));
  float rut = (exp(-r1 * r1 / rw) + exp(-r2 * r2 / rw)) * smoothstep(-0.3, 0.6, edge);
  float crown = (1.0 - smoothstep(gauge * 0.3, gauge * 0.72, abs(c))) * vRoad.w;
  float grass = clamp(crown * smoothstep(0.38, 0.66, nb * 0.75 + nw * 0.25) + (1.0 - smoothstep(-0.2, 0.9, edge)) * smoothstep(0.42, 0.68, nb) * 0.7, 0.0, 1.0);
  gPud = uRoadDamp > 0.08 ? smoothstep(0.08, 0.45, uRoadDamp) * smoothstep(0.35, 0.8, rut) * smoothstep(0.7, 0.76, rn(vec2(s * 0.16, c * 0.6 + 4.0)) * 0.75 + ns * 0.25) * (1.0 - grass) : 0.0;   // water lies in the deeper stretches of rut
  float worn = smoothstep(-0.2, 0.9, edge);                                                                  // the travelled way, packed and dry, against its damp margin
  float grit = 1.0;
  if (near > 0.0) {                                                                                          // grit, pebbles and dried cracks, at walking distance
    vec3 g1 = textureGrad(uGrit, vRW.xz * 0.45, rwDx * 0.45, rwDy * 0.45).rgb, g2 = textureGrad(uGrit, vRW.xz * 0.13 + 0.37, rwDx * 0.13, rwDy * 0.13).rgb;
    grit = mix(1.0, (0.72 + 0.56 * g1.r) * (0.86 + 0.28 * g2.r) * (1.0 + 0.28 * g1.g * g2.r * worn) * (1.0 - 0.22 * g1.b * worn * (1.0 - min(rut, 1.0))), near);
  }
  vec3 soil = diffuseColor.rgb * grit * (0.86 + 0.28 * ns) * (0.9 + 0.2 * nw) * mix(0.72, 1.06, worn) * (1.0 - deep * min(rut, 1.0));   // ruts are compacted, wetter and shadowed
  diffuseColor.rgb = mix(soil, vVerge * (0.8 + 0.4 * nw), grass) * (1.0 - 0.45 * gPud);
  diffuseColor.a *= smoothstep(-0.9, 0.5, edge + (nw - 0.5) * 0.8);`;
const TRACK_SHEEN = `/* glsl */
  #if NUM_HEMI_LIGHTS > 0
  if (gPud > 0.0) { float fr = 0.04 + 0.96 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0); outgoingLight += gPud * fr * hemisphereLights[0].skyColor * 0.6; }
  #endif
  #include <opaque_fragment>`;

/**
 * How a cart track's wheels have worn it. Metres.
 * @typedef {object} CartTrackRuts
 * @property {number} gauge - Half the distance between the two ruts, on average.
 * @property {number} gaugeSpread - How much that half distance wanders along the track.
 * @property {[number, number]} rutWidth - A rut's width figure (its spread squared, roughly), least and the most added to it.
 * @property {[number, number]} rutDepth - How much a rut darkens the earth (0 to 1), least and the most added to it.
 */
/** The default {@link CartTrackRuts}: the ruts of a farm cart's wheels, about 1.6 m apart. */
export const CART_TRACK_RUTS = Object.freeze({ gauge: 0.78, gaugeSpread: 0.14, rutWidth: [0.08, 0.08], rutDepth: [0.18, 0.3] });

/**
 * The material of a cart track drawn on a ribbon of geometry that carries, besides positions and colours (the soil's colour,
 * with alpha), two attributes: `road` (metres across the track from its middle, metres along it, its half width, how much
 * grass grows on its crown 0 to 1) and `verge` (the colour of the grass beside it).
 * @param {object} options
 * @param {THREE.Texture} options.grit - A tiling data texture of grit, pebbles and cracks (R, G and B used apart).
 * @param {{ value: number }} [options.dampness] - A uniform of how wet the ground is (0 to 1): puddles fill the ruts above 0.08.
 * @param {Partial<CartTrackRuts>} [options.ruts] - The ruts' gauge, width and depth ({@link CART_TRACK_RUTS}).
 * @returns {THREE.MeshStandardMaterial}
 */
export function createCartTrackMaterial({ grit, dampness = { value: 0 }, ruts = {} }) {
  const surface = trackSurface({ ...CART_TRACK_RUTS, ...ruts });
  const material = new THREE.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrit = { value: grit };
    shader.uniforms.uRoadDamp = dampness;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 road; attribute vec3 verge; varying vec4 vRoad; varying vec3 vRW, vVerge;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRoad = road; vVerge = verge; vRW = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TRACK_COMMON)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + surface)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.08, gPud);')
      .replace('#include <opaque_fragment>', TRACK_SHEEN);
  };
  const key = `cart-track ${JSON.stringify(ruts)}`;
  material.customProgramCacheKey = () => key;
  return material;
}
