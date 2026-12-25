/**
 * The day on a land's waters, once a frame: the sun and the sky they mirror, the rain and the gusts on them, and the light within them.
 *
 * ```js
 * const within = lightInWater(0, 0.3); // by night, under a moon that gives open ground 0.3 of a clear noon's light
 * const eachFrame = (waters, light) => lightWaters(waters, { ...light, within });
 * ```
 *
 * @level whole
 * @need water that takes the light of the hour, the rain and the wind
 * @module
 */

const NIGHT_SHARE = 0.12, // the least share of the day's light within the water, at night
  DEEP = [0.012, 0.07, 0.085]; // red, green and blue of deep water at noon

/**
 * The light within the water, as a share of a clear noon's: by day as the day goes, by night as much as the moon and the sky throw on the
 * land round it. A fixed share of the day's would leave lakes and rivers black holes in a moonlit land.
 *
 * @param {number} day How much of day it is, 0 to 1.
 * @param {number} open The light on open ground, as a share of a clear noon's.
 * @returns {number}
 */
export const lightInWater = (day, open) => Math.max(NIGHT_SHARE + (1 - NIGHT_SHARE) * day, open);

/**
 * @param {Iterable<{ uniforms: object }>} waters Materials of `createWaterMaterials` (`rendering/water/water-material.js`).
 * @param {object} light
 * @param {number} light.seconds
 * @param {number} light.rain How hard it rains, 0 to 1.
 * @param {number} light.gust
 * @param {THREE.Vector3} light.toSun Towards the light.
 * @param {THREE.Color} light.colour The light's colour,
 * @param {number} light.strength and its strength, as a share of a clear noon's.
 * @param {THREE.Color} light.horizon
 * @param {THREE.Color} light.zenith
 * @param {number} light.within What `lightInWater` gave.
 */
export function lightWaters(waters, { seconds, rain, gust, toSun, colour, strength, horizon, zenith, within }) {
  for (const { uniforms } of waters) {
    uniforms.uTime.value = seconds;
    uniforms.uRain.value = rain;
    uniforms.uGust.value = gust;
    uniforms.uSunDir.value.copy(toSun);
    uniforms.uSunCol.value.copy(colour).multiplyScalar(strength);
    uniforms.uHorizon.value.copy(horizon);
    uniforms.uZenith.value.copy(zenith);
    uniforms.uLum.value = within;
    uniforms.uDeep.value.setRGB(...DEEP).multiplyScalar(within);
  }
}
