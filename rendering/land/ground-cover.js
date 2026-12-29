/**
 * What lies on a ground's soil within a few score metres of the eye, as steps of the ground's shader: the finest grain and its relief,
 * tufts and grit where the land's cover map has plants, bare soil or scree, the bottom of a lake under its water, and the light of lamps.
 * The steps stand in a `map_fragment` layer after `groundGrainGLSL` (`ground-grain.js`).
 *
 * ```js
 * const step = groundCoverGLSL({ points: 512, size: 900 });
 * ```
 *
 * @level matter
 * @need tufts, grit and small plants on the ground near by, drawn by the shader
 * @module
 */

import { glslVec3 } from '../gpu/glsl-literal.js';

/** What plants multiply the ground's colour by, in the gaps between them and on them; the earth at the foot of rock, in linear light. */
export const COVER_TONES = Object.freeze({ gaps: [0.72, 0.79, 0.69], plants: [1.18, 1.12, 0.94], earth: [0.2, 0.16, 0.115] });

/** Reads the fleck, the ground's grain at two paces, unless a step before has. */
export const READ_FLECK = 'if (!hasFleck) { fleck = textureGrad(map, fleckUv, fleckDx, fleckDy).r; hasFleck = true; }';

/** Reads the grit, the same grain at a hand's breadth, unless a step before has. */
export const READ_GRIT = 'if (!hasGrit) { grit = textureGrad(map, gritUv, groundX * 2.4, groundY * 2.4).g; hasGrit = true; }';

/**
 * The step that draws the fine grain, its relief `gTH`, and what grows and lies on it. It leaves `vd`, metres from the eye, `d0`, the finest
 * grain, with `hasD0`, and `fleck` and `grit` for the steps after it.
 * @param {object} cover - The map `uLandCover` over the whole land: damp grass, bare soil, scree and scrub in its four channels.
 * @param {number} cover.points - Its texels along a side.
 * @param {number} cover.size - Metres along a side of the land, from its first texel to its last.
 * @param {object} [tones=COVER_TONES] - The colours of the cover: `gaps` and `plants`.
 * @returns {string} The step's GLSL.
 */
export const groundCoverGLSL = ({ points, size }, { gaps, plants } = COVER_TONES) => `/* glsl */
      float vd = length(vViewPosition), close = 1.0 - smoothstep(6.0, 40.0, vd);
      // the grain's relief, each scale gone before its bumps are smaller than a pixel: read sharper than that along the view's
      // long axis (a slope seen side-on, a crater's far side), its slopes from pixel to pixel lay over the ground as a stipple
      float fine0 = 1.0 - smoothstep(0.05, 0.2, uvSpan * 5.3), fine1 = 1.0 - smoothstep(0.05, 0.2, uvSpan);
      vec2 fineUv = vMapUv * 5.3 + 0.21;
      vec3 d0 = vec3(0.0);
      bool hasD0 = close > 0.0 || fine0 > 0.0;
      if (hasD0) d0 = textureGrad(map, fineUv, uvDx * 5.3, uvDy * 5.3).rgb;
      diffuseColor.rgb *= mix(vec3(1.0), d0 * 1.5, close);
      gTH = mix(0.45, dot(d0, vec3(0.3)), fine0) + mix(0.3, dot(d1, vec3(0.2)), fine1); // to their means (texels about 0.5)
      vec2 fleckUv = vWP.xz * vec2(0.47, 0.63) + d2.rg * 0.2, fleckDx = dFdx(fleckUv), fleckDy = dFdy(fleckUv);
      vec2 gritUv = vWP.xz * 2.4 + 0.44;
      float fleck = 0.0, grit = 0.0, localDetail = 1.0 - smoothstep(35.0, 165.0, vd);
      bool hasFleck = false, hasGrit = false;
      if (localDetail > 0.0) {
        vec4 cover = textureLod(uLandCover, 0.5 + vWP.xz * (${points - 1}.0 / (${points}.0 * ${size.toFixed(1)})), 0.0);
        float grainShare = cover.g * 0.44 + cover.b * 0.76;
        if (cover.r > 0.0 || grainShare > 0.0) {
          fleck = textureGrad(map, fleckUv, fleckDx, fleckDy).r; hasFleck = true;
          if (cover.r > 0.0) {
            float plants = smoothstep(0.32, 0.71, fleck + cover.r * 0.13);
            diffuseColor.rgb *= mix(vec3(1.0), mix(${glslVec3(gaps)}, ${glslVec3(plants)}, plants), cover.r * localDetail);
            gTH += plants * cover.r * 0.24 * localDetail;
          }
          if (grainShare > 0.0) {
            grit = textureGrad(map, gritUv, groundX * 2.4, groundY * 2.4).g; hasGrit = true;
            float grains = smoothstep(0.47, 0.69, fleck * 0.63 + grit * 0.37);
            diffuseColor.rgb *= 1.0 + (grains - 0.4) * grainShare * localDetail;
            gTH += grains * (cover.g * 0.21 + cover.b * 0.5) * localDetail;
          }
        }
      }`;

/**
 * Takes the place of Three's direct lights where `LAKE_BED` is defined: a lake's bottom, under its water, takes the light plainly, without
 * shine or relief, and the shader ends there.
 */
export const LAKE_BED_LIGHT = `/* glsl */
#ifdef LAKE_BED
      {                                                  // a block of its own: the fog chunk declares its variables, and runs again in the code after (never reached here)
        vec3 irr = ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          irr += getHemisphereLightIrradiance(hemisphereLights[0], normal);
        #endif
        #if NUM_DIR_LIGHTS > 0
          float sunVis = 1.0;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            sunVis = receiveShadow ? sunShadow() : 1.0;
          #endif
          irr += saturate(dot(normal, directionalLights[0].direction)) * directionalLights[0].color * sunVis;
          for (int i = 1; i < NUM_DIR_LIGHTS; i++) irr += saturate(dot(normal, directionalLights[i].direction)) * directionalLights[i].color;
        #endif
        gl_FragColor = vec4(diffuseColor.rgb * irr * RECIPROCAL_PI + totalEmissiveRadiance, 1.0);
        #include <fog_fragment>
        return;
      }
      #endif
      #include <lights_physical_fragment>`;

/**
 * The step that lets a town's lamps light the ground round them by night, from a baked map of their light: `uLampMap` over the rectangle
 * `uLampR`, with `uNight`, how far on the night is, and `uGas`, the lamps' colour.
 */
export const LAMP_LIGHT = `if (uNight > 0.01) { vec2 luv = (vWP.xz - uLampR.xy) * uLampR.zw; if (luv.x > 0.0 && luv.x < 1.0 && luv.y > 0.0 && luv.y < 1.0) totalEmissiveRadiance += uGas * diffuseColor.rgb * (texture2D(uLampMap, luv).r * uNight * 4.0); }`;
