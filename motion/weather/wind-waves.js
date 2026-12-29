/**
 * The wind waves of open water and streams: the slope field the water shader lights and a hull rides, as a spectrum of plane waves.
 *
 * Two or three plane waves of like slope crossing make a lattice: the sun's or the moon's glitter then picks out its cells
 * as rows of chevrons and checker steps, and from high up the water tiles in a woven repeat. So the spectrum is dense
 * (about one and a half waves to each doubling of frequency, so four or more of like slope are resolved together), each wave
 * turns from the last by the golden angle (no two run near one heading), their frequencies step by a ratio that is no simple
 * fraction, and each wave's phase drifts by its own share of two slow fields across the water, so the way any two waves
 * meet changes every few hundred metres and nothing repeats at any height.
 *
 * A wave's phase is worked out in turns within a tile of {@link WAVE_TILE} metres: every wave makes a whole number of turns
 * across it, so the tile's seams are seamless, and a world kilometres from its origin keeps the phase exact in 32-bit
 * floats (at 50 km a short wave's phase, written out in radians, would round to steps of a tenth of a radian).
 *
 * ```js
 * const at = waterWarp(4, 2, seconds, [0, 0]);
 * const gust = waterGust(at[0], at[1], seconds); // 0.5 to 1.1
 * ```
 *
 * @level matter
 * @need how high and how fast the waves of a lake run in the wind
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';

// Waves run at this share of deep-water speed (omega = sqrt(g k)): slower reads calmer at the scale the world is seen at.
const SPEED_SHARE = 0.56;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // radians
const FIRST_HEADING = 0.6435; // radians: the longest wave runs along (0.8, 0.6)
const LONGEST = 0.27; // rad/m: a 23 m wave
const STEP = 1.62; // frequency ratio between neighbours
const WAVES = 11;
/** The tile (metres) the waves' phases are worked out in: each wave makes whole turns across it. */
export const WAVE_TILE = 2048;
// From this frequency (rad/m) up the waves are worked out only near the eye, where they are more than shimmer.
const NEAR_FROM = 10;
// The summed slope variance (0.5 · slope² over the waves): the water's overall roughness and the width of its glitter. The
// shorter waves are a little less steep (each wave's slope goes as its frequency to SLOPE_TILT).
const TOTAL_VARIANCE = 0.0187,
  SLOPE_TILT = -0.05;
/** The slow drift fields' wave vectors (rad/m, wavelengths near 300 m) and drift rates (rad/s). */
export const DRIFT_FIRST = [0.0123, 0.0171],
  DRIFT_SECOND = [-0.0157, 0.0109],
  DRIFT_RATES = [0.031, -0.027];
// How far a wave's phase drifts (radians, at most): a short wave's by a full half turn; a long wave's by less, so that its
// local wavelength (bent by the drift field's slope, about 0.021 rad/m) stays within a fifth of its own.
const DRIFT_MOST = Math.PI,
  DRIFT_PER_FREQUENCY = 8;

/**
 * A number as the shader is given it: to so many places behind the point.
 * @param {number} value
 * @param {number} [places=5]
 * @returns {number}
 */
export const rounded = (value, places = 5) => Number(value.toFixed(places));

const tilts = Array.from({ length: WAVES }, (_, index) => STEP ** (index * SLOPE_TILT));
const LONGEST_SLOPE = Math.sqrt((2 * TOTAL_VARIANCE) / tilts.reduce((sum, tilt) => sum + tilt * tilt, 0));
/**
 * The waves the wind makes on open water, longest first, chosen so that they fit a repeating square without a seam and never line up:
 * `turns` (whole turns across the tile, along x and z), `frequency` (rad/m), `speed` (rad/s), `slope` (peak slope), `drift` (radians of
 * phase per unit of each slow field), and whether it is worked out only `near` the eye. The page and the shader read the same list.
 * @type {ReadonlyArray<{ turns: [number, number], frequency: number, speed: number, slope: number, drift: [number, number], near: boolean }>}
 */
export const WIND_WAVES = Object.freeze(
  Array.from({ length: WAVES }, (_, index) => {
    const wanted = LONGEST * STEP ** index,
      heading = FIRST_HEADING + index * GOLDEN_ANGLE,
      turns = [Math.round((wanted * Math.cos(heading) * WAVE_TILE) / TAU), Math.round((wanted * Math.sin(heading) * WAVE_TILE) / TAU)],
      frequency = (Math.hypot(turns[0], turns[1]) * TAU) / WAVE_TILE,
      reach = Math.min(DRIFT_MOST, DRIFT_PER_FREQUENCY * frequency),
      // each wave's share of the two drift fields turns by its own angle (a different golden step), so no two share one
      driftAngle = index * GOLDEN_ANGLE * 1.618 + 1.1;
    return Object.freeze({
      turns: Object.freeze(turns),
      frequency: rounded(frequency),
      speed: rounded(SPEED_SHARE * Math.sqrt(GRAVITY * frequency), 4),
      slope: rounded(LONGEST_SLOPE * (frequency / LONGEST) ** SLOPE_TILT),
      drift: Object.freeze([rounded(reach * Math.cos(driftAngle), 4), rounded(reach * Math.sin(driftAngle), 4)]),
      near: frequency >= NEAR_FROM,
    });
  }),
);

/** The water's position warped, before its waves are worked out: the crests of a plane wave bend a little across the water. */
export const WATER_WARP_GLSL =
  'vec2 p = vW.xz + 1.7 * vec2(sin(vW.z * 0.071 + uTime * 0.09) + 0.6 * sin(vW.z * 0.23 - vW.x * 0.11), cos(vW.x * 0.063 - uTime * 0.07) + 0.6 * cos(vW.x * 0.19 + vW.z * 0.13));';
/**
 * {@link WATER_WARP_GLSL} on the page: writes the warped position of (x, z) at `time` seconds into `out`.
 *
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @param {number} time The clock, seconds.
 * @param {number[]} out Written to.
 * @returns {number[]} `out`.
 */
export function waterWarp(x, z, time, out) {
  out[0] = x + 1.7 * (Math.sin(z * 0.071 + time * 0.09) + 0.6 * Math.sin(z * 0.23 - x * 0.11));
  out[1] = z + 1.7 * (Math.cos(x * 0.063 - time * 0.07) + 0.6 * Math.cos(x * 0.19 + z * 0.13));
  return out;
}
/**
 * The two slow drift fields `windWavesGlsl` (rendering/water/water-waves.js) reads as `waveDrift`, on the page, into `out`.
 *
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @param {number} time The clock, seconds.
 */
export function waveDrift(x, z, time, out) {
  out[0] = Math.sin(x * DRIFT_FIRST[0] + z * DRIFT_FIRST[1] + time * DRIFT_RATES[0]);
  out[1] = Math.sin(x * DRIFT_SECOND[0] + z * DRIFT_SECOND[1] + time * DRIFT_RATES[1]);
  return out;
}
/**
 * Wind gusts darkening patches of water: three slanted trains at no simple ratio (a product of an x and a z wave laid a
 * checkerboard of calm and rough squares, plain from altitude). `gust` runs over about -1.5 to 1.5.
 */
export const WATER_GUST_GLSL = `float gust = 0.55 * (sin(dot(p, vec2(0.0131, 0.0047)) + uTime * 0.05) + sin(dot(p, vec2(-0.0063, 0.0152)) - uTime * 0.04))
                   + 0.45 * sin(dot(p, vec2(0.031, -0.022)) + uTime * 0.07);`;
/**
 * How strongly the waves stand at the warped position (px, pz) under {@link WATER_GUST_GLSL}'s gusts: the shader's wave scale on open
 * water.
 *
 * @param {number} time The clock, seconds.
 * @returns {number} The scale, 0.5 to 1.1.
 */
export function waterGust(px, pz, time) {
  const gust =
      0.55 * (Math.sin(px * 0.0131 + pz * 0.0047 + time * 0.05) + Math.sin(px * -0.0063 + pz * 0.0152 - time * 0.04)) +
      0.45 * Math.sin(px * 0.031 - pz * 0.022 + time * 0.07),
    share = Math.min(1, Math.max(0, (gust + 0.8) / 1.7));
  return 0.5 + 0.6 * share * share * (3 - 2 * share);
}

/** The slope variance (0.5 · slope²) of the whole spectrum: what the water's roughness is when no wave is resolved. */
export const WIND_WAVE_VARIANCE = WIND_WAVES.reduce((sum, wave) => sum + 0.5 * wave.slope * wave.slope, 0);
