import { lerp, sstep } from '../math/scalar.js';

/**
 * Tint an upland ground sample in place (RGB bytes before quantization). Peat
 * pools follow the wet hollows, while the snow line wanders with local exposure.
 * Slope erosion can expose the underlying rock after this pass.
 * @param {number[]} rgb - The ground colour to blend.
 * @param {object} profile - Peat and snow RGB triples, snowStart and snowFull in metres.
 * @param {number} elevation - Ground elevation in metres.
 * @param {number} bog - Marsh extent from zero at the edge to one inside.
 * @param {number} patch - Local continuous noise from zero to one.
 * @returns {number} Snow cover, from zero to one, for masking vegetation.
 */
export function mountainGround(rgb, profile, elevation, bog, patch) {
  const band = profile.snowFull - profile.snowStart;
  const snow = sstep(profile.snowStart, profile.snowFull, elevation + (patch - 0.5) * band);
  const peat = bog * (0.48 + sstep(0.4, 0.67, patch) * 0.48);
  for (let c = 0; c < 3; c++) rgb[c] = lerp(lerp(rgb[c], profile.peat[c], peat), profile.snow[c], snow);
  return snow;
}

/**
 * Plant one woodland sample from ordered, cumulative probability bands. The
 * unassigned tail leaves openings. Scales are multiples of the species model.
 * @param {Array} mix - Rows [upper probability, species, minimum scale, maximum scale].
 * @param {number} pick - Independent probability sample in [0,1).
 * @param {Function} random - Seeded random stream used only when a plant is selected.
 * @param {Function} put - Receives (species, x, z, scale); checks local terrain and obstacles.
 * @param {number} x - Sample easting in metres.
 * @param {number} z - Sample northing in metres.
 */
export function placeWoodlandSample(mix, pick, random, put, x, z) {
  for (const [upper, kind, low, high] of mix) {
    if (pick >= upper) continue;
    put(kind, x, z, lerp(low, high, random()));
    break;
  }
}

/**
 * Fraction of the underlying rock still exposed on a mountainside after snowfall.
 * Snow can lie on a moderately steep face above the snowline, while cliffs shed it.
 * @param {{snowStart: number, snowFull: number}} profile - Elevation band in metres.
 * @param {number} height - Elevation of the sample.
 * @param {number} slope - Rise per horizontal metre.
 * @returns {number} Exposure from zero to one.
 */
export function mountainRockExposure(profile, height, slope) {
  return 1 - sstep(profile.snowStart, profile.snowFull, height) * (1 - sstep(0.62, 1.36, slope));
}
