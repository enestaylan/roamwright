/**
 * Light on surfaces for less than the full price: thin things lit from behind, wet ground, ground and walls without shine.
 *
 * ```js
 * const ground = new THREE.MeshStandardMaterial();
 * ground.onBeforeCompile = shader => patchGroundPhotographicLight(shader, { uGroundLift: { value: 0.1 } });
 * ```
 *
 * @level matter
 * @need leaves, sails and tents that the sun shines through, and streets that gleam in the rain
 * @module
 */

import { Color } from 'three';

import { withoutPointLightShadows } from './land-variants.js';
import { SKY_MEAN, layReturnedLight } from './returned-light.js';

/**
 * GLSL snippet declaring `leanShadowTap` and `leanSunShadow` for a single hardware-filtered comparison of the
 * near (and optional far) directional shadow map; guarded by `#ifndef LEAN_SUN_SHADOW` so it may be included safely
 * alongside `lean-lit.js`.
 */
export const ONE_TAP_SHADOW_GLSL = /* glsl */ `
#if !defined( LEAN_SUN_SHADOW ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
  float leanShadowTap( sampler2DShadow map, DirectionalLightShadow s, vec4 coord ) {
    vec3 p = coord.xyz / coord.w;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      p.z -= s.shadowBias;
    #else
      p.z += s.shadowBias;
    #endif
    if ( p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0 ) return -1.0;
    return mix( 1.0, texture( map, p ), s.shadowIntensity );
  }
  float leanSunShadow() {
    float near = leanShadowTap( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ], vDirectionalShadowCoord[ 0 ] );
    #if NUM_DIR_LIGHT_SHADOWS > 1 && defined( HAS_SUN_SHADOW )
      // past the near map, the far cascade (far-shadow.js) once
      if ( near < 0.0 ) near = leanShadowTap( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ], vDirectionalShadowCoord[ 1 ] );
    #endif
    return near < 0.0 ? 1.0 : near;
  }
  #define LEAN_SUN_SHADOW 1
#endif
`;

/**
 * Shader statements that make a surface look wet: darker all over, and smooth where it faces up and water stands on it.
 *
 * @param {object} options Each a shader expression.
 * @param {string} options.dampness How wet it is, 0 to 1.
 * @param {string} options.darkening How much of its colour water takes, 0 to 1.
 * @param {string} options.roughness How rough standing water is.
 * @param {string} options.sheen How much of that a level place takes, 0 to 1.
 * @returns {string} The statements.
 */
export const wetSurface = ({ dampness, darkening, roughness, sheen }) => `/* glsl */
if (${dampness} > 0.0) { float up = clamp(dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0); diffuseColor.rgb *= 1.0 - ${dampness} * ${darkening}; roughnessFactor = mix(roughnessFactor, ${roughness}, ${dampness} * up * ${sheen}); }`;

/**
 * Backlighting from the first hemisphere and directional light, with optional forward scattering. With `shadowed`, the sun's share is
 * taken away where the surface lies in the sun's shadow: a leaf lit from behind glows only when the sun reaches it. Three.js's own
 * lights test the shadow only on faces turned toward the sun, so a face turned away (the one that takes this light) reads it here, and
 * only then; it needs `sunShadow()` (installFarShadowShader, far-shadow.js).
 *
 * @param {object} options
 * @param {number} options.sky How much of the sky's light comes through.
 * @param {number} [options.glow=0] How much brighter it is when the sun stands behind it, seen from the front.
 * @param {string} [options.sunlight='1.0'] A shader expression for the sun's share there, 0 to 1.
 */
export const thinSurfaceLight = ({ sky, sun, glow = 0, where = '1.0', sunlight = '1.0', shadowed = false }) => {
  const sunlit = shadowed ? `(${sunlight}) * throughShadow` : sunlight;
  return `/* glsl */
      vec3 through = vec3(0.0);
      #if NUM_HEMI_LIGHTS > 0
        through += hemisphereLights[0].skyColor * max(-dot(normal, hemisphereLights[0].direction), 0.0) * ${sky.toFixed(2)};
      #endif
      #if NUM_DIR_LIGHTS > 0${shadowed ? THROUGH_SHADOW : ''}
        through += directionalLights[0].color * max(-dot(normal, directionalLights[0].direction), 0.0) * (${sunlit}) * ${sun.toFixed(2)};
      #endif
      outgoingLight += diffuseColor.rgb * through;${glow ? sunGlow(glow, where, sunlit) : ''}
      #include <opaque_fragment>`;
};
const THROUGH_SHADOW = `
        float throughShadow = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if ( receiveShadow && dot( normal, directionalLights[0].direction ) < 0.0 ) throughShadow = sunShadow();
        #endif`;

const sunGlow = (glow, where, sunlight) => `
      #if NUM_DIR_LIGHTS > 0
      {
        vec3 toEye = normalize(vViewPosition), hue = diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), 0.04);
        float against = max(-dot(toEye, directionalLights[0].direction), 0.0), edge = 1.0 - abs(dot(normal, toEye));
        outgoingLight += hue * directionalLights[0].color * (0.3 * pow(against, 4.0) + pow(against, 20.0)) * edge * edge * edge * (${sunlight}) * ${glow.toFixed(2)} * (${where});
      }
      #endif`;

/**
 * Patches a `MeshStandardMaterial` ground shader with:
 * 1. Soil/turf dielectric specular cut (~7% base F0, rising smoothly on wet/rocky surfaces so sunlit and shaded
 *    slopes separate cleanly at golden hour instead of washing out under grazing GGX sheen).
 * 2. Low-sun diffuse "ground lift" (`max(lift - N·L, 0) / π`, where `lift` spans `0.13..0.46` by hour), gated by
 *    shadow maps (`sunShadow()`) and optional per-vertex baked terrain horizon shadow (`vHorizonSun`).
 *
 * @param {Record<string, { value: unknown }>} uniforms Uniforms it reads, `liftUniform`'s among them.
 * @param {object} [options]
 * @param {string} [options.liftUniform='uGroundLift'] The name of the uniform that says how far a low sun lights ground turned away
 *   from it.
 * @param {string} [options.soilSpecularExpr='0.07'] A shader expression: how much the ground shines, as a share of a smooth surface.
 * @param {string | null} [options.horizonExpr=null] A shader expression for the sun's share where hills far off may hide it.
 */
export function patchGroundPhotographicLight(
  shader,
  uniforms,
  { liftUniform = 'uGroundLift', soilSpecularExpr = '0.07', horizonExpr = null } = {},
) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float ${liftUniform};`)
    .replace(
      '#include <lights_physical_fragment>',
      `#include <lights_physical_fragment>
      material.specularColor *= (${soilSpecularExpr});
      material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );`,
    )
    .replace(
      '#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
      {
        float ndlGround = dot( geometryNormal, directionalLights[ 0 ].direction );
        float horVis = ${horizonExpr ? `(${horizonExpr})` : '1.0'};
        #if !defined( HAS_SUN_SHADOW )
          if (horVis < 0.999 && ndlGround > 0.0) {
            reflectedLight.directDiffuse *= horVis;
            reflectedLight.directSpecular *= horVis;
          }
        #endif
        if (${liftUniform} > 0.001) {
          float liftVis = horVis;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
            liftVis = ndlGround > 0.0 ? sunSeen : ( receiveShadow ? sunShadow() : 1.0 ) * horVis;
          #endif
          float liftTerm = max(${liftUniform} - max(ndlGround, 0.0), 0.0) * RECIPROCAL_PI;
          reflectedLight.directDiffuse += liftTerm * directionalLights[ 0 ].color * material.diffuseContribution * liftVis;
        }
      }
      #endif`,
    );
}

/**
 * GLSL adding every point and spot light as plain diffuse light (no specular, no shadow) to the irradiance `acc`, each light
 * skipped whole while dimmed to black and beyond its reach.
 *
 * @param {string} acc Name of the `vec3` irradiance the lights are added to.
 * @returns {string}
 */
export const diffuseLocalLights = acc => `
        #if NUM_POINT_LIGHTS > 0
          for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
            PointLight pl = pointLights[ i ];
            if ( pl.color != vec3( 0.0 ) ) {
              vec3 lv = pl.position + vViewPosition;
              float dist = length( lv );
              if ( pl.distance <= 0.0 || dist < pl.distance ) {
                float att = getDistanceAttenuation( dist, pl.distance, pl.decay );
                ${acc} += saturate( dot( normal, lv / max( dist, 1e-4 ) ) ) * pl.color * att;
              }
            }
          }
        #endif
        #if NUM_SPOT_LIGHTS > 0
          for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
            SpotLight sl = spotLights[ i ];
            if ( sl.color != vec3( 0.0 ) ) {
              vec3 lv = sl.position + vViewPosition;
              float dist = length( lv );
              if ( sl.distance <= 0.0 || dist < sl.distance ) {
                vec3 ldir = lv / max( dist, 1e-4 );
                float spot = getSpotAttenuation( sl.coneCos, sl.penumbraCos, dot( ldir, sl.direction ) );
                if ( spot > 0.0 ) {
                  float att = getDistanceAttenuation( dist, sl.distance, sl.decay ) * spot;
                  ${acc} += saturate( dot( normal, ldir ) ) * sl.color * att;
                }
              }
            }
          }
        #endif`;

/**
 * Patches a high-roughness `MeshStandardMaterial` ground shader with a diffuse-only lighting path for performance-aimed devices:
 * keeps ambient, hemisphere, analytical sky/ground environment irradiance (avoiding per-pixel PMREM cube reads), optional sky
 * openness, directional sun with `sunShadow()`, optional horizon shadow and low-sun ground lift, and diffuse local point and spot
 * lights (skipping GGX microfacet specular, multiscattering, and point-light cubemap shadows).
 *
 * @param {THREE.WebGLProgramParametersWithUniforms} shader Shader parameters handed to `onBeforeCompile`.
 * @param {Record<string, { value: unknown }>} uniforms Uniform entries (`uGroundLift`, `uEnvSky`, `uEnvGround` or custom names).
 * @param {object} [options]
 * @param {string} [options.liftUniform='uGroundLift'] Low-sun diffuse ground-lift uniform name.
 * @param {string} [options.envSkyUniform='uEnvSky'] Analytical upper-hemisphere IBL irradiance uniform name.
 * @param {string} [options.envGroundUniform='uEnvGround'] Analytical lower-hemisphere IBL irradiance uniform name.
 * @param {string | null} [options.horizonExpr=null] Optional baked horizon-shadow expression (e.g. `'vHorizonSun'`).
 * @param {string | null} [options.skyOpenExpr=null] Optional local sky-occlusion expression (e.g. `'skyOpen(normal)'`).
 * @param {boolean} [options.dropPointShadows=true] Strip point-light shadow varyings and reads from the program.
 * @param {string | null} [options.leastSunExpr=null] GLSL float: the least share of the sun a surface takes however it is turned, for
 *   thin standing things (grass) that the light passes through and round.
 * @param {boolean} [options.oneTapShadow=false] Sample the sun shadow map with a single hardware-filtered comparison tap instead of multi-tap PCF.
 */
export function patchMatteGroundLight(
  shader,
  uniforms,
  {
    liftUniform = 'uGroundLift',
    envSkyUniform = 'uEnvSky',
    envGroundUniform = 'uEnvGround',
    horizonExpr = null,
    skyOpenExpr = null,
    dropPointShadows = true,
    oneTapShadow = false,
  } = {},
) {
  Object.assign(shader.uniforms, uniforms);
  const shadowExpr = oneTapShadow ? 'leanSunShadow()' : 'sunShadow()';
  const shadowGuard = oneTapShadow
    ? 'defined( LEAN_SUN_SHADOW )'
    : 'defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )';
  const injectOneTap = oneTapShadow && !shader.fragmentShader.includes('leanSunShadow(');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float ${liftUniform};\nuniform vec3 ${envSkyUniform}, ${envGroundUniform};`)
    .replace(
      '#include <clipping_planes_pars_fragment>',
      injectOneTap ? `#include <clipping_planes_pars_fragment>\n${ONE_TAP_SHADOW_GLSL}` : '#include <clipping_planes_pars_fragment>',
    )
    .replace(
      '#include <lights_physical_fragment>',
      `{
        vec3 irr = ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          irr += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal );
          irr += mix( ${envGroundUniform}, ${envSkyUniform}, 0.5 + 0.5 * dot( normal, hemisphereLights[ 0 ].direction ) );
        #else
          irr += ${envSkyUniform};
        #endif
        ${skyOpenExpr ? `irr *= (${skyOpenExpr});` : ''}
        #if NUM_DIR_LIGHTS > 0
        {
          float ndl0 = dot( normal, directionalLights[ 0 ].direction );
          float horVis = ${horizonExpr ? `(${horizonExpr})` : '1.0'};
          float sunVis = horVis;
          #if ${shadowGuard}
            sunVis = ( receiveShadow ? ${shadowExpr} : 1.0 ) * horVis;
          #endif
          float sunDiff = max( ndl0, 0.0 ) + max( ${liftUniform} - max( ndl0, 0.0 ), 0.0 );
          irr += sunDiff * directionalLights[ 0 ].color * sunVis;
          for ( int i = 1; i < NUM_DIR_LIGHTS; i ++ ) {
            irr += saturate( dot( normal, directionalLights[ i ].direction ) ) * directionalLights[ i ].color;
          }
        }
        #endif${diffuseLocalLights('irr')}
        gl_FragColor = vec4( diffuseColor.rgb * irr * RECIPROCAL_PI + totalEmissiveRadiance, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        return;
      }
      #include <lights_physical_fragment>`,
    );
  if (dropPointShadows) withoutPointLightShadows(shader);
}

/**
 * Patches a high-roughness non-metallic `MeshStandardMaterial` architectural or natural surface shader with a per-pixel
 * diffuse lighting path for performance-aimed devices: keeps bump-mapped normals, ambient, hemisphere, analytical sky/ground
 * IBL (`uEnvSky`/`uEnvGround`, avoiding per-pixel PMREM cube reads), optional extra night irradiance and local sky occlusion
 * (`skyOpen(normal)`), directional sun with `sunShadow()` skipped on backfaces, diffuse local point and spot lights, emissive
 * windows/lamps, tonemapping and fog/haze, while dropping GGX specular, multiscattering and point-light cubemap shadows.
 *
 * @param {THREE.WebGLProgramParametersWithUniforms} shader Shader parameters handed to `onBeforeCompile`.
 * @param {Record<string, { value: unknown }>} uniforms Uniform entries (`uEnvSky`, `uEnvGround` or custom names).
 * @param {object} [options]
 * @param {string} [options.envSkyUniform='uEnvSky'] Analytical upper-hemisphere IBL irradiance uniform name.
 * @param {string} [options.envGroundUniform='uEnvGround'] Analytical lower-hemisphere IBL irradiance uniform name.
 * @param {string | null} [options.skyOpenExpr=null] Optional local sky-occlusion expression (e.g. `'skyOpen(normal)'`).
 * @param {string} [options.extraIrradiance=''] Optional GLSL modifying `irradiance` before `skyOpenExpr` (e.g. night wall lift).
 * @param {boolean} [options.dropPointShadows=true] Strip point-light shadow varyings and reads from the program.
 * @param {boolean} [options.oneTapShadow=false] Sample the sun shadow map with a single hardware-filtered comparison tap instead of
 *   multi-tap PCF.
 * @param {string} [options.extraOutgoing=''] Shader text that adds light of its own at the end.
 * @param {string | null} [options.leastSunExpr=null] A shader expression: the least share of the sun a surface takes however it is
 *   turned.
 */
export function patchMatteSurfaceLight(
  shader,
  uniforms,
  {
    envSkyUniform = 'uEnvSky',
    envGroundUniform = 'uEnvGround',
    skyOpenExpr = null,
    extraIrradiance = '',
    extraOutgoing = '',
    leastSunExpr = null,
    dropPointShadows = true,
    oneTapShadow = false,
  } = {},
) {
  Object.assign(shader.uniforms, uniforms);
  const shadowExpr = oneTapShadow ? 'leanSunShadow()' : 'sunShadow()';
  const shadowGuard = oneTapShadow
    ? 'defined( LEAN_SUN_SHADOW )'
    : 'defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )';
  const injectOneTap = oneTapShadow && !shader.fragmentShader.includes('leanSunShadow(');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec3 ${envSkyUniform}, ${envGroundUniform};`)
    .replace(
      '#include <clipping_planes_pars_fragment>',
      injectOneTap ? `#include <clipping_planes_pars_fragment>\n${ONE_TAP_SHADOW_GLSL}` : '#include <clipping_planes_pars_fragment>',
    )
    .replace(
      '#include <lights_physical_fragment>',
      `{
        vec3 irradiance = ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          irradiance += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal );
          irradiance += mix( ${envGroundUniform}, ${envSkyUniform}, 0.5 + 0.5 * dot( normal, hemisphereLights[ 0 ].direction ) );
        #else
          irradiance += ${envSkyUniform};
        #endif
        ${extraIrradiance}
        ${skyOpenExpr ? `irradiance *= (${skyOpenExpr});` : ''}
        float sunSeen = 1.0;
        #if NUM_DIR_LIGHTS > 0
        {
          float ndl0 = ${leastSunExpr ? `max( dot( normal, directionalLights[ 0 ].direction ), ${leastSunExpr} )` : 'dot( normal, directionalLights[ 0 ].direction )'};
          if ( ndl0 > 0.0 ) {
            #if ${shadowGuard}
              sunSeen = receiveShadow ? ${shadowExpr} : 1.0;
            #endif
            irradiance += ndl0 * directionalLights[ 0 ].color * sunSeen;
          }
          for ( int i = 1; i < NUM_DIR_LIGHTS; i ++ ) {
            irradiance += saturate( dot( normal, directionalLights[ i ].direction ) ) * directionalLights[ i ].color;
          }
        }
        #endif${diffuseLocalLights('irradiance')}
        vec3 outgoingLight = diffuseColor.rgb * irradiance * RECIPROCAL_PI + totalEmissiveRadiance;
        ${extraOutgoing}
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        return;
      }
      #include <lights_physical_fragment>`,
    );
  if (dropPointShadows) withoutPointLightShadows(shader);
}

const METALLIC_MULTISCATTERING =
  'computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );';
const GUARDED_METALLIC_MULTISCATTERING = `if ( material.metalness > 0.0 ) ${METALLIC_MULTISCATTERING}`;

const _indoorEnv = new Color();

/**
 * Sets the analytical irradiance the matte light patches read (`uEnvSky`, `uEnvGround`, whichever the uniforms hold) from the
 * day's sky: the sky term leans from the horizon toward the zenith and brightens a little by day, and a room blends it toward
 * its hemisphere colour. Called once a frame by the day cycle; allocates nothing.
 *
 * @param {{ uEnvSky?: { value: Color }, uEnvGround?: { value: Color } }} uniforms The shared surface uniforms.
 * @param {{ horizon: Color, zenith: Color }} sky The day's horizon and zenith colours.
 * @param {{ color: Color, groundColor: Color }} hemi The hemisphere light (its sky colour for rooms, its ground colour below).
 * @param {object} now
 * @param {number} now.scale Irradiance scale (π times the scene's environment intensity).
 * @param {number} now.day Daylight, 0 at night to 1 by day.
 * @param {number | null} now.indoor How far a room pulls the sky term toward its hemisphere colour, or null out of doors.
 * @param {import('three').Vector4 | null} [now.returned] What sunlit ground throws back into the shade (`setReturnedLight`).
 * @param {Color | null} [now.glow] The radiance of the ground below, in place of the hemisphere's ground colour (`layGroundGlow`).
 */
export function updateMatteEnvironment(uniforms, sky, hemi, { scale, day, indoor, returned, glow }) {
  if (uniforms.uEnvSky) {
    uniforms.uEnvSky.value
      .copy(sky.horizon)
      .lerp(sky.zenith, SKY_MEAN)
      .multiplyScalar(scale * (1 + 0.15 * day));
    if (returned) layReturnedLight(uniforms.uEnvSky.value, returned);
    if (indoor !== null) uniforms.uEnvSky.value.lerp(_indoorEnv.copy(hemi.color).multiplyScalar(scale), indoor);
  }
  if (!uniforms.uEnvGround) return;
  if (glow) uniforms.uEnvGround.value.copy(glow).multiplyScalar(scale);
  else uniforms.uEnvGround.value.copy(hemi.groundColor).multiplyScalar(0.65 * scale);
}

/**
 * Skips the metallic multiscattering computation only when a material has no metallic share. At zero metalness its result is
 * multiplied by zero, so the dielectric and mixed paths keep their original arithmetic and the lighting sum is unchanged. A
 * diagnostic cut for the near-light probe: measured on the phone it gained nothing, so no material installs it.
 *
 * @param {string} text `lights_physical_pars_fragment` shader text.
 * @returns {string} The text with the metallic calculation behind a zero-metalness test.
 */
export function skipUnusedMetallicMultiscattering(text) {
  if (text.includes(GUARDED_METALLIC_MULTISCATTERING)) return text;
  if (!text.includes(METALLIC_MULTISCATTERING)) throw new Error('surface-light: Three.js multiscattering chunk not as expected');
  return text.replace(METALLIC_MULTISCATTERING, GUARDED_METALLIC_MULTISCATTERING);
}
