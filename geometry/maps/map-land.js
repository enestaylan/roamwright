/**
 * The ground of a real place as a land that can be baked, drawn, walked on and mapped: {@link geometry/maps/map-ground!createMapGround
 * createMapGround} read once into a sheet of heights and colours (`createLand`).
 *
 * A worker given the same data makes the same land and bakes its share of the rows, and the page then needs the sheet alone
 * ({@link createMapSheet}): `mapPlaceJobs` (geometry/maps/map-place-jobs.js) and `openMapPlace` (geometry/maps/map-place.js) are the two halves of that.
 *
 * @level place
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createLand } from '../land/land.js';
import { createMapGround, mapArea } from './map-ground.js';
import { ringContains } from '../ground/path-field.js';
import { buildFineChunkArrays } from '../land/terrain-chunk-arrays.js';

/** The colours of the ground, each three numbers from 0 to 255 as a screen shows them. A world gives its own for a drier or a colder land. */
export const MAP_LAND_TONES = {
  grass: [108, 122, 72],
  dry: [146, 140, 96],
  rock: [122, 114, 102],
  sand: [198, 182, 142],
  bed: [82, 100, 94],
  /** The trodden ground of streets and squares, and the yards and gardens between houses. */
  street: [150, 137, 113],
  yard: [128, 122, 88],
  quay: [150, 145, 134],
};

const CHUNK = 32, // points of the sheet to a side of a drawn chunk
  BUILT_CELL = 8, // metres to a cell of the grid that says where the houses stand
  BUILT_REACH = [6, 26]; // metres from a house within which the ground is its yard, and from which on it is open country

// How far each place is ground that belongs to houses, 0 to 1, from a coarse grid of the footprints.
function builtGround(footprints, { x0, z0, size }) {
  const side = Math.ceil(size / BUILT_CELL) + 1,
    grid = new Float32Array(side * side);
  for (const { outline } of footprints) {
    const xs = outline.map(([x]) => x),
      zs = outline.map(([, z]) => z),
      [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      cell = (value, from) => Math.round((value - from) / BUILT_CELL);
    for (let j = Math.max(0, cell(north - BUILT_REACH[1], z0)); j <= Math.min(side - 1, cell(south + BUILT_REACH[1], z0)); j++)
      for (let i = Math.max(0, cell(west - BUILT_REACH[1], x0)); i <= Math.min(side - 1, cell(east + BUILT_REACH[1], x0)); i++) {
        const x = x0 + i * BUILT_CELL,
          z = z0 + j * BUILT_CELL,
          away = Math.hypot(Math.max(west - x, x - east, 0), Math.max(north - z, z - south, 0));
        grid[j * side + i] = Math.max(grid[j * side + i], sstep(BUILT_REACH[1], BUILT_REACH[0], away));
      }
  }
  return (x, z) => {
    const u = clamp((x - x0) / BUILT_CELL, 0, side - 1.001),
      v = clamp((z - z0) / BUILT_CELL, 0, side - 1.001),
      k = Math.floor(v) * side + Math.floor(u);
    return lerp(lerp(grid[k], grid[k + 1], u % 1), lerp(grid[k + side], grid[k + side + 1], u % 1), v % 1);
  };
}

/**
 * The sheet a place's ground is baked to, without what bakes it: for a page whose workers bake the rows.
 * @param {object} options
 * @param {import('./map-heights.js').HeightRaster} options.heights - The place's heights: the sheet covers the square about them.
 * @param {number} [options.spacing=5] - Metres between the points of the sheet.
 * @param {Partial<typeof MAP_LAND_TONES>} [options.tones] - Changes to {@link MAP_LAND_TONES}.
 * @param {(sheet: import('../land/land-sheet.js').LandSheet, k: number, x: number, z: number) => void} [options.point] - Fills a point; none
 *   where the rows come from elsewhere.
 * @returns {import('../land/land.js').Land & { layOut: (parts?: { normals?: boolean, frame?: object }) => void }} The land (`createLand`), whose
 *   `layOut` needs no frame: the whole place's is its own, and another may be given for a window on it. Its sheet has the channels
 *   `colors`, three bytes to a point, for `terrainChunks`, and `meadow`, a byte that says how far the ground is grown over: 255 for
 *   grass, 0 for a street, a yard, sand or a river's bed.
 */
export function createMapSheet({ heights, spacing = 5, tones = {}, point = () => {} }) {
  const { rock } = { ...MAP_LAND_TONES, ...tones },
    area = mapArea(heights),
    cells = Math.ceil(area.size / spacing / CHUNK) * CHUNK, // whole chunks, the last ones running on past the measured edge
    whole = {
      x0: area.x0,
      z0: area.z0,
      spacing,
      stride: cells + 1,
      cells: CHUNK,
      channels: { colors: [Uint8Array, 3], meadow: [Uint8Array, 1] },
    },
    land = createLand({
      point,
      slope: (sheet, k, alongX, alongZ) => {
        const bare = sstep(0.55, 0.95, Math.hypot(alongX, alongZ)) * (sheet.heights[k] > 0.3 ? 1 : 0);
        for (let c = 0; c < 3; c++) sheet.colors[k * 3 + c] = lerp(sheet.colors[k * 3 + c], rock[c], bare * 0.9);
      },
    });
  return {
    ...land,
    layOut: ({ normals = true, frame = {} } = {}) => void land.layOut({ frame: { ...whole, ...frame }, normals, horizonAngles: false }),
  };
}

/** Metres from a street's edge over which the finer ground near the eye comes in: along a street the ground stays as its strip was laid on it. */
const FINE_BESIDE_STREET = [0.6, 4];

/**
 * Make the land of a place from its map data. Every option is plain data, so the same call makes the same land in a worker.
 * @param {object} options
 * @param {import('./map-features.js').MapData} options.data - The place, mended (`mendMapData`).
 * @param {number} [options.seed=0] - What is made up between the measured points, and the ground's dapple.
 * @param {number} [options.spacing=5] - Metres between the points of the sheet: 2 to 5 for a town, more for open country. The time
 *   to bake goes by the square of it (`docs/map-data.md` has measures).
 * @param {Partial<typeof MAP_LAND_TONES>} [options.tones] - Changes to {@link MAP_LAND_TONES}.
 * @param {Partial<typeof import('./map-ground.js').MAP_GROUND_SHAPE>} [options.shape] - Changes to how the lines are laid into the heights.
 * @returns {ReturnType<typeof createMapSheet> & { place: import('./map-ground.js').MapGround, colourAt: (x: number, z: number) => [number, number, number], fineChunk: (chunk: { ci: number, cj: number, parts: number, textureMetres: number }) => object }}
 *   The land, with the ground's own answers as `place`. `colourAt` gives the ground's colour anywhere, 0 to 255, for the land drawn
 *   past the sheet's edge. `fineChunk` builds one chunk of the drawn ground finer than the sheet is, from the ground itself, so that
 *   a river's bank or a ditch near the eye has its own shape and not the grid's: what `terrainChunks` asks of its `runFine`.
 */
export function createMapLand({ data, seed = 0, spacing = 5, tones = {}, shape }) {
  const tone = { ...MAP_LAND_TONES, ...tones },
    noise = createNoise(seed),
    place = createMapGround({ data, noise, seed, spacing, shape }),
    { site, area } = place,
    builtAt = builtGround(data.footprints, area),
    rgb = [0, 0, 0];
  let grown = 1; // the share of the ground last painted that is still its grass
  const mix = (colour, share) => {
    grown *= 1 - share;
    for (let c = 0; c < 3; c++) rgb[c] = lerp(rgb[c], colour[c], share);
  };

  // The ground's colour at the place `heightAt` was last asked for, whose site it reads, into `rgb`.
  function paint(x, z, height) {
    const water = Math.max(site.water, site.riverWater),
      grain = noise.fbm(x * 0.02, z * 0.02, 3, 21),
      fine = noise.vnoise(x * 0.16, z * 0.16, 22);
    rgb[0] = tone.grass[0];
    rgb[1] = tone.grass[1];
    rgb[2] = tone.grass[2];
    mix(tone.dry, sstep(0.38, 0.72, grain) * 0.75);
    grown = 1; // dry grass is grass
    mix(tone.yard, builtAt(x, z) * (0.55 + 0.4 * fine));
    if (site.shore < 60) mix(tone.sand, sstep(26 + 14 * grain, 6, site.shore) * sstep(5, 2.2, height));
    mix(tone.street, Math.max(sstep(1.4, -0.4, site.streetEdge + 1.2 * (fine - 0.5)), 0) * 0.9);
    mix(tone.quay, site.quay * 0.85);
    mix(tone.bed, sstep(water + 0.25, water - 1.2, height));
    const shade = 0.88 + 0.14 * fine + 0.1 * grain;
    for (let c = 0; c < 3; c++) rgb[c] = Math.min(255, rgb[c] * shade);
  }
  function point(sheet, k, x, z) {
    paint(x, z, (sheet.heights[k] = place.heightAt(x, z)));
    for (let c = 0; c < 3; c++) sheet.colors[k * 3 + c] = rgb[c];
    sheet.meadow[k] = 255 * grown;
  }
  const land = createMapSheet({ heights: data.heights, spacing, tones, point });

  // How the ground departs from the sheet's triangles, `level` there: not at all along streets and quays, whose stones were laid on those.
  function relief(x, z, level) {
    const height = place.heightAt(x, z);
    return site.quay > 0 ? 0 : (height - level) * sstep(...FINE_BESIDE_STREET, site.streetEdge);
  }
  let window = null; // a sheet of three chunks a side about the one asked for, kept for the next
  return {
    ...land,
    place,
    colourAt(x, z) {
      paint(x, z, place.heightAt(x, z));
      return [rgb[0], rgb[1], rgb[2]];
    },
    fineChunk({ ci, cj, parts, textureMetres }) {
      window ??= createMapSheet({ heights: data.heights, spacing, tones, point });
      const wide = CHUNK * spacing,
        frame = { x0: area.x0 + (ci - 1) * wide, z0: area.z0 + (cj - 1) * wide, stride: 3 * CHUNK + 1 };
      window.layOut({ frame });
      const { sheet } = window;
      // the chunk's own rows, and two beyond them for the slopes at its edges
      window.bakeRows(sheet, CHUNK - 2, 2 * CHUNK + 3);
      window.bakeNormalRows(sheet, CHUNK - 1, 2 * CHUNK + 2);
      return buildFineChunkArrays({ ...sheet, relief }, 1, 1, parts, textureMetres);
    },
  };
}

/**
 * Whether open ground lies at a place of a map: dry, off the streets and clear of the houses. For trees, grass and whatever else
 * the data leaves to be made up.
 * @param {import('./map-features.js').MapData} data - The place, mended.
 * @param {import('./map-ground.js').MapGround} place - Its ground.
 * @returns {(x: number, z: number, clear: number) => boolean} Whether nothing stands or flows within `clear` metres of (x, z);
 *   for a house, the corners of a square of that half width are asked.
 */
export function openGround(data, place) {
  const cell = 32,
    houses = new Map();
  for (const { outline } of data.footprints)
    for (const [x, z] of outline) {
      const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      if (!houses.has(key)) houses.set(key, new Set());
      houses.get(key).add(outline);
    }
  const inHouse = (x, z) => {
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++)
        for (const outline of houses.get(`${Math.floor(x / cell) + i},${Math.floor(z / cell) + j}`) ?? [])
          if (ringContains(outline, x, z)) return true;
    return false;
  };
  return (x, z, clear) => {
    if (
      place.shoreAt(x, z) < clear + 4 ||
      place.streetDistance(x, z) < clear ||
      place.riverDistance(x, z) < clear ||
      place.lakeDistance(x, z) < clear + 4
    )
      return false;
    for (const [across, down] of [
      [0, 0],
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      if (inHouse(x + across * clear, z + down * clear)) return false;
    return true;
  };
}
