/**
 * Procedural weathered glacial ice material (`MeshStandardMaterial` patched via `onBeforeCompile`):
 * refracted internal crack layers, milky cloud, surface rime, dirt/stain vertex-colour channels,
 * derivative micro-relief cups, internal blue-cyan glow, optional height-based mist fade, and a
 * transparent clear-ice variant.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { createHash } from '../math/random.js';
import { createSurfaceTextures, fillPixels } from '../math/surface-textures.js';

/** Raw GLSL shader snippets injected by {@link createIceMaterial}. */
export const ICE_SHADER_PARTS = Object.freeze({
  varying: 'varying vec3 vIceAt; varying vec3 vIceFace;',
  pattern: `/* glsl */
uniform sampler2D uIceSheet; uniform float uIceGlow; uniform float uIceThin; uniform vec3 uIceMist;
// the sheet of cracks, cloud and grain (engine/texture-fills.js, 'ice') laid on a plane that no face of a cliff lies along
vec2 icePlane(vec3 p) { return vec2(p.x + 0.4 * p.z, p.y * 0.8 + 0.25 * p.z); }
vec3 iceSkin = vec3(0.0); float iceWhite = 0.0, iceHeld = 0.0, iceRelief = 0.0, iceCloud = 0.0;`,
  surface: `/* glsl */
{
  vec3 toEye = normalize(cameraPosition - vIceAt), face = normalize(vIceFace);
  float square = clamp(dot(toEye, face), 0.0, 1.0), graze = pow(1.0 - square, 3.0);
  float far = length(vViewPosition), fine = 1.0 - smoothstep(14.0, 70.0, far);
  vec3 into = refract(-toEye, face, 0.763);
  float thin = 0.012 + 0.0022 * far;
  float cracks = 0.0, cloud = 0.0;
  for (int k = 0; k < 3; k++) {
    float deep = float(k);
    vec4 sheet = texture2D(uIceSheet, icePlane(vIceAt + into * (0.15 + 0.65 * deep)) * (0.04 + 0.012 * deep) + 0.37 * deep);
    cracks += smoothstep(1.0 - thin, 1.0 - 0.35 * thin, sheet.r) * (0.1 + 0.9 * smoothstep(0.45, 0.62, sheet.a)) * (1.0 - 0.3 * deep);
    cloud += sheet.g * (0.5 - 0.12 * deep);
  }
  cracks = min(1.0, cracks);
  vec4 frost = texture2D(uIceSheet, icePlane(vIceAt) * 0.29 + 0.5);
  vec4 run = texture2D(uIceSheet, vec2(vIceAt.x + 0.4 * vIceAt.z, vIceAt.y * 0.08) * 0.13);
  float grain = frost.b, cups = frost.g;
  float rime = smoothstep(0.42, 0.78, face.y * 0.9 + grain * 0.55);
  float skin = clamp(vColor.r * (0.55 + 0.9 * grain) + rime * 0.8, 0.0, 1.0);
  float dirt = vColor.g * smoothstep(0.25, 0.7, run.a + 0.3 * grain);
  float stain = vColor.b * smoothstep(0.3, 0.75, run.g + 0.25 * grain);
  vec3 depths = mix(vec3(0.012, 0.075, 0.15), vec3(0.08, 0.34, 0.5), clamp(cloud * 1.5 - 0.3 + 0.3 * square, 0.0, 1.0));
  vec3 ice = mix(depths, vec3(0.5, 0.74, 0.86), cracks * 0.75);
  ice = mix(ice, vec3(0.74, 0.82, 0.86), max(skin, graze * 0.55));
  ice = mix(ice, vec3(0.2, 0.165, 0.13), dirt * 0.8);
  ice = mix(ice, vec3(0.17, 0.035, 0.03), stain * 0.85);
  diffuseColor.rgb = ice;
  iceWhite = max(skin, max(dirt, stain));
  iceHeld = (1.0 - 0.8 * iceWhite) * (0.35 + 0.65 * square);
  iceSkin = mix(vec3(0.1, 0.4, 0.62), vec3(0.42, 0.72, 0.86), min(1.0, cloud + cracks * 0.6));
  iceRelief = (cups * 0.05 + grain * 0.02 * fine) * (0.4 + 0.6 * skin);
  iceCloud = cloud;
#ifndef OPAQUE
  diffuseColor.a = clamp(uIceThin + 0.9 * max(iceWhite, cracks * 0.8) + min(1.0, uIceThin * 3.3) * (0.45 * graze + 0.22 * cloud), 0.0, 1.0);
#endif
}`,
  relief: `/* glsl */
{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  float hx = dFdx(iceRelief), hy = dFdy(iceRelief);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
}`,
  mist: `/* glsl */
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.25 + vec3(0.03, 0.04, 0.055), uIceMist.z * smoothstep(uIceMist.x, uIceMist.y, vIceAt.y + 6.0 * iceCloud));
#endif`,
});

let fallbackIceTexture = null;

/**
 * Create a default 256×256 tileable cracked-ice `THREE.DataTexture` backed by Roamwright's
 * procedural `createSurfaceTextures().crackedIce` generator.
 *
 * @param {object} [options]
 * @param {number} [options.size=256] - Texture width and height in pixels.
 * @param {number} [options.seed=0] - Seed for default noise and hash.
 * @returns {THREE.DataTexture}
 */
export function createIceSheetTexture({ size = 256, seed = 0 } = {}) {
  const { tfbm, tnoise } = createNoise(seed);
  const hash2 = createHash(seed);
  const surfaces = createSurfaceTextures({ noise: { tfbm, tnoise }, hash2 });
  const data = fillPixels({ size, make: surfaces.crackedIce });
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a weathered glacial ice `MeshStandardMaterial`. Vertex colours encode `[whiteSkin, dirt, stain]`
 * in RGB. Pass `sheet` (either a `THREE.Texture` or a `{ texture }` handle from `createTextureFills`)
 * to share a worker-filled ice sheet; when omitted, a procedural default texture is created once.
 *
 * @param {object} [options]
 * @param {THREE.Texture | { texture: THREE.Texture }} [options.sheet] - Repeating RGBA crack/cloud/grain data texture.
 * @param {number} [options.glow=0.3] - Internal blue-cyan glow multiplier (`0` for none).
 * @param {boolean} [options.clear=false] - Transparent clear-ice variant (`depthWrite = false`).
 * @param {number} [options.thin=0.3] - Minimum alpha of the clear variant where cracks and frost are absent.
 * @param {[number, number, number]} [options.mist=[0, 1, 0]] - Height-mist fade `[fromY, toY, strength]` in metres.
 * @param {string} [options.cacheKey='ice'] - `customProgramCacheKey` value.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createIceMaterial({ sheet, glow = 0.3, clear = false, thin = 0.3, mist = [0, 1, 0], cacheKey = 'ice' } = {}) {
  const texture = sheet ? (sheet.texture ?? sheet) : (fallbackIceTexture ??= createIceSheetTexture());
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    transparent: clear,
    depthWrite: !clear,
  });
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = sh => {
    sh.uniforms.uIceSheet = { value: texture };
    sh.uniforms.uIceGlow = { value: glow };
    sh.uniforms.uIceThin = { value: thin };
    sh.uniforms.uIceMist = { value: new THREE.Vector3(...mist) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + ICE_SHADER_PARTS.varying)
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvIceAt = (modelMatrix * vec4(position, 1.0)).xyz; vIceFace = normalize(mat3(modelMatrix) * normal);',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + ICE_SHADER_PARTS.varying + ICE_SHADER_PARTS.pattern)
      .replace('#include <color_fragment>', ICE_SHADER_PARTS.surface)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.1, 0.82, iceWhite);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + ICE_SHADER_PARTS.relief)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uIceGlow * iceHeld * iceSkin;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + ICE_SHADER_PARTS.mist);
  };
  return material;
}
