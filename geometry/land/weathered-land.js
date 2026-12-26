/**
 * What weather makes of a land's finished heights, all of it in one call: its mountains' flanks cut by their own water
 * (`carved-flanks.js`), the rain's gullies and what it lays down at their feet (`erosion.js`), and the tops rounded (`worn-tops.js`).
 * What people built is left: no mountain is cut near a kept place or a road, and the rain's wear is taken off the roads again.
 *
 * ```js
 * import { weatherLand } from 'roamwright/geometry/land/weathered-land.js';
 * import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const width = 65,
 *   heights = Float32Array.from({ length: width * width }, (_, k) => 120 * Math.sin((Math.PI * (k % width)) / 64)),
 *   wild = new Float32Array(width * width).fill(1); // how far each point may be worn, 0 to 1
 * weatherLand(heights, width, wild, { spacing: 8, noise: createNoise(7).vnoise, hash: createHash(7), random: mulberry32(7) });
 * ```
 *
 * @level place
 * @need mountains and hills worn by rain and weather, with the roads and places on them left as built
 * @module
 */
import { carveFlanks } from './carved-flanks.js';
import { erodeHeightfield, layBack } from './erosion.js';
import { createClearings, createLineClearings } from './land-clearings.js';
import { WORN_TOPS, wearTops } from './worn-tops.js';

/** The rain of a land some kilometres wide, as `erodeHeightfield` takes it. */
export const LAND_RAIN = Object.freeze({
  drops: 285000,
  lifetime: 48,
  inertia: 0.13,
  capacityFactor: 0.44,
  minCapacity: 0.008,
  erosionRate: 0.66,
  depositRate: 0.47,
  evaporation: 0.024,
  gravity: 0.72,
  radius: 1.65,
  maxChange: 7,
});

/** Metres past a kept place or a road over which a mountain's flank comes to be cut as deep as it may. */
export const FLANK_FADE = 110;

// How far each point's mountain may be cut: as far as it is `wild`, and clear of what is kept.
function flanksOf(wild, width, { strips = [], places = [] }, { spacing, origin: [x0, z0], fade }) {
  const round = createClearings({ fade }),
    along = createLineClearings({ fade });
  round.set(places);
  along.set(strips);
  return wild.map((share, k) => {
    if (!share) return 0;
    const x = x0 + (k % width) * spacing,
      z = z0 + Math.floor(k / width) * spacing;
    return share * round.clearOf(x, z) * along.clearOf(x, z);
  });
}

/**
 * Wears a square grid of heights in place.
 * @param {Float32Array} heights - The heights, row by row, in metres.
 * @param {number} width - Points to a row.
 * @param {Float32Array} wild - How far each point may be worn, 0 to 1 (`createRainRule`).
 * @param {object} options
 * @param {number} options.spacing - Metres between points.
 * @param {[number, number]} [options.origin] - The place of the first point.
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, 0 to 1.
 * @param {(ix: number, iz: number, seed: number) => number} options.hash - Seeded coordinate hash.
 * @param {() => number} options.random - The rain's own random stream (`mulberry32(seed)`).
 * @param {object} [options.flanks] - Changes to how flanks are cut (`CARVED_FLANKS`).
 * @param {object} [options.rain=LAND_RAIN] - The rain.
 * @param {Partial<typeof WORN_TOPS>} [options.tops] - Changes to how round tops are worn ({@link geometry/land/worn-tops!WORN_TOPS | WORN_TOPS}).
 * @param {{ line: number[][], clear: number }[]} [options.strips] - The roads, off which the rain's wear is taken again.
 * @param {{ strips?: { line: number[][], clear: number }[], places?: [number, number, number][], fade?: number }} [options.uncut] - The roads and places ([x, z, metres]) no mountain is cut near, and how far past them it is cut whole ({@link FLANK_FADE}).
 * @returns {Float32Array} The same heights.
 */
export function weatherLand(
  heights,
  width,
  wild,
  { spacing, origin = [0, 0], noise, hash, random, flanks, rain = LAND_RAIN, tops = {}, strips, uncut },
) {
  const laidOut = strips && heights.slice(),
    mask = uncut ? flanksOf(wild, width, uncut, { spacing, origin, fade: uncut.fade ?? FLANK_FADE }) : wild,
    cut = carveFlanks(heights, width, mask, { spacing, origin, noise, hash, shape: flanks }),
    left = cut.map((share, k) => wild[k] * (1 - share)); // the rain wears no flank that was cut already
  erodeHeightfield(heights, width, left, random, rain);
  wearTops(heights, width, left, { ...WORN_TOPS, ...tops, spacing });
  if (strips) {
    const roadside = createLineClearings();
    roadside.set(strips);
    layBack(heights, laidOut, width, { x0: origin[0], z0: origin[1], spacing }, roadside.clearOf);
  }
  return heights;
}
