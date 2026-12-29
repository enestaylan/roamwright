/**
 * The grain of a wide ground, as the first step of its shader's colour: one texture of soil read at three scales and on two lattices turned
 * against it, so that its repeat never shows, neither underfoot nor from the air. It leaves `d1`, `d2` and `d3` (the fine, middle and broad
 * grain), `dryness` (how parched the reach is) and `turned` for the steps after it, and `uvDx`, `uvDy`, `groundX` and `groundY`, how far
 * the texture and the ground run across a pixel, taken before any branch so that a reading left out leaves the others' filtering exact.
 *
 * The shader says how the texture is read: `grainAt(uv, dx, dy)` inside a branch and `grainOver(uv, dx, dy)` outside any.
 * {@link NEAR_GRAIN_GLSL} is for ground seen from a walker's height, {@link FAR_GRAIN_GLSL} for a plain that always lies far off.
 *
 * ```js
 * const step = groundGrainGLSL({ half: 450 }); // for a land 900 metres wide
 * ```
 *
 * @level matter
 * @need a wide ground whose texture does not repeat before the eye
 * @module
 */

import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/** The mean of the ground's grain texture (`rendering/sky/cloud-field.js`), which a grain too small to be told goes over into. */
export const GRAIN_MEAN = Object.freeze([0.726, 0.71, 0.662]);

/** What a ground's colour is multiplied by in its greenest and in its driest reaches. */
export const GRAIN_REACHES = Object.freeze({ green: [0.84, 0.92, 0.84], dry: [1.14, 1.04, 0.9] });

/** Reads the grain through the card's own filter, sharp along the view's long axis. */
export const NEAR_GRAIN_GLSL = `#define grainAt(uv, dx, dy) textureGrad(map, uv, dx, dy)
#define grainOver(uv, dx, dy) texture2D(map, uv)`;

/** Reads the grain by the broad side of each pixel alone: a plain a few hundred metres off shows no more, and is drawn for less. */
export const FAR_GRAIN_GLSL = `/* glsl */
      vec4 plainGrain(sampler2D grain, vec2 uv, vec2 dx, vec2 dy) {
        float span = max(dot(dx, dx), dot(dy, dy));
        float mip = 0.5 * log2(max(span, 1e-12)) + log2(float(textureSize(grain, 0).x));
        return textureLod(grain, uv, max(0.0, mip));
      }
      #define grainAt(uv, dx, dy) plainGrain(map, uv, dx, dy)
      #define grainOver grainAt`;

/**
 * The step itself. With `GROUND_PAST` defined, the ground past a land's border has lush and dry reaches of its own, and the grain's go
 * over into their mean over the first metres past it; with `GROUND_FAR` too, they are not read at all.
 * @param {object} options
 * @param {number} options.half - Metres from the land's middle to its border.
 * @param {{ green: number[], dry: number[] }} [options.reaches=GRAIN_REACHES] - What the colour is multiplied by where it is greenest and
 *   where it is driest.
 * @returns {string} The step's GLSL, for the start of a `map_fragment` layer.
 */
export const groundGrainGLSL = ({ half, reaches = GRAIN_REACHES }) => `/* glsl */
      vec2 uvDx = dFdx(vMapUv), uvDy = dFdy(vMapUv);
      vec2 groundX = dFdx(vWP.xz), groundY = dFdy(vWP.xz);       // pixel footprints taken outside every branch so skipped reads keep exact filtering
      float uvSpan = length(abs(uvDx) + abs(uvDy));
      // from high up a grain is only as many pixels across as would show it repeat: it goes over into its own mean first, and is read no more
      const vec3 GRAIN_MEAN = ${glslVec3(GRAIN_MEAN)};
      vec3 d1 = GRAIN_MEAN, d2 = GRAIN_MEAN, d3 = grainOver(vMapUv * 0.0237 + 0.11, uvDx * 0.0237, uvDy * 0.0237).rgb;
      if (uvSpan < 0.045) d1 = mix(grainAt(vMapUv, uvDx, uvDy).rgb, GRAIN_MEAN, smoothstep(0.015, 0.045, uvSpan));
      if (uvSpan * 0.171 < 0.045) d2 = mix(grainAt(vMapUv * 0.171 + 0.37, uvDx * 0.171, uvDy * 0.171).rgb, GRAIN_MEAN, smoothstep(0.015, 0.045, uvSpan * 0.171));
      diffuseColor.rgb *= d1 * d2 * d3 * 3.4;
      // two more reads of the same grain on lattices turned by whole-number rotations, sharing no axis with the map's own, so that
      // its repeat never lines up into a grid seen from the air
      const mat2 TURN_A = mat2(1.0, 2.0, 2.0, -1.0) / 512.0, TURN_B = mat2(3.0, 1.0, -1.0, 3.0) / 256.0;
      float dryness = GRAIN_MEAN.r, turned = 0.0;
#ifdef GROUND_PAST
#ifndef GROUND_FAR
      // past the border the open country has lush and dry reaches of its own: the grain's go over into their mean, and are read no more
      float ownReaches = 1.0 - smoothstep(20.0, 120.0, max(abs(vWP.x), abs(vWP.z)) - ${glslFloat(half)});
      if (ownReaches > 0.0) {
        dryness = mix(dryness, grainAt(vWP.xz * 0.00173 + 0.3, groundX * 0.00173, groundY * 0.00173).r, ownReaches);
        turned = ownReaches * (grainAt(TURN_A * vWP.xz, TURN_A * groundX, TURN_A * groundY).g - grainAt(TURN_B * vWP.xz, TURN_B * groundX, TURN_B * groundY).g);
      }
#endif
#else
      dryness = grainOver(vWP.xz * 0.00173 + 0.3, groundX * 0.00173, groundY * 0.00173).r;
      turned = grainOver(TURN_A * vWP.xz, TURN_A * groundX, TURN_A * groundY).g - grainOver(TURN_B * vWP.xz, TURN_B * groundX, TURN_B * groundY).g;
#endif
      diffuseColor.rgb *= mix(${glslVec3(reaches.green)}, ${glslVec3(reaches.dry)}, dryness);       // drier and greener reaches
      diffuseColor.rgb *= 1.0 + 0.3 * turned; // the difference of two reads of one channel: 1 on average, so no ground is lighter or darker for it`;
