/**
 * The wild country that runs on past the edge of a land's sheet, for the ground of the sheet to lay over the look of its border: woods, lush
 * and dry reaches and farms, thinning out up the heights, and an ice field over part of it where a land has one.
 *
 * ```js
 * import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
 * import { createOuterCountry } from 'roamwright/rendering/land/outer-country.js';
 *
 * const outer = createOuterCountry({
 *   country: createWildCountry({ noise: { vnoise: () => 0.5, fbm: () => 0.5 } }),
 *   worldSeed: 7,
 *   tones: { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], canopy: [70, 92, 52], strength: 0.6 },
 *   map: { centre: [0, 0], reach: 4096 },
 *   ice: { x: 0, z: -3000, r: 1800, tone: [0.7, 0.78, 0.85] },
 * });
 * // the `country` of a sheet ground's material (createSheetGround)
 * ```
 *
 * @level place
 * @need woods, farms or ice that run on past the edge of a land's map to the haze
 * @module
 */

import { outerCountryGLSL, outerIceGLSL } from './sheet-edge.js';
import { createWildCountryMap } from './wild-country-map.js';
import { wildCountryGLSL } from './wild-country-surface.js';

/** Metres over the sea between which the last farms thin out, and then the last of the country, above which the land has its own tone. */
export const OUTER_COUNTRY_HEIGHTS = Object.freeze({ farmsTo: Object.freeze([26, 48]), woodsTo: Object.freeze([90, 170]) });

/**
 * Makes the country past one land's edge.
 * @param {object} options - What `wildCountryGLSL` and `createWildCountryMap` take, with:
 * @param {{ x: number, z: number, r: number, tone: number[] }} [options.ice] - An ice field over it: its middle and radius in metres, and
 *   its colour in linear light. None when omitted.
 * @param {number[]} [options.farmsTo] - {@link OUTER_COUNTRY_HEIGHTS}'s for this land.
 * @param {number[]} [options.woodsTo] - The same.
 * @returns {{ glsl: string, step: string, uniforms: object, drawWith: Function, dispose: Function }} The declarations and the step for the
 *   ground's shader, and the country's slow part, drawn once (`createWildCountryMap`).
 */
export function createOuterCountry({ ice, farmsTo = OUTER_COUNTRY_HEIGHTS.farmsTo, woodsTo = OUTER_COUNTRY_HEIGHTS.woodsTo, ...laid }) {
  return {
    glsl: wildCountryGLSL(laid) + (ice ? outerIceGLSL(ice) : ''),
    step: outerCountryGLSL({ farmsTo, woodsTo, hasIce: !!ice }),
    ...createWildCountryMap(laid),
  };
}
