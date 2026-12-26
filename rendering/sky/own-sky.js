/**
 * A space's own sky laid over the hour's (an otherworld's grey air, golden glare or green deep): `createDayCycle` reads it from a
 * space's `env.sky` and blends each colour it names in by its share, so the hour still turns the light under it.
 *
 * @level world
 * @module
 */

import * as THREE from 'three';
import { lerp } from '../../math/numbers/scalar.js';

/**
 * A space's own sky, laid over the hour's: every colour is linear RGB and optional, blended in by `share`.
 * @typedef {object} OwnSky
 * @property {number[]} [zenith] - The sky overhead.
 * @property {number[]} [horizon] - The sky at the horizon, and the haze and fog, which take the horizon's colour.
 * @property {number[]} [sun] - The sun's light (the moon keeps its own).
 * @property {number[]} [ambient] - The light from the sky on what faces up.
 * @property {number[]} [ground] - The light thrown back from the ground on what faces down.
 * @property {number} [share=1] - How much of these colours replaces the hour's (0 none, 1 all).
 * @property {number} [light=1] - A factor on the sun's and moon's strength: below 1 for a sourceless, shadowless air.
 * @property {number} [ambientLight=1] - A factor on the sky's light.
 * @property {boolean} [followHour=false] - When true, fades the own sky out as daylight falls so night falls naturally.
 */

const scratch = new THREE.Color();
const blend = (color, rgb, share) => rgb && color.lerp(scratch.setRGB(rgb[0], rgb[1], rgb[2]), share);
const ownShare = (own, day) => (own.share ?? 1) * (own.followHour ? day : 1);

/**
 * Blends a space's own zenith, horizon and sunlight into the hour's (`env.zenith`, `env.horizon`, `env.sunCol`, THREE.Colors).
 * @param {{ zenith: THREE.Color, horizon: THREE.Color, sunCol: THREE.Color }} env
 * @param {OwnSky} own
 * @param {number} [day=1] Daylight factor in [0, 1] used when `own.followHour` is enabled.
 */
export function layOwnSky(env, own, day = 1) {
  const share = ownShare(own, day);
  blend(env.zenith, own.zenith, share);
  blend(env.horizon, own.horizon, share);
  blend(env.sunCol, own.sun, share);
}

/**
 * Blends a space's own sky light and ground bounce into a hemisphere light and returns the ambient strength scaled by its factor.
 * @param {THREE.HemisphereLight} hemi
 * @param {OwnSky} own
 * @param {number} ambient The hour's ambient strength.
 * @param {number} [day=1] Daylight factor in [0, 1] used when `own.followHour` is enabled.
 * @returns {number}
 */
export function layOwnLight(hemi, own, ambient, day = 1) {
  const share = ownShare(own, day);
  blend(hemi.color, own.ambient, share);
  blend(hemi.groundColor, own.ground, share);
  const factor = own.followHour ? lerp(1, own.ambientLight ?? 1, day) : (own.ambientLight ?? 1);
  return ambient * factor;
}
