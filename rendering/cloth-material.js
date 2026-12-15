/**
 * Woven architectural cloth material (awnings, tents, sails, banners) with triplanar weave
 * and crumple relief, distance-faded normal perturbation, backlit translucency, and optional
 * street-lamp bounce at night.
 * @module
 */

import * as THREE from 'three';
import { LOW_LIGHT_REFLECTANCE } from './low-light.js';
import { patchMatteSurfaceLight, thinSurfaceLight } from './surface-light.js';

/**
 * Creates a procedural woven-cloth `MeshStandardMaterial` for architectural awnings, tents, banners, and sails.
 *
 * @param {object} options
 * @param {THREE.Texture} options.weaveTexture Tileable woven cloth texture.
 * @param {THREE.Texture} options.crumpleTexture Tileable fold/crumple relief texture (blue channel used for height).
 * @param {object} [options.uniforms] Shared uniform wrappers (`uSunLight`, and when `lampWash` is true: `uNight`, `uGas`, `uGasWash`, `uLampMap`, `uLampR`).
 * @param {boolean} [options.lampWash=false] Include night street-lamp and window bounce reflected off paving below canopies.
 * @param {{ sky?: number, sun?: number }} [options.backlight] Backlit sky and sunlight transmission weights.
 * @param {boolean} [options.shadowedTranslucency=true] Gate backlit sunlight by `sunShadow()` (`installFarShadowShader`).
 * @param {number} [options.roughness=0.88] Base fabric roughness.
 * @param {string} [options.cacheKey] Explicit program cache key.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createClothMaterial({
  weaveTexture,
  crumpleTexture,
  uniforms = {},
  lampWash = false,
  backlight = {},
  shadowedTranslucency = true,
  roughness = 0.88,
  cacheKey = lampWash ? 'kitcloth-weave-gas-bounce' : 'kitcloth-weave',
  matteLight = null,
} = {}) {
  const sky = backlight.sky ?? 0.32;
  const sun = backlight.sun ?? 0.22;
  const useMatte = !!(matteLight && (typeof matteLight.enabled === 'function' ? matteLight.enabled() : matteLight.enabled !== false));
  const useOneTap = !!(useMatte && matteLight.oneTapShadow);
  const uSunLight = uniforms.uSunLight ?? { value: 1 };
  const uNight = uniforms.uNight ?? { value: 0 };
  const uGas = uniforms.uGas ?? { value: new THREE.Color(1, 0.72, 0.38) };
  const uGasWash = uniforms.uGasWash ?? { value: 0 };
  const uLampMap = uniforms.uLampMap ?? { value: null };
  const uLampR = uniforms.uLampR ?? { value: new THREE.Vector4(0, 0, 0, 0) };

  const through = thinSurfaceLight({
    sky,
    sun,
    sunlight: shadowedTranslucency ? 'sunSeen * uSunLight' : 'uSunLight',
    shadowed: shadowedTranslucency && !useOneTap,
  });

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  material.onBeforeCompile = sh => {
    sh.uniforms.uClothTex = { value: weaveTexture };
    sh.uniforms.uClothCrumple = { value: crumpleTexture };
    if (lampWash) {
      sh.uniforms.uNight = uNight;
      sh.uniforms.uGas = uGas;
      sh.uniforms.uGasWash = uGasWash;
      sh.uniforms.uLampMap = uLampMap;
      sh.uniforms.uLampR = uLampR;
    }
    sh.uniforms.uSunLight = uSunLight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWc; varying vec3 vClothN;').replace(
      '#include <project_vertex>',
      `/* glsl */
#include <project_vertex>
        vec4 wc = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wc = instanceMatrix * wc;
          wn = mat3(instanceMatrix) * wn;
        #endif
        vWc = (modelMatrix * wc).xyz;
        vClothN = normalize(mat3(modelMatrix) * wn);`,
    );
    const commonDecl = lampWash
      ? '#include <common>\nvarying vec3 vWc; varying vec3 vClothN; uniform sampler2D uClothTex, uClothCrumple; uniform float uNight, uGasWash; uniform vec3 uGas; uniform sampler2D uLampMap; uniform vec4 uLampR; uniform float uSunLight; float gClothH = 0.5;' +
        LOW_LIGHT_REFLECTANCE
      : '#include <common>\nvarying vec3 vWc; varying vec3 vClothN; uniform sampler2D uClothTex, uClothCrumple; uniform float uSunLight; float gClothH = 0.5;';
    const nightBounce = lampWash
      ? `/* glsl */
      if (uNight > 0.0) {
        vec2 lampUv = (vWc.xz - uLampR.xy) * uLampR.zw;
        if (all(greaterThan(lampUv, vec2(0.0))) && all(lessThan(lampUv, vec2(1.0)))) {
          vec2 pools = texture2D(uLampMap, lampUv).rg;
          float up = (vec4(normal, 0.0) * viewMatrix).y;
          // The paving below a canopy reflects the lamps into the yarn and across the folded hem.
          float lamp = pools.r + 0.1 * sqrt(pools.r) + 0.022 * uGasWash;
          vec3 bounce = (uGas * lamp + vec3(1.0, 0.63, 0.33) * pools.g * 0.28) * ((0.83 - 0.29 * up) * uNight);
          outgoingLight += diffuseTextileBounce(diffuseColor.rgb, bounce, 0.48);
        }
      }`
      : '';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', commonDecl)
      .replace(
        '#include <map_fragment>',
        useMatte
          ? `/* glsl */
#include <map_fragment>
        {
          float closeFade = 1.0 - smoothstep(10.0, 42.0, length(vViewPosition));
          if (closeFade > 0.0) {
            vec3 bw = abs(vClothN); bw *= bw; bw /= max(bw.x + bw.y + bw.z, 1e-4);
            vec3 weave = texture2D(uClothTex, vWc.zy * 2.35).rgb * bw.x + texture2D(uClothTex, vWc.xz * 2.35).rgb * bw.y + texture2D(uClothTex, vWc.xy * 2.35).rgb * bw.z;
            vec3 crumple = texture2D(uClothCrumple, vWc.zy * 0.44).rgb * bw.x + texture2D(uClothCrumple, vWc.xz * 0.44).rgb * bw.y + texture2D(uClothCrumple, vWc.xy * 0.44).rgb * bw.z;
            gClothH = mix(0.5, dot(weave, vec3(0.333)) * 0.55 + crumple.b * 0.45, closeFade);
            diffuseColor.rgb *= mix(1.0, (0.72 + 0.52 * dot(weave, vec3(0.333))) * (0.86 + 0.26 * crumple.b), closeFade * 0.85);
          }
        }`
          : `/* glsl */
#include <map_fragment>
        {
          vec3 bw = abs(vClothN); bw *= bw; bw /= max(bw.x + bw.y + bw.z, 1e-4);
          vec3 weave = texture2D(uClothTex, vWc.zy * 2.35).rgb * bw.x + texture2D(uClothTex, vWc.xz * 2.35).rgb * bw.y + texture2D(uClothTex, vWc.xy * 2.35).rgb * bw.z;
          vec3 crumple = texture2D(uClothCrumple, vWc.zy * 0.44).rgb * bw.x + texture2D(uClothCrumple, vWc.xz * 0.44).rgb * bw.y + texture2D(uClothCrumple, vWc.xy * 0.44).rgb * bw.z;
          float closeFade = 1.0 - smoothstep(10.0, 42.0, length(vViewPosition));
          gClothH = mix(0.5, dot(weave, vec3(0.333)) * 0.55 + crumple.b * 0.45, closeFade);
          diffuseColor.rgb *= mix(1.0, (0.72 + 0.52 * dot(weave, vec3(0.333))) * (0.86 + 0.26 * crumple.b), closeFade * 0.85);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `/* glsl */
#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + 0.14 * (0.5 - gClothH), 0.38, 0.98);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        useOneTap
          ? '#include <normal_fragment_maps>'
          : `/* glsl */
#include <normal_fragment_maps>
        {
          float clothRelief = 2.6 * (1.0 - smoothstep(10.0, 36.0, length(vViewPosition)));
          if (clothRelief > 0.01) {
            vec3 sgx = dFdx(-vViewPosition), sgy = dFdy(-vViewPosition);
            float lx = length(sgx), ly = length(sgy);
            if (lx > 1e-7 && ly > 1e-7) {
              sgx /= lx; sgy /= ly;
              vec3 r1 = cross(sgy, normal), r2 = cross(normal, sgx);
              float det = dot(sgx, r1);
              vec3 nb = abs(det) * normal - clothRelief * sign(det) * (dFdx(gClothH) * r1 + dFdy(gClothH) * r2);
              float l2 = dot(nb, nb);
              if (l2 > 1e-8) normal = nb * inversesqrt(l2);
            }
          }
        }`,
      );
    if (useMatte) {
      patchMatteSurfaceLight(sh, matteLight.uniforms, {
        extraOutgoing: nightBounce + through.replace('#include <opaque_fragment>', ''),
        dropPointShadows: matteLight.dropPointShadows ?? true,
        oneTapShadow: useOneTap,
      });
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', nightBounce + through);
    }
  };
  material.customProgramCacheKey = () => cacheKey + (useMatte ? (useOneTap ? ':matte:one-tap' : ':matte') : '');
  return material;
}
