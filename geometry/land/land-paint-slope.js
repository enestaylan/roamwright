/**
 * What a slope makes of a land's ground once its heights are finished: bare rock on steep ground, broken rock under a mountain's
 * faces, old snow in its gullies, ice that lies on over a slope, and the crumbled brick a mound is heaped of. A part of
 * `land-painter.js`, given to `createLand` as its `slope`.
 *
 * ```js
 * const steep = SLOPE_PAINT.least; // the slope from which grass gives way
 * ```
 *
 * @level part
 * @need bare rock, scree and old snow where a slope is too steep for grass
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mountainRockExposure } from './mountain-climate.js';
import { createMountainCover } from './mountain-cover.js';

/** The figures of {@link createSlopePaint}: slopes in metres to a metre, shares 0 to 1. */
export const SLOPE_PAINT = Object.freeze({
  /** The slope under which ground is neither bare rock nor scree. */
  least: 0.2,
  /** How sheer the ground falls across a cell's own edge before that is read as a wall, and wholly. */
  sheer: Object.freeze([1.1, 1.7]),
  /** The slopes at which rock begins to show and is bare: on common ground, on level-bedded rock, whose slopes are its ground, and
   *  under water and on a green land's beach, where only a cliff's foot is rock. */
  bare: Object.freeze([0.3, 0.62]),
  bedded: Object.freeze([1, 1.8]),
  cliff: Object.freeze([0.9, 1.4]),
  /** How much of the scrub scree does without. */
  scree: 0.6,
  /** How far under the snow line a gully keeps snow, as a share of the line's band, the slopes it slides off and lies on, how
   *  white it is, and how far the wind bares a ridge over the line. */
  drift: Object.freeze({ reach: 1.1, holds: Object.freeze([3.4, 2]), lies: 0.92 }),
  swept: 0.75,
  /** The seeds of the noise of the ice's ragged lip and of the tongues scree lies in. */
  seeds: Object.freeze({ ice: 815, scree: 816 }),
});

const NOTHING_LOOSE = Object.freeze({ scree: 0, hollow: 0 });

/**
 * Makes the painter of a land's slopes.
 * @param {object} context - What `createLandPainter` shares between its parts.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} context.fbm - Seeded fractal noise, 0 to 1.
 * @param {(zones: object[], x: number, z: number) => number} context.within - How far a place lies in plain ellipses.
 * @param {(height: number, x: number, z: number) => number} context.snowHeight - The height the snow reads at a place.
 * @param {(x: number, z: number) => { cover: number }} context.glacierAt - How far it lies in glacier ice.
 * @param {{ rock: number[], debris: number[], scree: number[] }} context.tones - A dry land's colours,
 * @param {{ rock: number[], freshScree: number[] }} context.greens - and a green one's.
 * @param {object} context.laid - The land laid out.
 * @param {Partial<typeof SLOPE_PAINT>} [shape] - Changes to {@link SLOPE_PAINT}.
 * @returns {(sheet: object, k: number, dx: number, dz: number) => void} What `createLand` calls for point k of a sheet, where the
 *   ground rises `dx` and `dz` metres in a metre along x and z. The sheet's `tel` says how far each point is a mound's heap.
 */
export function createSlopePaint({ fbm, within, snowHeight, glacierAt, tones, greens, laid }, shape = {}) {
  const {
      least,
      sheer,
      bare: BARE,
      bedded: BEDDED,
      cliff: CLIFF,
      scree: SCREE,
      drift: DRIFT,
      swept: SWEPT,
      seeds,
    } = {
      ...SLOPE_PAINT,
      ...shape,
    },
    looseAt = createMountainCover();
  // How sheer the ground falls from point k across its cells, along the edge its triangles share, where the points beside it along x
  // and z miss a wall that runs aslant. 0 where no wall is: any lesser slope is read from its neighbours alone.
  function sheerAcross({ heights, spacing, stride }, k) {
    const column = k % stride,
      here = heights[k],
      ahead = column > 0 && k + stride - 1 < heights.length ? Math.abs(heights[k + stride - 1] - here) : 0,
      behind = column < stride - 1 && k >= stride ? Math.abs(heights[k - stride + 1] - here) : 0,
      fall = Math.max(ahead, behind) / (spacing * Math.SQRT2);
    return fall * sstep(sheer[0], sheer[1], fall);
  }
  // How far a mountain's glacier ice lies on over a slope at (x, z), where its data gives `iceHolds`: [the slope at which ice begins to
  // break off a face, the slope it is gone at, how far both wander]. An ice field's ridges and folds are covered, not streaked with
  // bare rock, and at a scarp its edge wanders down and up the face, a ragged lip and not a line drawn along the top. Within the
  // ellipses of its `iceCover` the ice lies on every slope.
  function iceHeld(x, z, slope) {
    const { mountain } = laid,
      holds = mountain?.iceHolds;
    if (!holds || !mountain.glaciers) return 0;
    const ice = glacierAt(x, z).cover,
      cover = mountain.iceCover ? within(mountain.iceCover, x, z) : 0;
    if (ice <= 0 || cover >= 1) return Math.max(0, cover);
    const wander = (fbm(x * 0.0123, z * 0.0123, 3, seeds.ice) - 0.5) * 2 * holds[2];
    return Math.max(cover, ice * sstep(holds[1] + wander, holds[0] + wander, slope));
  }
  // How far old snow fills a gully at the height `high`, on a slope of `slope`, `hollow` of the way a gully.
  function driftAt({ snowStart, snowFull }, high, slope, hollow) {
    if (hollow <= 0) return 0;
    const below = (snowFull - snowStart) * DRIFT.reach;
    return hollow * sstep(snowStart - below, snowStart + below * 0.3, high) * sstep(DRIFT.holds[0], DRIFT.holds[1], slope) * DRIFT.lies;
  }
  // Mixes a tone into the colour of point k.
  function mixAt(colors, k, tone, share) {
    for (let c = 0; c < 3; c++) colors[k * 3 + c] = lerp(colors[k * 3 + c], tone[c], share);
  }
  // How steep the ground at height h has to be to show its rock, 0 to 1: a mountain land's lowland hills keep their turf on slopes
  // where its range is bare (its `lowTurf`).
  function steepEnough(h, slope) {
    if (laid.bedded) return sstep(BEDDED[0], BEDDED[1], slope);
    const turf = laid.mountain?.lowTurf,
      low = turf ? 1 - sstep(turf.below[0], turf.below[1], h) : 0;
    return sstep(lerp(BARE[0], turf?.slope[0] ?? BARE[0], low), lerp(BARE[1], turf?.slope[1] ?? BARE[1], low), slope);
  }

  return function paintSlope(sheet, k, dx, dz) {
    const { heights, colors, cover, mineral, tel, x0, z0, spacing, stride } = sheet,
      slope = Math.max(Math.hypot(dx, dz), sheerAcross(sheet, k));
    if (slope < least) return;
    const { mountain, snowLine, temperate, spoils, sea } = laid,
      height = heights[k],
      x = x0 + (k % stride) * spacing,
      z = z0 + Math.floor(k / stride) * spacing,
      snows = mountain ?? snowLine,
      high = mountain ? height : snowHeight(height, x, z),
      cliff = sstep(CLIFF[0], CLIFF[1], slope),
      // a green land's cliff is rock even where its foot is beach: its sand lies on the strand, not up the face
      sandFree = temperate ? Math.max(1 - cover[k * 4] / 255, cliff) : 1 - cover[k * 4] / 255,
      heap = tel[k] / 255,
      wild = (1 - Math.min(1, cover[k * 4 + 3] / 60)) * (1 - heap), // no scree or drift lies on a town's ground, a road or a mound
      loose = laid.bedded || wild <= 0 || height <= sea ? NOTHING_LOOSE : looseAt(sheet, k, dx, dz),
      drift = snows ? driftAt(snows, high, slope, loose.hollow) * wild : 0,
      exposed = snows
        ? Math.max(mountainRockExposure(snows, high, slope), SWEPT * Math.max(0, -loose.hollow)) * (1 - iceHeld(x, z, slope)) * (1 - drift)
        : 1,
      // a cliff's foot is rock under the water too: no pale bed runs up the wall
      bare = steepEnough(height, slope) * sandFree * (height > sea ? 1 : cliff) * exposed,
      scree = loose.scree * wild * sandFree * exposed;
    if (drift > 0) mixAt(colors, k, snows.snow, drift);
    if (bare > 0) {
      // loose quarry spoil keeps its baked colour where an undisturbed slope would show bedrock
      const spoil = temperate && spoils ? within(spoils, x, z) : 0,
        band = 0.86 + 0.14 * Math.sin(height * 0.7),
        rock = temperate ? greens.rock : tones.rock;
      for (let c = 0; c < 3; c++)
        colors[k * 3 + c] = lerp(colors[k * 3 + c], lerp(rock[c] * band, tones.debris[c], heap), bare * (1 - spoil));
      if (!temperate) cover[k * 4 + 2] = Math.max(cover[k * 4 + 2], 200 * bare * (1 - scree)); // a green land's bare rock is never a dried hardpan
    }
    if (scree > 0) {
      // it lies in tongues, thin here and deep there
      const lies = scree * (0.55 + 0.45 * sstep(0.3, 0.6, fbm(x * 0.021, z * 0.021, 2, seeds.scree)));
      mixAt(colors, k, temperate ? greens.freshScree : tones.scree, lies);
      if (mineral) mineral[k] = Math.min(mineral[k], 128 - Math.round(127 * lies));
    }
    cover[k * 4 + 1] *= (1 - bare) * (1 - SCREE * scree) * (1 - drift);
  };
}
