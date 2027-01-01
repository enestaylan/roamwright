/**
 * Woven architectural cloth material (awnings, tents, sails, banners) with triplanar weave
 * and crumple relief, distance-faded normal perturbation, backlit translucency, and optional
 * street-lamp bounce at night.
 *
 * ```js
 * const canvas = createClothMaterial({ weaveTexture: weave, crumpleTexture: crumple });
 * ```
 *
 * @level matter
 * @need awnings, tents and sails that show their weave and let the sun through
 * @module
 */

import * as THREE from 'three';
import { CLOTH_BAND, CLOTH_HOLD } from '../../geometry/cloth/cloth-tags.js';
import { CLOTH_WIND_GLSL } from '../../motion/weather/cloth-wind.js';
import { addShadowCut } from './shadow-depth.js';
import { throughCloth } from './light-through-cloth.js';
import { LOW_LIGHT_REFLECTANCE } from './low-light.js';
import { patchMatteSurfaceLight, thinSurfaceLight } from './surface-light.js';

const BLOWN_PARS = '\nattribute float aTag; uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;' + CLOTH_WIND_GLSL;
// How far the wind has moved the vertex, `blown` in the mesh's own frame; it turns `objectNormal` with the cloth.
const BLOWN = `/* glsl */
        vec3 blown = vec3(0.0);
        if (aTag > 0.5) {
          // worked out in the world, where the wind blows, and turned back into the mesh's own frame
          mat4 stood = modelMatrix;
          #ifdef USE_INSTANCING
            stood = modelMatrix * instanceMatrix;
          #endif
          vec3 blownN = normalize(mat3(stood) * objectNormal);
          blown = clothInWind(aTag, (stood * vec4(position, 1.0)).xyz, mat3(stood), blownN);
          vec3 size2 = vec3(dot(stood[0].xyz, stood[0].xyz), dot(stood[1].xyz, stood[1].xyz), dot(stood[2].xyz, stood[2].xyz));
          blown = (blown * mat3(stood)) / size2;
          objectNormal = normalize(blownN * mat3(stood));
        }`;
const windUniforms = ({ uTime }, { uWind, uWindAxis }) => ({ uTime, uWind, uWindAxis });

let winds = 0;
// Registers how a cloth in this wind casts (`addShadowCut`): its depth moved by the same words as its colour, for a shadow that
// stood still under a moving awning, or lay across a sail that had bellied out of it. Returns the cut's name.
function castInWind(blowing) {
  const name = `cloth in wind ${++winds}`;
  addShadowCut(
    name,
    material => {
      material.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, blowing);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>' + BLOWN_PARS)
          .replace('#include <begin_vertex>', `vec3 objectNormal = normal;${BLOWN}\n#include <begin_vertex>\ntransformed += blown;`);
      };
      material.customProgramCacheKey = () => 'cloth-in-wind';
    },
    { moves: true, attribute: 'aTag' },
  );
  return name;
}

/**
 * Creates a procedural woven-cloth `MeshStandardMaterial` for architectural awnings, tents, banners, and sails.
 *
 * @param {object} options
 * @param {THREE.Texture} options.weaveTexture Tileable woven cloth texture.
 * @param {THREE.Texture} options.crumpleTexture Tileable fold/crumple relief texture (blue channel used for height).
 * @param {object} [options.uniforms] Shared uniform wrappers (`uSunLight`, and when `lampWash` is true: `uNight`, `uGas`, `uGasWash`,
 *   `uLampMap`, `uLampR`).
 * @param {object | null} [options.wind=null] The shared wind's uniforms (`createWind`): with them, and `uniforms.uTime`, a cloth
 *   whose vertices are tagged (`clothTag`, motion/weather/cloth-wind.js, in the attribute `aTag`) moves in it.
 * @param {boolean} [options.lampWash=false] Include night street-lamp and window bounce reflected off paving below canopies.
 * @param {{ sky?: number, sun?: number }} [options.backlight] Backlit sky and sunlight transmission weights.
 * @param {boolean} [options.shadowedTranslucency=true] Gate backlit sunlight by `sunShadow()` (`installFarShadowShader`).
 * @param {readonly number[] | null} [options.cloth=null] For what hangs under a stretched cloth: how much of the light in the open that cloth lets
 *   through, linear (`light-through-cloth.js`), so that its shade is not the blue of the sky. Not together with `matteLight`.
 * @param {number} [options.roughness=0.88] Base fabric roughness.
 * @param {string} [options.cacheKey] Explicit program cache key.
 * @param {object | null} [options.matteLight=null] For a phone's preset: a cheaper light for cloth without shine, as `{ enabled,
 *   uniforms, oneTapShadow, dropPointShadows }`.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createClothMaterial({
  weaveTexture,
  crumpleTexture,
  uniforms = {},
  wind = null,
  lampWash = false,
  backlight = {},
  shadowedTranslucency = true,
  cloth = null,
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
  if (wind) {
    material.userData.shadowCut = castInWind(windUniforms(uniforms, wind)); // and its shadow moves as it does
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.uClothTex = { value: weaveTexture };
    shader.uniforms.uClothCrumple = { value: crumpleTexture };
    if (lampWash) {
      shader.uniforms.uNight = uNight;
      shader.uniforms.uGas = uGas;
      shader.uniforms.uGasWash = uGasWash;
      shader.uniforms.uLampMap = uLampMap;
      shader.uniforms.uLampR = uLampR;
    }
    shader.uniforms.uSunLight = uSunLight;
    if (wind) {
      Object.assign(shader.uniforms, windUniforms(uniforms, wind));
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>' + BLOWN_PARS)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + BLOWN)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += blown;');
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWc; varying vec3 vWoven; varying float vDrawn; varying vec3 vClothN;')
      .replace(
        '#include <project_vertex>',
        `/* glsl */
#include <project_vertex>
        vec4 wc = vec4(position, 1.0);
        vec3 wn = normal;
        #ifdef USE_INSTANCING
          wc = instanceMatrix * wc;
          wn = mat3(instanceMatrix) * wn;
        #endif
        vWc = (modelMatrix * wc).xyz;
        vClothN = normalize(mat3(modelMatrix) * wn);
        vDrawn = 1.0;
        vWoven = vWc; // the weave is the cloth's own: it goes with the piece, not with the place it is blown to
        ${wind ? `if (aTag > ${CLOTH_HOLD.sail * CLOTH_BAND - 0.01}) { vWoven = position; vClothN = normal; vDrawn = 0.35; } // nor, on a sail, with the ship that carries it` : ''}`,
      );
    const commonDecl = lampWash
      ? '#include <common>\nvarying vec3 vWc; varying vec3 vWoven; varying float vDrawn; varying vec3 vClothN; uniform sampler2D uClothTex, uClothCrumple; uniform float uNight, uGasWash; uniform vec3 uGas; uniform sampler2D uLampMap; uniform vec4 uLampR; uniform float uSunLight; float gClothH = 0.5;' +
        LOW_LIGHT_REFLECTANCE
      : '#include <common>\nvarying vec3 vWoven; varying float vDrawn; varying vec3 vClothN; uniform sampler2D uClothTex, uClothCrumple; uniform float uSunLight; float gClothH = 0.5;';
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
    shader.fragmentShader = shader.fragmentShader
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
            vec3 weave = texture2D(uClothTex, vWoven.zy * 2.35).rgb * bw.x + texture2D(uClothTex, vWoven.xz * 2.35).rgb * bw.y + texture2D(uClothTex, vWoven.xy * 2.35).rgb * bw.z;
            vec3 crumple = texture2D(uClothCrumple, vWoven.zy * 0.44).rgb * bw.x + texture2D(uClothCrumple, vWoven.xz * 0.44).rgb * bw.y + texture2D(uClothCrumple, vWoven.xy * 0.44).rgb * bw.z;
            crumple.b = mix(0.5, crumple.b, vDrawn);
            gClothH = mix(0.5, dot(weave, vec3(0.333)) * 0.55 + crumple.b * 0.45, closeFade);
            diffuseColor.rgb *= mix(1.0, (0.72 + 0.52 * dot(weave, vec3(0.333))) * (0.86 + 0.26 * crumple.b), closeFade * 0.85);
          }
        }`
          : `/* glsl */
#include <map_fragment>
        {
          vec3 bw = abs(vClothN); bw *= bw; bw /= max(bw.x + bw.y + bw.z, 1e-4);
          vec3 weave = texture2D(uClothTex, vWoven.zy * 2.35).rgb * bw.x + texture2D(uClothTex, vWoven.xz * 2.35).rgb * bw.y + texture2D(uClothTex, vWoven.xy * 2.35).rgb * bw.z;
          vec3 crumple = texture2D(uClothCrumple, vWoven.zy * 0.44).rgb * bw.x + texture2D(uClothCrumple, vWoven.xz * 0.44).rgb * bw.y + texture2D(uClothCrumple, vWoven.xy * 0.44).rgb * bw.z;
          crumple.b = mix(0.5, crumple.b, vDrawn); // canvas drawn tight by the wind keeps little of its creases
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
      patchMatteSurfaceLight(shader, matteLight.uniforms, {
        extraOutgoing: nightBounce + through.replace('#include <opaque_fragment>', ''),
        dropPointShadows: matteLight.dropPointShadows ?? true,
        oneTapShadow: useOneTap,
      });
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', nightBounce + through);
      if (cloth)
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= ${throughCloth(cloth)};`); // prettier-ignore
    }
  };
  material.customProgramCacheKey = () =>
    cacheKey + (cloth ? `:under ${cloth}` : '') + (wind ? ':wind' : '') + (useMatte ? (useOneTap ? ':matte:one-tap' : ':matte') : '');
  return material;
}
