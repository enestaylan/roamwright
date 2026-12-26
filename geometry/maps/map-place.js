/**
 * A place made from map data, on the page: its ground, the country past it, and what stands in it, a tile at a time. Workers lay the
 * place out and work the ground, the houses and the woods out of it (`mapPlaceJobs`), so that a district of several kilometres a side comes to stand
 * while the page goes on drawing; the page keeps the ground's sheet and asks for the rest as it is wanted.
 *
 * What it gives is plain numbers. `drawPlaceGround` (rendering/land/place-ground.js), `standPlaceTown` (rendering/towns/place-town.js) and
 * `standPlaceTrees` (rendering/plants/place-trees.js) make a scene of them.
 *
 * ```js
 * // a slope down to the sea, a height every 40 m, and one street
 * const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
 * const streets = [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }];
 * const place = await openMapPlace({ data: { heights, streets }, seed: 7 }); // with `pool`, the work is done by workers
 * place.faults; // what in the map cannot be so, each in words
 * ```
 *
 * @level place
 * @need a real place from its map: heights, shores, streets, house plans
 * @module
 */

import { bakeRowBands } from '../../runtime/workers/grid-rows.js';
import { createLandBake } from '../../runtime/workers/land-bake.js';
import { landEdgeHeightAt } from '../land/land-edge-height.js';
import { checkRaster } from './map-heights.js';
import { createMapSheet } from './map-land.js';
import { mapPlaceJobs } from './map-place-jobs.js';
import { layMapStreets } from './map-streets.js';

const LAY_OUT = 'map place', // the job that gives a worker the place
  NORMAL_ROWS = 48; // rows of normals worked out between two frames

/**
 * @typedef {object} MapPlace
 * @property {import('../land/land-sheet.js').LandSheet} sheet - The ground, baked: heights, normals, `colors` and `meadow`; for `terrainChunks`.
 * @property {{ x0: number, z0: number, size: number, wide: number, high: number }} area - The mapped ground.
 * @property {boolean} sea - Whether the place has a sea.
 * @property {(x: number, z: number) => number} heightAt - The ground's height as it is drawn, on the sheet and past it; NaN past the country round it.
 * @property {(x: number, z: number) => number} meadowAt - How far the ground is grown over with grass, 0 to 1; 0 past the sheet.
 * @property {(x: number, z: number) => number} streetDistance - Metres to the nearest street's edge; Infinity past 64 m.
 * @property {(job: string, input: object, fallback: () => object) => Promise<object>} runFine - Builds a finer chunk of ground: what
 *   `terrainChunks` takes by this name.
 * @property {{ position: Float32Array, index: number[], color: Float32Array }} surroundings - The mesh of the country past the sheet.
 * @property {{ position: Float32Array, color: Float32Array, index: number[] }[]} rivers - The surface of each river (`riverSurface`).
 * @property {{ water: [number, number][], level: number }[]} lakes - Each lake's water, by its outline.
 * @property {{ kind: string, w: number, foot: boolean, pts: [number, number][], stretches: [number, number][][] }[]} streets - The streets: `stretches` is
 *   the line in the pieces that lie on the ground, without what its bridges carry.
 * @property {object[]} bridges - The bridges' frames (`mapBridges`), each with the `kind` of its street.
 * @property {import('./map-features.js').MapQuay[]} quays - The quays, mended.
 * @property {{ x: number, z: number }[]} trees - The trees that were measured.
 * @property {import('./map-place-jobs.js').MapTile[]} tiles - The place in squares, for what stands in it.
 * @property {(tile: number) => Promise<import('./map-buildings.js').MapBuilding[]>} housesOf - The buildings of a tile.
 * @property {(tile: number) => Promise<Float32Array>} treesOf - The made-up trees of a tile (`mapTrees`).
 * @property {{ streets: number, footprints: number, madeUp: number }} counts - How many streets and measured houses there are, and houses made up.
 * @property {import('./map-heights.js').MapFault[]} faults - What was wrong with the data (`mendMapData`).
 */

/**
 * Open a place.
 * @param {import('./map-place-jobs.js').MapPlaceInput & { pool?: object | null, yieldFrame?: () => Promise<unknown> }} options - What the
 *   place is made of ({@link geometry/maps/map-place-jobs!MapPlaceInput MapPlaceInput}: plain data), and:
 *   `pool`, the page's workers (`createPool`), whose worker answers {@link mapPlaceJobs}: a pool holds one place at a time, and
 *   without one the page does the work itself, a step at a time, some of them a few tenths of a second long;
 *   `yieldFrame`, which resolves on the page's next frame (`nextFrame`).
 * @returns {Promise<MapPlace>} The place, its ground baked.
 * @throws {RangeError} If the heights cannot be read (`mendHeights`).
 */
export async function openMapPlace({ pool = null, yieldFrame = async () => {}, ...input }) {
  checkRaster(input.data.heights);
  let here = null; // the same jobs on the page, once a worker could not do one
  async function onPage(job, asked) {
    here ??= yieldFrame().then(() => {
      const jobs = mapPlaceJobs();
      jobs[LAY_OUT](input);
      return jobs;
    });
    const jobs = await here;
    await yieldFrame();
    return jobs[job](asked);
  }
  pool?.prepare(LAY_OUT, input);
  const ask = (job, asked, cost) =>
    pool
      ? pool.runOrHere(
          job,
          () => asked,
          () => onPage(job, asked),
          cost,
          LAY_OUT,
        )
      : onPage(job, asked);

  // What takes a worker longest goes first; then the ground's rows, shared among them all.
  const asked = Promise.all([ask('map works', {}, 24), ask('map surroundings', {}, 12)]),
    land = createMapSheet({ heights: input.data.heights, spacing: input.spacing, tones: input.tones });
  asked.catch(() => {}); // a fault in it is told below, where it is waited for
  land.layOut();
  const { sheet } = land,
    bake = createLandBake({
      pool: { pooled: () => true, run: ask }, // `ask` does on the page what no worker does
      yieldFrame,
    });
  await bake.rowsOnPool('map rows', {}, sheet.rows, land.rowArrays(sheet));
  const [works, { grid, mesh }] = await asked;
  await bakeRowBands(sheet.rows, NORMAL_ROWS, (j0, j1) => land.bakeNormalRows(sheet, j0, j1), yieldFrame);

  const inSheet = (x, z) => x >= sheet.x0 && z >= sheet.z0 && x <= sheet.x0 + sheet.size && z <= sheet.z0 + sheet.size,
    heightAt = (x, z) => (inSheet(x, z) ? land.heightAt(x, z) : landEdgeHeightAt(grid, x, z)),
    { distanceAt: streetDistance } = layMapStreets(
      works.streets.map(({ pts, w, kind }) => ({ line: pts, width: w, kind })),
      () => 0,
    );
  function meadowAt(x, z) {
    const i = Math.round((x - sheet.x0) / sheet.spacing),
      j = Math.round((z - sheet.z0) / sheet.spacing);
    return i < 0 || j < 0 || i >= sheet.stride || j >= sheet.rows ? 0 : sheet.meadow[j * sheet.stride + i] / 255;
  }
  // The chunks near the eye are asked for finer than the sheet is; how much finer the ground is, only the workers know.
  sheet.relief = () => 0;
  sheet.groundAt = (x, z) => (inSheet(x, z) ? land.heightAt(x, z) : 0);
  return {
    ...works,
    sheet,
    heightAt,
    meadowAt,
    streetDistance,
    runFine: (_job, chunk) => ask('map fine ground', chunk),
    surroundings: mesh,
    housesOf: tile => ask('map houses', { tile }),
    treesOf: tile => ask('map trees', { tile }),
  };
}
