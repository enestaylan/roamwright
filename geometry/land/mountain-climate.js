/**
 * How height colours the ground: peat, bare scree, snow and its melting edge.
 *
 * ```js
 * const profile = { snow: [235, 238, 242], peat: [62, 50, 36], snowStart: 800, snowFull: 950 },
 *   rgb = [110, 118, 70]; // the ground's own colour, changed in place
 * const snowed = mountainGround(rgb, profile, 870, 0, 0.6); // 0 to 1, to keep plants off it
 * ```
 *
 * @level part
 * @need snow on the heights, bare scree under it and peat in the hollows
 * @module
 */

import { WALL_RELIEF, createWallRelief } from './wall-relief.js';
import { createShoreGrid, outlineDistance, outlineEdges } from '../ground/shore-grid.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';

/** How melting snow or ice at a patch's edge reads (mountainGround's `melt`): at the last of it, the share of its colour taken
 *  from the ground under it (thin snow is dirty with it, and the ground darker for being wet), how much darker that ground
 *  reads, and the share of the ground that shows through. */
export const MELT_LOOK = Object.freeze({ dirt: 0.45, wet: 0.82, through: 0.35 });

/**
 * Tint an upland ground sample in place (RGB bytes before quantization). Peat
 * pools follow the wet hollows, while the snow line wanders with local exposure.
 * Slope erosion can expose the underlying rock after this pass.
 * @param {number[]} rgb - The ground colour to blend.
 * @param {object} profile - Snow RGB triple, snowStart and snowFull in metres; a peat RGB triple where `bog` can be above
 *   zero (an arid range with no bogs needs none); and optionally `melt`, changes to {@link MELT_LOOK}.
 * @param {number} elevation - Ground elevation in metres.
 * @param {number} bog - Marsh extent from zero at the edge to one inside.
 * @param {number} patch - Local continuous noise from zero to one.
 * @param {number} [ice] - Coverage of old valley ice below the snowline, shaded by the profile’s ice RGB.
 * @param {number} [melt] - How thin and dirty that ice's snow is, from zero (whole) to one (the last of it at its edge), as
 *   `createRaggedPatches` (ragged-outline.js) gives it.
 * @returns {number} Snow cover, from zero to one, for masking vegetation.
 */
export function mountainGround(rgb, profile, elevation, bog, patch, ice = 0, melt = 0) {
  const band = profile.snowFull - profile.snowStart;
  const snow = sstep(profile.snowStart, profile.snowFull, elevation + (patch - 0.5) * band);
  const peat = bog > 0 ? bog * (0.48 + sstep(0.4, 0.67, patch) * 0.48) : 0;
  for (let c = 0; c < 3; c++) rgb[c] = lerp(peat > 0 ? lerp(rgb[c], profile.peat[c], peat) : rgb[c], profile.snow[c], snow);
  if (!ice) return snow;
  const look = profile.melt ? { ...MELT_LOOK, ...profile.melt } : MELT_LOOK,
    laid = ice * (1 - look.through * melt); // thin snow lets the ground show through
  for (let c = 0; c < 3; c++) {
    const tone = profile.ice[c] * (0.93 + 0.11 * patch);
    rgb[c] = lerp(rgb[c], melt > 0 ? lerp(tone, rgb[c] * look.wet, look.dirt * melt) : tone, laid);
  }
  return Math.max(snow, laid);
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

// How a tableland's steps ease past the frame, in metres out: its rims wander twice as far, its cliffs lean back one metre wider
// for each so many out, and a tilted top has levelled off.
const EDGE_STEP = 9; // metres to either side of a place at which the distance to an edge is asked, for the way to it
const EASE = { wear: 260, lean: 4, level: 1800 };

/**
 * Sample overlapping steps of a tableland, each rising from the surrounding land
 * over a weathered rock apron. The steps add in metres. Distance fields are baked
 * once at the supplied spacing so terrain workers only interpolate the outlines.
 * Past the frame the outlines themselves are asked, and there the steps ease with
 * distance: their cliffs lean back into long rolling slopes, worn further out and
 * in, and a tilted top levels off, so no step ends in a drawn line.
 * A step may stand on several outlines at once (a field of mesas of one height):
 * their aprons merge where they meet rather than adding.
 * @param {object[]} benches - Rows with a closed X/Z outline (or `outlines`, a list
 * of them), height, width of the outer apron and inner lip in metres, optional tilt
 * from west to east (rise/run) about `atX` (0 without it), and optional `scree`: how far its
 * apron reads as talus, from zero to one.
 * @param {{x: number, z: number, spacing: number, points: number}} frame - Field origin, cell size and square side in samples.
 * @param {(x: number, z: number) => number} weathering - Signed displacement of a rock rim in metres.
 * @param {object} [options]
 * @param {boolean} [options.baked=true] - Whether the fields are baked; without, the outlines are asked everywhere, for places asked once.
 * @param {(x: number, z: number, channel: number) => number} [options.vnoise] - Seeded value noise, 0 to 1: with it, walls wide
 *   enough for the land's points to show it stand in buttresses, gullies and ledges ({@link geometry/land/wall-relief!createWallRelief}).
 * @param {(x: number, z: number) => number} [options.free] - How far such a wall may be worked at a place, 0 (as drawn: something
 *   stands there or a road climbs it) to 1. It should rise over some dozens of metres.
 * @returns {((x: number, z: number) => number) & {talus: number}} Total relief of the benches, in metres; its `talus` is,
 * for the point last sampled, the greatest of the screed benches' `scree` times how far the point lies on that bench's
 * apron under its cliff (zero on its top and on open ground).
 */
export function createTableland(benches, frame, weathering, { baked = true, vnoise = null, free = () => 1 } = {}) {
  const worked = vnoise && createWallRelief({ vnoise }),
    drawn = (relief, within, apron, lip) => relief * (0.18 * sstep(-apron, 0, within) + 0.82 * sstep(-lip, lip, within));
  const side = frame.spacing * (frame.points - 1);
  const steps = benches.map(bench => {
    const outlines = bench.outlines ?? [bench.outline],
      edges = outlines.map(outlineEdges),
      direct = (x, z) => {
        let inside = -Infinity;
        for (const outline of edges) inside = Math.max(inside, outlineDistance(outline, x, z));
        return inside;
      };
    if (!baked) return { ...bench, distance: direct };
    const field = createShoreGrid();
    field.layOutShore(frame.x, frame.z, frame.spacing, frame.points);
    field.bakeShore(outlines);
    return { ...bench, distance: (x, z, past) => (past > 0 ? direct(x, z) : field.shoreDistance(x, z)) };
  });
  const height = (x, z) => {
    let total = 0;
    height.talus = 0;
    const pastX = Math.max(frame.x - x, x - frame.x - side, 0),
      past = Math.hypot(pastX, Math.max(frame.z - z, z - frame.z - side, 0)),
      worn = weathering(x, z) * (1 + past / EASE.wear),
      wider = past / EASE.lean, // metres added to each cliff's half width
      tiltX = x + (x < frame.x ? 1 : -1) * (pastX - EASE.level * (1 - Math.exp(-pastX / EASE.level)));
    for (const step of steps) {
      const within = step.distance(x, z, past) + worn,
        apron = step.apron + wider,
        lip = step.lip + wider;
      if (within <= -apron) continue;
      const relief = Math.max(0, step.height + (step.tilt ?? 0) * (tiltX - (step.atX ?? 0)));
      if (worked && lip >= WALL_RELIEF.least && within < 2 * lip) {
        // what stands on a wall is read where its edge is nearest: down the slope of the distance to it
        const slopeX = (step.distance(x + EDGE_STEP, z, past) - step.distance(x - EDGE_STEP, z, past)) / (2 * EDGE_STEP),
          slopeZ = (step.distance(x, z + EDGE_STEP, past) - step.distance(x, z - EDGE_STEP, past)) / (2 * EDGE_STEP);
        const share = free(x, z);
        if (share > 0) total += share * worked(relief, within, apron, lip, x - slopeX * (within - worn), z - slopeZ * (within - worn));
        if (share < 1) total += (1 - share) * drawn(relief, within, apron, lip);
      } else total += drawn(relief, within, apron, lip);
      if (step.scree && relief > 0)
        height.talus = Math.max(height.talus, step.scree * sstep(-apron, -apron * 0.6, within) * sstep(lip, -lip, within));
    }
    return total;
  };
  height.talus = 0;
  return height;
}
