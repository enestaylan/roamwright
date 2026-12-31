/**
 * Haze that lies in the low ground and thins with height, takes the sun's colour towards the sun and closes over the rim of the land.
 * It takes the place of the fog of Three.js in every material.
 *
 * ```js
 * const haze = installHeightHaze(); // before any material with fog is compiled
 * ```
 *
 * @level world
 * @need haze in the low ground and over the rim of the land
 * @module
 */

import * as THREE from 'three';
import { ATMOSPHERE_GLSL } from './atmosphere.js';

let active = false;
/** The shares of the far plane's distance between which the world fades into the haze before the plane cuts it (`setClip`). */
export const CLIP_FADE = Object.freeze([0.78, 0.97]);
const NO_CLIP = 1e9; // metres: further than anything is drawn
// How much darker than the open air the underside of a closed sky is, and the heights over the horizon (sines) between which
// the clouds come in: as the sky draws them (sky.js).
const CLOUD_DARK = 0.45,
  CLOUD_FROM = 0.04,
  CLOUD_WHOLE = 0.2;
/**
 * Install before compiling fog-enabled materials. Fog uniforms share one typed array per Three.js runtime.
 *
 * @param {object} [options]
 * @param {number} [options.sunLobe=6] How narrow the bright haze about the sun is; more is narrower.
 * @param {number} [options.rimStart=0.62] The share of the way to the land's rim at which the haze begins to thicken.
 * @param {number} [options.rimGain=12] How much thicker it gets past the rim.
 * @param {number} [options.rimEnd=1.25] The share of that way at which it is thickest.
 * @param {number} [options.rimDensity=0.0008] The haze added at the rim, a metre.
 * @param {number} [options.nearFreeMetres=35] Metres round the eye that stay clear.
 * @returns {object} `setHaze`, `setMist` and `setClip` to call once a frame, `hazeData` (the numbers the shaders read) and `dispose`,
 *   which gives Three.js its own fog back. A second install before that throws.
 */
export function installHeightHaze({
  sunLobe: SUN_LOBE = 6,
  rimStart: RIM_FROM = 0.62,
  rimGain: RIM_PAST = 12,
  rimEnd: RIM_RAMP = 1.25,
  rimDensity: RIM_HAZE = 0.0008,
  nearFreeMetres = 35,
} = {}) {
  if (active) throw new Error('Height haze is already installed on this Three.js instance');
  // 9 vec4 slots (36 floats):
  // Slot 0: sunDir.xyz, baseHeight
  // Slot 1: above.rgb, falloff
  // Slot 2: toward.rgb, lowHaze
  // Slot 3: center.xz, invEdge, rimDensity
  // Slot 4: mistLevel, invMistDepth, mistThick, floorShare
  // Slot 5: glow.rgb, nearFreeMetres
  // Slot 6: glowDir.xz, directExposure, useSharedAtmosphere
  // Slot 7: day, low, dusk, dust
  // Slot 8: clip (metres from the eye at which the fade before the far plane begins; NO_CLIP when it does not cut the world), closed (how far cloud closes
  //         the sky, 0 to 1), dip (how far under the eye's level the horizon is seen, for each metre ahead),
  //         flat (1 where the fade before the clip follows the plane itself, 0 where it is round the eye)
  const hazeData = new Float32Array(36);
  hazeData[23] = nearFreeMetres;
  hazeData[32] = NO_CLIP;
  const hazeUniform = { value: hazeData };
  const originals = new Map();
  function installUniform(uniforms) {
    originals.set(uniforms, uniforms.uHaze);
    uniforms.uHaze = hazeUniform;
  }
  installUniform(THREE.UniformsLib.fog);
  for (const library of Object.values(THREE.ShaderLib)) {
    if (library.uniforms.fogColor && !originals.has(library.uniforms)) installUniform(library.uniforms);
  }
  const chunks = {};
  chunks.fog_pars_vertex = `/* glsl */
  #ifdef USE_FOG
    varying float vFogDepth; varying vec3 vFogTo;
  #endif`;
  chunks.fog_vertex = `/* glsl */
  #ifdef USE_FOG
    vFogDepth = -mvPosition.z;
    vFogTo = mvPosition.xyz * mat3(viewMatrix);
  #endif`;
  chunks.fog_pars_fragment = `/* glsl */
  #ifdef USE_FOG
    uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogTo;
    #ifdef FOG_EXP2
      uniform float fogDensity; uniform vec4 uHaze[9];
      ${ATMOSPHERE_GLSL}
      float hazeBelow(float y, float fall) { return y < 0.0 ? y : (1.0 - exp(-y * fall)) / fall; }
      vec3 acesFog(vec3 x) {
        const mat3 mi = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 mo = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        vec3 v = mi * x;
        vec3 num = v * (v + 0.0245786) - 0.000090537;
        vec3 den = v * (0.983729 * v + 0.4329510) + 0.238081;
        return clamp(mo * (num / den), 0.0, 1.0);
      }
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
  #endif`;
  chunks.fog_fragment = `/* glsl */
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogReach = length(vFogTo), fogEye = cameraPosition.y - uHaze[0].w, fogRise = vFogTo.y;
      // Keep the first ~35 m crisp and free of atmospheric haze, ramping smoothly afterward.
      float fogNearFree = uHaze[5].w;
      float fogEffectiveReach = max(fogReach - fogNearFree, 0.0) * smoothstep(fogNearFree * 0.55, fogNearFree * 1.45 + 1.0, fogReach);
      float fogThin = abs(fogRise) > 0.5 ? (hazeBelow(fogEye + fogRise, uHaze[1].w) - hazeBelow(fogEye, uHaze[1].w)) / fogRise : exp(-max(fogEye, 0.0) * uHaze[1].w);
      vec2 fogOut = abs(cameraPosition.xz + vFogTo.xz - uHaze[3].xy) * uHaze[3].z, fogEyeOut = abs(cameraPosition.xz - uHaze[3].xy) * uHaze[3].z;
      float fogEdge = sqrt(length(fogOut * fogOut)), fogEyeEdge = sqrt(length(fogEyeOut * fogEyeOut));
      float fogPast = clamp((fogEdge - max(fogEyeEdge, 1.0)) / max(fogEdge - fogEyeEdge, 1e-4), 0.0, 1.0);
      float fogRim = smoothstep(${RIM_FROM}, 1.0, fogEdge) + ${RIM_PAST.toFixed(1)} * fogPast * smoothstep(1.0, ${RIM_RAMP}, fogEdge);
      float fogD = fogEffectiveReach * (fogDensity * (uHaze[4].w + (1.0 - uHaze[4].w) * fogThin * uHaze[2].w) + uHaze[3].w * fogRim * exp(-max(fogEye + fogRise, 0.0) * uHaze[1].w));
      float fogLow = 0.0;
      if (uHaze[4].z > 0.0) {
        float mistEye = cameraPosition.y - uHaze[4].x;
        fogLow = uHaze[4].z * fogEffectiveReach * (abs(fogRise) > 0.5 ? (hazeBelow(mistEye + fogRise, uHaze[4].y) - hazeBelow(mistEye, uHaze[4].y)) / fogRise : exp(-max(mistEye, 0.0) * uHaze[4].y));
      }
      float fogOpticalDepth = fogD * fogD + fogLow;
      vec3 fogTrans = atmosphereTransmittance(fogOpticalDepth);
      // Where the far plane is drawn in short of the haze's own reach, the world fades into the haze before the plane cuts it,
      // so its last edge is never a hard line against the sky. Where the plane is drawn in the fade is by distance, which
      // reaches the plane first; a whole land's follows the plane, and its horizon lies level across the picture.
      // Only what lies past the fade's start reckons it: nearly every pixel of a picture is nearer.
      if (fogReach > uHaze[8].x)
        fogTrans *= 1.0 - smoothstep(uHaze[8].x, uHaze[8].x * ${(CLIP_FADE[1] / CLIP_FADE[0]).toFixed(4)}, uHaze[8].w > 0.5 ? vFogDepth : fogReach);
      vec3 fogHue;
      if (uHaze[6].w > 0.5) {
        // What stands above the horizon fades into the sky at its own height, not into the paler sky at the horizon, or a
        // far mountain is whiter than the sky behind it; under a closed sky, into the dark of the cloud that covers it there.
        // The horizon seen from high up lies under the eye's level: heights are taken from there.
        vec3 fogSkyward = vec3(vFogTo.x, max(vFogTo.y + uHaze[8].z * vFogDepth, 0.0), vFogTo.z + 1e-4);
        fogSkyward /= length(fogSkyward);
        fogHue = atmosphereSky(fogSkyward, uHaze[0].xyz, uHaze[1].rgb, fogColor, uHaze[2].rgb, uHaze[7])
          * (1.0 - ${CLOUD_DARK.toFixed(2)} * uHaze[8].y * smoothstep(${CLOUD_FROM.toFixed(2)}, ${CLOUD_WHOLE.toFixed(2)}, fogSkyward.y));
        if (dot(uHaze[5].rgb, uHaze[5].rgb) > 1e-6) {
          vec2 gd = normalize(uHaze[6].xy + 1e-5);
          vec2 fd = normalize(vFogTo.xz + 1e-5);
          fogHue += uHaze[5].rgb * pow(max(dot(fd, gd), 0.0), 2.5);
        }
        if (uHaze[6].z > 0.0) fogHue = acesFog(fogHue * uHaze[6].z);
      } else {
        float fogSun = dot(vFogTo, uHaze[0].xyz) / max(fogReach, 0.001), fogSide = fogSun * 0.5 + 0.5;
        fogHue = mix(uHaze[1].rgb, fogColor, fogSide * fogSide);
        fogHue = mix(fogHue, uHaze[2].rgb, pow(max(fogSun, 0.0), ${SUN_LOBE.toFixed(1)}));
      }
      #ifdef FOG_FADES
        gl_FragColor.rgb *= fogTrans;
      #else
        #ifdef HAZE_SCATTER
          fogHue *= mix(vec3(1.0), HAZE_SCATTER, uHaze[7].x);
        #endif
        gl_FragColor.rgb = gl_FragColor.rgb * fogTrans + fogHue * (vec3(1.0) - fogTrans);
      #endif
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
      #ifdef FOG_FADES
        gl_FragColor.rgb *= 1.0 - fogFactor;
      #else
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
      #endif
    #endif
  #endif`;
  const originalChunks = {};
  for (const [key, chunk] of Object.entries(chunks)) {
    originalChunks[key] = THREE.ShaderChunk[key];
    THREE.ShaderChunk[key] = chunk;
  }
  active = true;
  // `above` and `toward` are the haze's hues away from the sun and toward it; with `atmos`, the zenith's and the sun's own.
  function setHaze(sun, base, kind, above, toward, low, x, z, edge, atmos = null) {
    hazeData[0] = sun.x;
    hazeData[1] = sun.y;
    hazeData[2] = sun.z;
    hazeData[3] = base;
    hazeData[4] = above.r;
    hazeData[5] = above.g;
    hazeData[6] = above.b;
    hazeData[7] = kind.fall;
    hazeData[8] = toward.r;
    hazeData[9] = toward.g;
    hazeData[10] = toward.b;
    hazeData[11] = low;
    hazeData[19] = Number.isFinite(atmos?.floor) ? atmos.floor : kind.floor;
    hazeData[12] = x;
    hazeData[13] = z;
    hazeData[14] = edge ? 1 / edge : 0;
    hazeData[15] = edge ? RIM_HAZE : 0;
    if (atmos) {
      hazeData[20] = atmos.glow ? atmos.glow.r : 0;
      hazeData[21] = atmos.glow ? atmos.glow.g : 0;
      hazeData[22] = atmos.glow ? atmos.glow.b : 0;
      hazeData[23] = atmos.nearFree ?? nearFreeMetres;
      hazeData[24] = atmos.glowDir ? atmos.glowDir.x : 0;
      hazeData[25] = atmos.glowDir ? atmos.glowDir.z : -1;
      hazeData[26] = atmos.directExposure ?? 0;
      hazeData[27] = 1;
      hazeData[28] = atmos.day ?? 1;
      hazeData[29] = atmos.low ?? 0;
      hazeData[30] = atmos.dusk ?? 0;
      hazeData[31] = atmos.dust ?? 0;
      hazeData[33] = atmos.closed ?? 0;
    } else {
      hazeData[23] = nearFreeMetres;
      hazeData[27] = 0;
    }
  }

  /**
   * Tells the haze where the far plane now cuts the world (`camera.far`, in metres), so what lies near it fades into the
   * haze first; 0 (or nothing) when the far plane is not drawn in.
   * @param {number} [clip=0]
   * @param {number} [dip=0] How far under the eye's level the world is lost in it, for each metre ahead (far-ridges.js `horizonDip`): what
   *   is hazed there takes the sky's colour at that height over the horizon.
   * @param {boolean} [flat=false] The plane stands where the world set it: the fade follows it, not a ring round the eye.
   */
  function setClip(clip = 0, dip = 0, flat = false) {
    hazeData[32] = clip > 0 ? clip * CLIP_FADE[0] : NO_CLIP;
    hazeData[34] = dip;
    hazeData[35] = flat ? 1 : 0;
  }

  function setMist(level, depth, thick) {
    hazeData[16] = level;
    hazeData[17] = 1 / Math.max(depth, 1e-3);
    hazeData[18] = thick;
  }
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const [uniforms, previous] of originals) {
      if (uniforms.uHaze !== hazeUniform) continue;
      if (previous === undefined) delete uniforms.uHaze;
      else uniforms.uHaze = previous;
    }
    for (const key of Object.keys(chunks)) {
      if (THREE.ShaderChunk[key] === chunks[key]) THREE.ShaderChunk[key] = originalChunks[key];
    }
    active = false;
  }
  return { setHaze, setMist, setClip, hazeData, dispose };
}
