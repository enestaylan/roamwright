export const wetSurface = ({ dampness, darkening, roughness, sheen }) => `/* glsl */
if (${dampness} > 0.0) { float up = clamp(dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0); diffuseColor.rgb *= 1.0 - ${dampness} * ${darkening}; roughnessFactor = mix(roughnessFactor, ${roughness}, ${dampness} * up * ${sheen}); }`;

// Backlighting from the first hemisphere and directional light, with optional forward scattering. With `shadowed`, the sun's
// share is taken away where the surface lies in the sun's shadow: a leaf lit from behind glows only when the sun reaches it.
// Three.js's own lights test the shadow only on faces turned toward the sun, so a face turned away (the one that takes this
// light) reads it here, and only then; it needs `sunShadow()` (installFarShadowShader, far-shadow.js).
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
            liftVis = ndlGround > 0.0 ? sunSeen : ( receiveShadow && horVis > 0.001 ? sunShadow() * horVis : horVis );
          #endif
          float liftTerm = max(${liftUniform} - max(ndlGround, 0.0), 0.0) * RECIPROCAL_PI;
          reflectedLight.directDiffuse += liftTerm * directionalLights[ 0 ].color * material.diffuseContribution * liftVis;
        }
      }
      #endif`,
    );
}

const METALLIC_MULTISCATTERING =
  'computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );';
const GUARDED_METALLIC_MULTISCATTERING = `if ( material.metalness > 0.0 ) ${METALLIC_MULTISCATTERING}`;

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
