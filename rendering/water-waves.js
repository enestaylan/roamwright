/**
 * The wind waves of open water and streams: the slope field the water shader lights, as a spectrum of plane waves.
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
 * @module
 */

import { glslFloat } from './glsl-literal.js';

const GRAVITY = 9.81; // m/s²
// Waves run at this share of deep-water speed (omega = sqrt(g k)): slower reads calmer at the scale the world is seen at.
const SPEED_SHARE = 0.56;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // radians
const FIRST_HEADING = 0.6435; // radians: the longest wave runs along (0.8, 0.6)
const LONGEST = 0.27; // rad/m: a 23 m wave
const STEP = 1.62; // frequency ratio between neighbours
const WAVES = 11;
/** The tile (metres) the waves' phases are worked out in: each wave makes whole turns across it. */
export const WAVE_TILE = 2048;
// How much of a wave the pixel resolves: all of it while the wave is over RESOLVED_PIXELS pixel footprints long, none once
// it is under GONE_PIXELS, in a straight ramp between (cheaper than the shader's smooth OW(), and stricter: a wave a few
// pixels long beats with its neighbours into a checker of pixel-sized cells, so its slope goes to the roughness instead).
const RESOLVED_PIXELS = 6.3,
  GONE_PIXELS = 2.4;
// From this frequency (rad/m) up the waves are worked out only near the eye, where they are more than shimmer.
const NEAR_FROM = 10;
// The summed slope variance (0.5 · slope² over the waves): the water's overall roughness and the width of its glitter. The
// shorter waves are a little less steep (each wave's slope goes as its frequency to SLOPE_TILT).
const TOTAL_VARIANCE = 0.0187,
  SLOPE_TILT = -0.05;
// The slow drift fields' wave vectors (rad/m, wavelengths near 300 m) and drift rates (rad/s).
const DRIFT_A = [0.0123, 0.0171],
  DRIFT_B = [-0.0157, 0.0109],
  DRIFT_RATES = [0.031, -0.027];
// How far a wave's phase drifts (radians, at most): a short wave's by a full half turn; a long wave's by less, so that its
// local wavelength (bent by the drift field's slope, about 0.021 rad/m) stays within a fifth of its own.
const DRIFT_MOST = Math.PI,
  DRIFT_PER_FREQUENCY = 8;
const TURN = 2 * Math.PI;

const round = (value, places = 5) => Number(value.toFixed(places));

/**
 * The wind waves, longest first: `turns` (whole turns across the tile, along x and z), `frequency` (rad/m), `speed`
 * (rad/s), `slope` (peak slope), `drift` (radians of phase per unit of each slow field), and whether it is worked out only
 * `near` the eye.
 * @type {ReadonlyArray<{ turns: [number, number], frequency: number, speed: number, slope: number, drift: [number, number], near: boolean }>}
 */
const tilts = Array.from({ length: WAVES }, (_, index) => STEP ** (index * SLOPE_TILT));
const LONGEST_SLOPE = Math.sqrt((2 * TOTAL_VARIANCE) / tilts.reduce((sum, tilt) => sum + tilt * tilt, 0));
export const WIND_WAVES = Object.freeze(
  Array.from({ length: WAVES }, (_, index) => {
    const wanted = LONGEST * STEP ** index,
      heading = FIRST_HEADING + index * GOLDEN_ANGLE,
      turns = [Math.round((wanted * Math.cos(heading) * WAVE_TILE) / TURN), Math.round((wanted * Math.sin(heading) * WAVE_TILE) / TURN)],
      frequency = (Math.hypot(turns[0], turns[1]) * TURN) / WAVE_TILE,
      reach = Math.min(DRIFT_MOST, DRIFT_PER_FREQUENCY * frequency),
      // each wave's share of the two drift fields turns by its own angle (a different golden step), so no two share one
      driftAngle = index * GOLDEN_ANGLE * 1.618 + 1.1;
    return Object.freeze({
      turns: Object.freeze(turns),
      frequency: round(frequency),
      speed: round(SPEED_SHARE * Math.sqrt(GRAVITY * frequency), 4),
      slope: round(LONGEST_SLOPE * (frequency / LONGEST) ** SLOPE_TILT),
      drift: Object.freeze([round(reach * Math.cos(driftAngle), 4), round(reach * Math.sin(driftAngle), 4)]),
      near: frequency >= NEAR_FROM,
    });
  }),
);

/** The slope variance (0.5 · slope²) of the whole spectrum: what the water's roughness is when no wave is resolved. */
export const WIND_WAVE_VARIANCE = WIND_WAVES.reduce((sum, wave) => sum + 0.5 * wave.slope * wave.slope, 0);

const vec2 = (x, y, places = 5) => `vec2(${glslFloat(round(x, places))}, ${glslFloat(round(y, places))})`;
const variance = waves =>
  round(
    waves.reduce((sum, wave) => sum + 0.5 * wave.slope * wave.slope, 0),
    7,
  );

// The ramp in frequency times footprint, from RESOLVED (turn / RESOLVED_PIXELS) to GONE (turn / GONE_PIXELS), written as
// clamp(RAMP_TOP - waveFp · frequency, 0, 1) with waveFp the footprint over the ramp's width: one multiply-add a wave.
const RESOLVED = TURN / RESOLVED_PIXELS,
  GONE = TURN / GONE_PIXELS,
  RAMP_TOP = GONE / (GONE - RESOLVED);
const resolved = wave => `clamp(${glslFloat(round(RAMP_TOP, 5))} - waveFp * ${glslFloat(round(wave.frequency, 4))}, 0.0, 1.0)`;

function waveLine(wave, weight) {
  const [nx, nz] = wave.turns,
    norm = Math.hypot(nx, nz);
  // the phase in turns: across the tile, with time and the slow drift, wrapped to one turn before the cosine
  const turns = `dot(waveP, ${vec2(nx / WAVE_TILE, nz / WAVE_TILE, 12)}) + uTime * ${glslFloat(round(wave.speed / TURN, 6))} + dot(waveDrift, ${vec2(wave.drift[0] / TURN, wave.drift[1] / TURN, 5)})`;
  const term = `${vec2((nx / norm) * wave.slope, (nz / norm) * wave.slope)} * (cos(${glslFloat(round(TURN, 7))} * fract(${turns})) * ow)`;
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
    `vec2 g = vec2(0.0), waveP = mod(p, ${glslFloat(WAVE_TILE)}); float windVar = 0.0, ow, waveFp = fp * ${glslFloat(round(1 / (GONE - RESOLVED), 6))};`,
    `vec2 waveDrift = vec2(sin(dot(vW.xz, ${vec2(...DRIFT_A)}) + uTime * ${glslFloat(DRIFT_RATES[0])}), sin(dot(vW.xz, ${vec2(...DRIFT_B)}) + uTime * ${glslFloat(DRIFT_RATES[1])}));`,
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
