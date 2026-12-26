/**
 * The wind waves of open water and streams (motion/weather/wind-waves.js) as the shaders work them out: the slopes a pixel can resolve, the
 * rest of them as roughness, and how high the long ones lift the water.
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { glslFloat } from '../gpu/glsl-literal.js';
import {
  DRIFT_FIRST,
  DRIFT_SECOND,
  DRIFT_RATES,
  WATER_GUST_GLSL,
  WATER_WARP_GLSL,
  WAVE_TILE,
  WIND_WAVES,
  rounded,
} from '../../motion/weather/wind-waves.js';

/** They stand in `motion/weather/wind-waves.js` now; the names stay here for release 0.487.0 alone. */
export {
  WATER_GUST_GLSL,
  WATER_WARP_GLSL,
  WAVE_TILE,
  WIND_WAVES,
  WIND_WAVE_VARIANCE,
  waterGust,
  waterWarp,
  waveDrift,
} from '../../motion/weather/wind-waves.js';

// How much of a wave the pixel resolves: all of it while the wave is over RESOLVED_PIXELS pixel footprints long, none once
// it is under GONE_PIXELS, in a straight ramp between (cheaper than the shader's smooth OW(), and stricter: a wave a few
// pixels long beats with its neighbours into a checker of pixel-sized cells, so its slope goes to the roughness instead).
const RESOLVED_PIXELS = 6.3,
  GONE_PIXELS = 2.4;
const vec2 = (x, y, places = 5) => `vec2(${glslFloat(rounded(x, places))}, ${glslFloat(rounded(y, places))})`;
const variance = waves =>
  rounded(
    waves.reduce((sum, wave) => sum + 0.5 * wave.slope * wave.slope, 0),
    7,
  );

// The ramp in frequency times footprint, from RESOLVED (turn / RESOLVED_PIXELS) to GONE (turn / GONE_PIXELS), written as
// clamp(RAMP_TOP - waveFp · frequency, 0, 1) with waveFp the footprint over the ramp's width: one multiply-add a wave.
const RESOLVED = TAU / RESOLVED_PIXELS,
  GONE = TAU / GONE_PIXELS,
  RAMP_TOP = GONE / (GONE - RESOLVED);
const resolved = wave => `clamp(${glslFloat(rounded(RAMP_TOP, 5))} - waveFp * ${glslFloat(rounded(wave.frequency, 4))}, 0.0, 1.0)`;

// A wave's phase in turns: across the tile, with time and the slow drift, to be wrapped to one turn before its cosine.
const turnsGlsl = ({ turns, speed, drift }) =>
  `dot(waveP, ${vec2(turns[0] / WAVE_TILE, turns[1] / WAVE_TILE, 12)}) + uTime * ${glslFloat(rounded(speed / TAU, 6))} + dot(waveDrift, ${vec2(drift[0] / TAU, drift[1] / TAU, 5)})`;

function waveLine(wave, weight) {
  const [nx, nz] = wave.turns,
    norm = Math.hypot(nx, nz),
    turns = turnsGlsl(wave);
  const term = `${vec2((nx / norm) * wave.slope, (nz / norm) * wave.slope)} * (cos(${glslFloat(rounded(TAU, 7))} * fract(${turns})) * ow)`;
  return [
    `ow = ${resolved(wave)}${weight}; if (ow > 0.0) g += ${term};`,
    `windVar += ${glslFloat(variance([wave]))} * (1.0 - ow * ow);`,
  ].join(' ');
}

/**
 * GLSL for the water shader's `main()`: sums the wind waves' slopes into `vec2 g` and the variance of those the pixel
 * cannot resolve into `float windVar` (LEAN: the slope variance of a filtered wave goes into the roughness, so the glitter
 * keeps its energy as it softens with distance). Reads the warped water position `p`, `vW`, `uTime`, `dist` (metres from
 * the eye) and `fp` (the pixel's footprint on the water, metres).
 * @returns {string}
 */
export function windWavesGlsl() {
  const far = WIND_WAVES.filter(wave => !wave.near),
    near = WIND_WAVES.filter(wave => wave.near);
  const lines = [
    `vec2 g = vec2(0.0), waveP = mod(p, ${glslFloat(WAVE_TILE)}); float windVar = 0.0, ow, waveFp = fp * ${glslFloat(rounded(1 / (GONE - RESOLVED), 6))};`,
    `vec2 waveDrift = vec2(sin(dot(vW.xz, ${vec2(...DRIFT_FIRST)}) + uTime * ${glslFloat(DRIFT_RATES[0])}), sin(dot(vW.xz, ${vec2(...DRIFT_SECOND)}) + uTime * ${glslFloat(DRIFT_RATES[1])}));`,
    ...far.map(wave => waveLine(wave, '')),
    // the short waves fade sooner than the pixel alone asks: beyond a few tens of metres they are only glitter's roughness
    'float nearW = 1.0 / (1.0 + dist * 0.015);',
  ];
  if (near.length) {
    lines.push(`if (${resolved(near[0])} > 0.0) {`);
    lines.push(...near.map(wave => `  ${waveLine(wave, ' * nearW')}`));
    lines.push(`} else windVar += ${glslFloat(variance(near))};`);
  }
  return lines.map(line => `        ${line}`).join('\n');
}

// Waves shorter than this frequency's (rad/m) lift no water that a hull's side would show, and are only light.
const LIFTS_UP_TO = 1.3;
/**
 * GLSL for a vertex shader: adds to `float rise` how high the long wind waves lift the water at `vW`, in metres over its still
 * level, gusts and all, by the very phases {@link windWavesGlsl} lights it with. Reads `vW` and `uTime`.
 * @returns {string}
 */
export function windRiseGlsl() {
  const lines = [
    WATER_WARP_GLSL,
    `vec2 waveP = mod(p, ${glslFloat(WAVE_TILE)});`,
    `vec2 waveDrift = vec2(sin(dot(vW.xz, ${vec2(...DRIFT_FIRST)}) + uTime * ${glslFloat(DRIFT_RATES[0])}), sin(dot(vW.xz, ${vec2(...DRIFT_SECOND)}) + uTime * ${glslFloat(DRIFT_RATES[1])}));`,
    ...WIND_WAVES.filter(wave => wave.frequency < LIFTS_UP_TO).map(
      wave =>
        `rise += ${glslFloat(rounded(wave.slope / wave.frequency))} * sin(${glslFloat(rounded(TAU, 7))} * fract(${turnsGlsl(wave)}));`,
    ),
    WATER_GUST_GLSL,
    'rise *= 0.5 + 0.6 * smoothstep(-0.8, 0.9, gust);',
  ];
  return lines.map(line => `          ${line}`).join('\n');
}
