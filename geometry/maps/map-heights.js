/**
 * The ground of a real place from a grid of measured heights: what a survey, a satellite or somebody with a pencil gives, a
 * height every ten to a hundred metres.
 *
 * {@link mendHeights} fills the grid's gaps and takes out points that cannot be ground. {@link createRasterGround} makes it a
 * height at any place: smooth through the points, with the finer relief no such grid holds made up between them. That relief is
 * as rough as the measured ground is there: broken hills get gullies and knolls, a plain stays a plain. At the points
 * themselves it is nothing, so each measured height is kept.
 *
 * Plain arithmetic over arrays, for a page or a worker.
 *
 * ```js
 * const values = Float32Array.from({ length: 16 }, (_, i) => 2 + (i % 4)); // metres over the sea, a point every 30 m
 * const ground = createRasterGround({ x0: 0, z0: 0, spacing: 30, columns: 4, rows: 4, values }, { noise: createNoise(3) });
 * ```
 *
 * @level place
 * @need smooth ground out of a coarse grid of measured heights
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { bilinear } from '../land/grid-sample.js';

/**
 * A grid of measured heights, row by row from north to south and each row from west to east (as images and elevation files are).
 * @typedef {object} HeightRaster
 * @property {ArrayLike<number>} values - Metres over the sea, `columns * rows` of them.
 * @property {number} columns - Points to a row, 4 at least.
 * @property {number} rows - Rows of points, 4 at least.
 * @property {number} x0 - World X of the first point, metres.
 * @property {number} z0 - World Z of the first point, metres.
 * @property {number | [number, number]} spacing - Metres between points: one number, or along X and along Z.
 * @property {number} [missing] - The number that stands for "not measured" (`-9999`, `-32768`, …). What is not a number at all
 *   (NaN, null) always does.
 */

/**
 * What was wrong with a piece of map data, and what became of it.
 * @typedef {object} MapFault
 * @property {string} kind - What it is, as one name (`heights-missing`, `outline-crosses`, `house-in-water`, …).
 * @property {string} part - The part of the data it lies in: `heights`, `coast`, `rivers`, `lakes`, `streets`, `footprints`, `trees` or `quays`.
 * @property {number} index - Which one of that part, from 0; for heights the index of the (first) point.
 * @property {[number, number] | null} at - Where, in metres of the world, if it lies in one place.
 * @property {boolean} mended - True if the world was built with it put right; false if the thing was left out or left as it is.
 * @property {string} text - The same in a sentence, for whoever keeps the data.
 */

/** When a lone point is no ground, and how rough the relief between the points is made. */
export const RASTER_SHAPE = {
  /** A point that stands over all its neighbours, or under them all, by more than this many metres for each metre between points… */
  spikeSlope: 1.2,
  /** …and by more than this many metres, is a fault of the measuring (a bird, a cloud, a mast). */
  spikeLeast: 20,
  /** Turns of smoothing that spread the heights round a gap over it. */
  fillTurns: 80,
  /** The relief between the points, as a share of how far the points themselves depart from a smooth ground. */
  relief: 1.1,
  /** Its longest wave as a share of the points' spacing; each next is half as long, */
  longest: 0.73,
  /** and this share as high, */
  fall: 0.56,
  /** down to waves of so many metres. */
  shortest: 3.5,
};

const spacings = ({ spacing }) => (Array.isArray(spacing) ? spacing : [spacing, spacing]);

/**
 * Refuse a grid of heights that cannot be read at all, before any work is done on it.
 * @param {HeightRaster} raster - The grid.
 * @throws {RangeError} If it has the wrong number of values, fewer than 4 points a side, or no spacing.
 */
export function checkRaster(raster) {
  const { columns, rows } = raster,
    [spacingX, spacingZ] = spacings(raster);
  if (!(columns >= 4 && rows >= 4)) throw new RangeError('mendHeights: a grid of heights needs at least 4 points a side');
  if (raster.values.length !== columns * rows)
    throw new RangeError(`mendHeights: ${columns} by ${rows} points need ${columns * rows} heights, not ${raster.values.length}`);
  if (!(spacingX > 0 && spacingZ > 0)) throw new RangeError('mendHeights: the spacing must be more than 0 metres');
}

/**
 * Put a grid of heights right: its gaps are filled from the ground round them, and a lone point that stands far over or under all
 * its neighbours takes the middle one of their heights.
 * @param {HeightRaster} raster - The grid; it is not changed.
 * @param {Partial<typeof RASTER_SHAPE>} [shape] - Changes to {@link RASTER_SHAPE}.
 * @returns {{ raster: HeightRaster, faults: MapFault[] }} The same grid with every point a height (`values` a new
 *   `Float32Array`), and what was wrong with it.
 * @throws {RangeError} If the grid cannot be read at all: the wrong number of values, fewer than 4 points a side, or no height in it.
 */
export function mendHeights(raster, shape = {}) {
  const { spikeSlope, spikeLeast, fillTurns } = { ...RASTER_SHAPE, ...shape },
    { columns, rows, missing } = raster,
    [spacingX, spacingZ] = spacings(raster),
    faults = [];
  checkRaster(raster);
  const values = new Float32Array(columns * rows),
    gaps = [];
  for (let k = 0; k < values.length; k++) {
    const height = raster.values[k];
    if (typeof height === 'number' && Number.isFinite(height) && height !== missing) values[k] = height;
    else {
      values[k] = NaN;
      gaps.push(k);
    }
  }
  if (gaps.length === values.length) throw new RangeError('mendHeights: the grid holds no height at all');
  const placeOf = k => [raster.x0 + (k % columns) * spacingX, raster.z0 + Math.floor(k / columns) * spacingZ],
    around = k => {
      const i = k % columns,
        j = Math.floor(k / columns),
        near = [];
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++)
          if ((di || dj) && i + di >= 0 && i + di < columns && j + dj >= 0 && j + dj < rows) near.push(k + dj * columns + di);
      return near;
    };

  // Spikes first, so that none is spread over a gap beside it.
  const least = Math.max(spikeLeast, spikeSlope * Math.min(spacingX, spacingZ));
  for (let k = 0; k < values.length; k++) {
    if (Number.isNaN(values[k])) continue;
    const near = around(k)
      .map(other => values[other])
      .filter(height => !Number.isNaN(height))
      .sort((a, b) => a - b);
    if (near.length < 3 || (values[k] < near[near.length - 1] + least && values[k] > near[0] - least)) continue;
    const middle = near[near.length >> 1];
    faults.push({
      kind: 'height-spike',
      part: 'heights',
      index: k,
      at: placeOf(k),
      mended: true,
      text: `The height ${Math.round(values[k])} m stands alone among heights of about ${Math.round(middle)} m; it was taken for a fault and ${Math.round(middle)} m used.`,
    });
    values[k] = middle;
  }

  if (gaps.length) {
    // ring by ring from the edge of each gap, then smoothed so that no ring shows
    let open = gaps;
    while (open.length) {
      const found = [],
        left = [];
      for (const k of open) {
        const near = around(k).filter(other => !Number.isNaN(values[other]));
        if (near.length) found.push([k, near.reduce((sum, other) => sum + values[other], 0) / near.length]);
        else left.push(k);
      }
      for (const [k, height] of found) values[k] = height;
      open = left;
    }
    const neighbours = gaps.map(around);
    for (let turn = 0; turn < fillTurns; turn++)
      gaps.forEach((k, g) => {
        let sum = 0;
        for (const other of neighbours[g]) sum += values[other];
        values[k] = sum / neighbours[g].length;
      });
    faults.push({
      kind: 'heights-missing',
      part: 'heights',
      index: gaps[0],
      at: placeOf(gaps[0]),
      mended: true,
      text: `${gaps.length} of ${values.length} heights are missing; they were filled from the ground round them.`,
    });
  }
  return { raster: { columns, rows, x0: raster.x0, z0: raster.z0, spacing: [spacingX, spacingZ], values }, faults };
}

/**
 * A grid laid out in degrees, as elevation files come, read again as a grid of metres. The rows of such a file draw together
 * towards the poles, so its points stand in no square grid of the world; each point here is read between the four about it.
 * @param {object} source
 * @param {ArrayLike<number>} source.values - The heights, row by row from north to south.
 * @param {number} source.columns - Points to a row.
 * @param {number} source.rows - Rows of points.
 * @param {number} source.west - Longitude of the first point, degrees.
 * @param {number} source.north - Latitude of the first row, degrees.
 * @param {number} source.step - Degrees between points (one arc second is 1 / 3600).
 * @param {number} [source.missing] - The number that stands for "not measured".
 * @param {{ toWorld: Function, toGlobe: Function }} projection - The world's sheet (`createMapProjection`).
 * @param {number} [spacing] - Metres between the new points: the source's own from north to south when omitted.
 * @returns {HeightRaster} A grid inside the source's edges; NaN where a point is not measured.
 */
export function rasterFromDegrees(source, projection, spacing) {
  const { values, columns, rows, west, north, step, missing } = source,
    east = west + (columns - 1) * step,
    south = north - (rows - 1) * step,
    corners = [
      [west, north],
      [east, north],
      [west, south],
      [east, south],
    ].map(([longitude, latitude]) => projection.toWorld(longitude, latitude)),
    x0 = Math.max(corners[0][0], corners[2][0]),
    x1 = Math.min(corners[1][0], corners[3][0]),
    z0 = Math.max(corners[0][1], corners[1][1]),
    z1 = Math.min(corners[2][1], corners[3][1]),
    metres = spacing ?? (z1 - z0) / (rows - 1),
    across = Math.floor((x1 - x0) / metres) + 1,
    down = Math.floor((z1 - z0) / metres) + 1,
    out = new Float32Array(across * down),
    known = k => (values[k] === missing || values[k] === null ? NaN : values[k]);
  for (let j = 0, k = 0; j < down; j++)
    for (let i = 0; i < across; i++, k++) {
      const [longitude, latitude] = projection.toGlobe(x0 + i * metres, z0 + j * metres),
        column = clamp((longitude - west) / step, 0, columns - 1.000001),
        row = clamp((north - latitude) / step, 0, rows - 1.000001),
        first = Math.floor(row) * columns + Math.floor(column),
        corner = [first, first + 1, first + columns, first + columns + 1].map(known);
      out[k] = bilinear(corner, 2, 0, column % 1, row % 1);
    }
  return { values: out, columns: across, rows: down, x0, z0, spacing: metres };
}

// A smooth curve through b (t = 0) and c (t = 1), whose slopes there come from the points beyond them.
const through = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/**
 * The height of the ground at any place, from a grid of measured heights.
 * @param {HeightRaster} raster - The grid, with every point a height ({@link mendHeights}).
 * @param {object} options
 * @param {{ vnoise: (x: number, z: number, seed: number) => number }} options.noise - Smooth noise, 0 to 1 (`createNoise`).
 * @param {number} [options.seed=0] - Other relief between the same points.
 * @param {Partial<typeof RASTER_SHAPE>} [options.shape] - Changes to {@link RASTER_SHAPE}; `relief: 0` leaves the ground smooth.
 * @returns {{ heightAt: (x: number, z: number) => number, plainAt: (x: number, z: number) => number, roughAt: (x: number, z: number) => number }}
 *   `heightAt`: metres, relief and all; `plainAt`: without the made-up relief; `roughAt`: how many metres the measured points
 *   depart from a smooth ground there. Past the grid's edge the measured ground goes on as it was at the edge, with relief still made up on it.
 */
export function createRasterGround(raster, { noise, seed = 0, shape = {} }) {
  const { relief, longest, fall, shortest } = { ...RASTER_SHAPE, ...shape },
    { values, columns, rows, x0, z0 } = raster,
    [spacingX, spacingZ] = spacings(raster),
    step = Math.min(spacingX, spacingZ),
    at = (i, j) => values[clamp(j, 0, rows - 1) * columns + clamp(i, 0, columns - 1)];
  const waves = []; // each wave of the relief: its turns to a metre and its height
  for (let length = longest * step, height = 1; relief > 0 && length >= shortest; length /= 2, height *= fall)
    waves.push([1 / length, height]);

  // how far each point departs from the smooth curve through the two either side of it, on both axes, and the mean of that about it
  const departs = new Float32Array(columns * rows),
    rough = new Float32Array(columns * rows);
  for (let j = 0, k = 0; j < rows; j++)
    for (let i = 0; i < columns; i++, k++) {
      const inner = Math.min(Math.max(i, 2), columns - 3),
        down = Math.min(Math.max(j, 2), rows - 3),
        offX = at(inner, j) - (4 * (at(inner - 1, j) + at(inner + 1, j)) - at(inner - 2, j) - at(inner + 2, j)) / 6,
        offZ = at(i, down) - (4 * (at(i, down - 1) + at(i, down + 1)) - at(i, down - 2) - at(i, down + 2)) / 6;
      departs[k] = (offX * offX + offZ * offZ) / 2;
    }
  for (let j = 0, k = 0; j < rows; j++)
    for (let i = 0; i < columns; i++, k++) {
      let sum = 0,
        count = 0;
      for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1); b++)
        for (let a = Math.max(0, i - 1); a <= Math.min(columns - 1, i + 1); a++, count++) sum += departs[b * columns + a];
      rough[k] = Math.sqrt(sum / count);
    }

  const wavesAt = (x, z) => {
    let sum = 0;
    for (let w = 0; w < waves.length; w++) sum += waves[w][1] * (noise.vnoise(x * waves[w][0], z * waves[w][0], seed + 411 + w) - 0.5);
    return sum;
  };
  const pinned = new Float32Array(waves.length ? columns * rows : 0); // the waves at the points themselves, which are taken off between them
  for (let k = 0; k < pinned.length; k++) pinned[k] = wavesAt(x0 + (k % columns) * spacingX, z0 + Math.floor(k / columns) * spacingZ);

  // where the place last looked up lies in the grid: its cell's column and row, and the shares of the way across it
  let column = 0,
    row = 0,
    shareX = 0,
    shareZ = 0;
  function locate(x, z) {
    const u = clamp((x - x0) / spacingX, 0, columns - 1),
      v = clamp((z - z0) / spacingZ, 0, rows - 1);
    column = Math.min(columns - 2, Math.floor(u));
    row = Math.min(rows - 2, Math.floor(v));
    shareX = u - column;
    shareZ = v - row;
  }
  const alongRow = j => through(at(column - 1, j), at(column, j), at(column + 1, j), at(column + 2, j), shareX);
  const plain = () => through(alongRow(row - 1), alongRow(row), alongRow(row + 1), alongRow(row + 2), shareZ);
  const between = grid => bilinear(grid, columns, row * columns + column, shareX, shareZ);

  return {
    heightAt(x, z) {
      locate(x, z);
      const height = plain();
      if (!waves.length) return height;
      const broken = between(rough);
      return broken > 0 ? height + relief * broken * (wavesAt(x, z) - between(pinned)) : height;
    },
    plainAt(x, z) {
      locate(x, z);
      return plain();
    },
    roughAt(x, z) {
      locate(x, z);
      return between(rough);
    },
  };
}
