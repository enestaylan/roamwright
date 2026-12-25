/**
 * How a land's ground is lit, and what the weather makes of it: the sun low over it, the horizon's shadow, the sky it sees, the clouds'
 * shadows, and the dark sheen after rain. Every ground of a world takes the same, or two of them that meet show a seam in the light.
 *
 * ```js
 * import { createGroundLight, groundWeatherGLSL } from 'roamwright/rendering/land/ground-light.js';
 *
 * const lightGround = createGroundLight({
 *   uniforms: { uGroundLift: { value: 0.2 }, uEnvSky: { value: [0.4, 0.5, 0.6] }, uEnvGround: { value: [0.2, 0.18, 0.15] } },
 * });
 * // an `after` step of createLandMaterial, whose emissivemap_fragment layer ends with groundWeatherGLSL()
 * ```
 *
 * @level matter
 * @need the light of a low sun and the weather on a ground of my own
 * @module
 */

import { patchGroundPhotographicLight, patchMatteGroundLight, wetSurface } from '../materials/surface-light.js';
import { groundBumpGLSL } from './terrain-rock.js';

/** How much a dry soil shines beside a smooth surface, as a shader expression of its roughness: wet ground and rock shine as they are. */
export const SOIL_SHINE = 'mix(1.0, 0.07, smoothstep(0.35, 0.85, roughnessFactor))';

/** What rain makes of a ground: how much of its colour the water takes, how rough the standing water is, and where it stands. */
export const GROUND_WETNESS = Object.freeze({ darkening: '0.3 * up', roughness: '0.4', sheen: '0.55' });

/**
 * Makes the step that lights a ground, for the `after` of `createLandMaterial`. The ground's vertex shader hands on `vHorizonSun`
 * (`geometry/land/horizon-angles.js`).
 * @param {object} options
 * @param {Record<string, { value: unknown }>} options.uniforms - `uGroundLift`, how far a low sun lights ground turned away from it, and
 *   `uEnvSky` and `uEnvGround`, the sky's light from above and from below, which the matte light reads.
 * @param {(shader: object) => void} [options.skyOpenness] - A step that gives the shader `skyOpen(normal)`, how much of the sky a place sees
 *   (`createSkyOcclusionShader`'s `patch`): the ground of a lane sees less than a square's. The matte light needs it.
 * @param {() => boolean} [options.matte] - Whether the ground is lit without any shine or fine relief and with one reading of the shadow, for
 *   a device that is short of time; asked as the program is built. Never when omitted.
 * @returns {(shader: object) => void} The step.
 */
export function createGroundLight({ uniforms: { uGroundLift, uEnvSky, uEnvGround }, skyOpenness = () => {}, matte = () => false }) {
  return shader => {
    if (matte()) {
      // the fine relief's slopes are read from pixel to pixel: without them the compiler drops the whole height they are taken from
      shader.fragmentShader = shader.fragmentShader.replace(groundBumpGLSL, '');
      skyOpenness(shader);
      patchMatteGroundLight(
        shader,
        { uGroundLift, uEnvSky, uEnvGround },
        { horizonExpr: 'vHorizonSun', skyOpenExpr: 'skyOpen(normal)', oneTapShadow: true },
      );
      return;
    }
    patchGroundPhotographicLight(shader, { uGroundLift }, { soilSpecularExpr: SOIL_SHINE, horizonExpr: 'vHorizonSun' });
    skyOpenness(shader);
  };
}

/**
 * The clouds' shadows drifting over a ground by day, and its dark, slightly glossy look after rain, as the last step of its colour. The
 * shader's head holds `cloudShade(xz)` (a cloud field's `shadowGLSL`) and `uDamp`, how wet the land is, 0 to 1.
 * @param {object} [wetness=GROUND_WETNESS] - What rain makes of it, each a shader expression.
 * @param {string} [wetness.darkening] - How much of its colour the water takes.
 * @param {string} [wetness.roughness] - How rough standing water is.
 * @param {string} [wetness.sheen] - How much of that roughness level ground takes.
 * @returns {string} The step's GLSL.
 */
export const groundWeatherGLSL = (wetness = GROUND_WETNESS) => `/* glsl */
      diffuseColor.rgb *= cloudShade(vWP.xz);      // the clouds' shadows drift over the land by day
      ${wetSurface({ dampness: 'uDamp', ...GROUND_WETNESS, ...wetness })}      // after rain the ground lies dark and a little glossy`;
