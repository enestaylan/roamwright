/**
 * The country past the edge of a land, kept while the land is (`land-edge.js`): the land's own height function goes on past its sheet, so
 * its coasts, ranges and rivers run out as they ran within it. The grid is laid out before the land's heights are worn, by a worker or
 * here, and joined to the finished sheet when it is first asked for. Where the land has a further sheet of its own (`sheetBeyond`),
 * the grid lies just under its rim and well under the rest of it.
 *
 * ```js
 * import { createLandPastEdge } from 'roamwright/geometry/land/land-past-edge.js';
 *
 * const groundAt = (x, z) => 20 + 15 * Math.sin(x / 700) * Math.cos(z / 900),
 *   sheet = { id: 'home', x0: 0, z0: 0, size: 2048, spacing: 8 },
 *   past = createLandPastEdge({
 *     sheet,
 *     sea: () => 0,
 *     groundAt,
 *     shoreAt: () => 900,
 *     sheetHeightAt: groundAt,
 *     toneAt: here => Object.assign(here, { colors: [120, 130, 80], cover: [0, 90, 0, 0] }),
 *   });
 * past.heightAt(-300, 500); // the ground 300 m past the western edge
 * ```
 *
 * @level place
 * @need the country round a land running on to the horizon as the land's own ground does
 * @module
 */
import { landEdgeGrid, landEdgeSeam, landEdgeTones } from './land-edge.js';
import { landEdgeHeightAt } from './land-edge-height.js';

/** The figures of {@link createLandPastEdge}: metres. */
export const LAND_PAST_EDGE = Object.freeze({
  /** Within a further sheet's edge over which the grid lies just under it, so far, */
  rim: 180,
  under: 0.6,
  /** and further in so far under that sheet's floor. */
  underFloor: 2,
  /** Over the sea that the ground's tones are asked at the least: dry ground's, as the shader lays the sea's bed by the height. */
  dry: 1,
  /** From a river's middle within which the ground may have its banks' look. */
  river: 400,
});

const NONE = () => 0;

/**
 * Makes the country past a world's lands, that of the land laid out last.
 * @param {object} options
 * @param {{ id: string, x0: number, z0: number, size: number, spacing: number, beyond?: { x0: number, z0: number, size: number } | null }} options.sheet - The land's
 *   sheet, read as it stands when asked: `id` says which land it is, `beyond` its further sheet past the western side, if any.
 * @param {() => number} options.sea - The sea's level.
 * @param {(x: number, z: number) => number} options.groundAt - The land's height function, asked past its sheet.
 * @param {(x: number, z: number) => number} options.shoreAt - Metres from the shore, inland positive.
 * @param {(x: number, z: number) => number} [options.shoreLineAt=shoreAt] - The same without the small wander of the waterline, for the tones beside the water.
 * @param {(x: number, z: number, reach: number) => number} [options.riverAt] - Metres from the nearest river's bank, less than none in its bed.
 * @param {(x: number, z: number) => number} options.sheetHeightAt - The finished sheet's ground.
 * @param {(here: { colors: number[], cover: number[] }, x: number, z: number, height: number) => void} options.toneAt - Writes the ground's own colour and covers at a place of the given height.
 * @param {() => number} [options.beyondFloor] - The level of the further sheet's floor.
 * @param {() => void} [options.ready] - Makes what the grid is laid out from (the coast), before it is.
 * @param {Partial<typeof LAND_PAST_EDGE>} [options.shape] - Changes to {@link LAND_PAST_EDGE}.
 * @returns {{ layOut: () => import('./land-edge.js').LandEdgeGrid, take: (id: string, grid: import('./land-edge.js').LandEdgeGrid) => void,
 *   grid: () => import('./land-edge.js').LandEdgeGrid, heightAt: (x: number, z: number) => number }}
 *   `layOut` makes the grid of the land laid out, plain data with its `tones` for the ground's shader (`aEdgeTone`, `aEdgeCover`), on a page or
 *   in a worker; `take` has one that a worker made taken for the land `id`. `grid` is the grid joined to the finished sheet, laid out here
 *   where none was taken, and `heightAt` its ground, NaN within the land's sheet and off the grid.
 */
export function createLandPastEdge({
  sheet,
  sea,
  groundAt,
  shoreAt,
  shoreLineAt = shoreAt,
  riverAt = () => Infinity,
  sheetHeightAt,
  toneAt,
  beyondFloor = NONE,
  ready = NONE,
  shape = {},
}) {
  const { rim, under, underFloor, dry, river } = { ...LAND_PAST_EDGE, ...shape };
  // Whether the land's further sheet is drawn over the grid at (x, z), and the height the grid is laid at there.
  function covered(x, z) {
    const { beyond: far, x0 } = sheet;
    return !!far && x > far.x0 && x <= x0 && z > far.z0 && z < far.z0 + far.size;
  }
  function underBeyond(x, z) {
    if (!covered(x, z)) return null;
    const { beyond: far } = sheet,
      inset = Math.min(x - far.x0, z - far.z0, far.z0 + far.size - z);
    return inset > rim ? beyondFloor() - underFloor : groundAt(x, z) - under;
  }
  // Without a river's own banks past the edge, the wet earth of its bed at the edge would run on straight over the meadow where it bends.
  const waterAt = (x, z) => Math.min(Math.abs(shoreLineAt(x, z)), Math.max(riverAt(x, z, river), 0)),
    dryTone = (here, x, z) => toneAt(here, x, z, Math.max(groundAt(x, z), sea() + dry));

  // Over the seam the grid is left without what the land's own ground has at the edge, for the finished sheet's to be put in its place.
  function layOut() {
    ready();
    const { x0, z0, size, spacing } = sheet,
      grid = landEdgeGrid({ sheet: { x0, z0, size, spacing }, groundAt, shoreAt, riverAt, sea: sea(), covered: underBeyond }),
      { tone, cover } = landEdgeTones(grid, { shoreAt: waterAt, toneAt: dryTone, covered });
    grid.tones = { aEdgeTone: tone, aEdgeCover: cover };
    return landEdgeSeam(grid, { heightAt: NONE, groundAt, covered });
  }
  let laid = { id: null, grid: null, joined: false };
  function take(id, grid) {
    laid = { id, grid, joined: false };
  }
  function grid() {
    if (laid.id !== sheet.id) take(sheet.id, layOut());
    if (!laid.joined) {
      laid.joined = true;
      landEdgeSeam(laid.grid, { heightAt: sheetHeightAt, groundAt: NONE, covered });
    }
    return laid.grid;
  }
  return { layOut, take, grid, heightAt: (x, z) => landEdgeHeightAt(grid(), x, z) };
}
