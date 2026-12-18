/**
 * A land's sheet: one square grid of points holding everything a land bakes once and then reads (heights, normals, the
 * horizon's angles for low-sun shadows, and whatever channels the land names: colours, covers, water depth). The meshes
 * (`terrainChunks`), what walks on the land and its map all read the same sheet, on the page and in workers.
 *
 * A sheet is a plain object: its frame (`x0`, `z0`, `spacing`, `stride`, `rows`, as `grid-sample.js` reads it), `cells`
 * (grid cells to a drawn chunk), and its arrays by name. A land bakes its rows a band at a time ({@link bakeSheetRows},
 * on a pool of workers through `runtime/land-bake.js`), then its normals from the finished heights
 * ({@link bakeSheetNormals}). Nothing here knows what a land's channels mean but the water's depth, which the water's
 * material reads ({@link writeWaterDepth}).
 * @module
 */

import { clamp, lerp } from '../math/scalar.js';

/**
 * A channel of a sheet: its array type and how many numbers it holds to a point; `null` leaves the channel out (its name is then null on the sheet).
 * @typedef {[Float32ArrayConstructor | Uint8ArrayConstructor | Uint16ArrayConstructor, number] | null} SheetChannel
 */

/**
 * @typedef {object} LandSheet
 * @property {number} x0 - World X of the first point.
 * @property {number} z0 - World Z of the first point.
 * @property {number} spacing - Metres between points.
 * @property {number} stride - Points to a row.
 * @property {number} rows - Rows of points.
 * @property {number} size - Metres across.
 * @property {number} cells - Grid cells to a drawn chunk.
 * @property {Float32Array} heights - One height to a point.
 * @property {Float32Array | null} normals - Three numbers to a point, until the land lets them go (`normalAt` then).
 * @property {Uint8Array | null} horizon - Eight horizon angles to a point (`horizon-angles.js`).
 * @property {(k: number, out: number[]) => number[]} normalAt - A point's normal worked out again from the heights.
 * @property {(k: number) => number} [crestAt] - How far point `k` keeps its crests sharp, 0 to 1 (loose sand).
 */

/**
 * The empty arrays of a sheet.
 * @param {number} points - Grid points (`stride * rows`).
 * @param {Record<string, SheetChannel>} channels - The land's own channels, by name.
 * @param {boolean} [normals=true] - Whether it has normals and horizon angles: false where only rows are baked (a worker), since both follow from the finished heights.
 * @param {boolean} [horizonAngles=normals] - Whether it has horizon angles, for a land whose ground is drawn without the low sun's horizon shadows (false).
 * @returns {Record<string, Float32Array | Uint8Array | Uint16Array | null>} `heights`, `normals`, `horizon` and each channel.
 */
export function landSheetArrays(points, channels, normals = true, horizonAngles = normals) {
  const arrays = {
    heights: new Float32Array(points),
    normals: normals ? new Float32Array(points * 3) : null,
    horizon: horizonAngles ? new Uint8Array(points * 8) : null,
  };
  for (const name in channels) arrays[name] = channels[name] ? new channels[name][0](points * channels[name][1]) : null;
  return arrays;
}

/**
 * Make a sheet.
 * @param {object} frame
 * @param {number} frame.x0 - World X of the first point.
 * @param {number} frame.z0 - World Z of the first point.
 * @param {number} frame.spacing - Metres between points.
 * @param {number} frame.stride - Points to a row.
 * @param {number} [frame.rows] - Rows of points; `stride` when omitted.
 * @param {number} frame.cells - Grid cells to a drawn chunk.
 * @param {number} [frame.size] - Metres across, where a land has the figure itself; worked out from the frame when omitted.
 * @param {Record<string, SheetChannel>} [frame.channels] - The land's own channels.
 * @param {boolean} [frame.normals=true] - See {@link landSheetArrays}.
 * @param {boolean} [frame.horizonAngles] - See {@link landSheetArrays}.
 * @param {(sheet: LandSheet, k: number) => number} [frame.crest] - How far a point keeps its crests sharp, read off the sheet.
 * @returns {LandSheet}
 */
export function createLandSheet({
  x0,
  z0,
  spacing,
  stride,
  rows = stride,
  cells,
  size = (stride - 1) * spacing,
  channels = {},
  normals = true,
  horizonAngles = normals,
  crest,
}) {
  const sheet = {
    cells,
    stride,
    rows,
    spacing,
    x0,
    z0,
    size,
    ...landSheetArrays(stride * rows, channels, normals, horizonAngles),
    normalAt: (k, out) => sheetNormal(sheet, k, out),
  };
  if (crest) sheet.crestAt = k => crest(sheet, k);
  return sheet;
}

/**
 * Bake rows of a sheet: ask the land about each point in turn, a row at a time along X.
 * @param {LandSheet} sheet - The sheet.
 * @param {number} j0 - The first row.
 * @param {number} j1 - One past the last row.
 * @param {(sheet: LandSheet, k: number, x: number, z: number) => void} point - Fills point `k`, at world (x, z), of every array the rows hold.
 */
export function bakeSheetRows(sheet, j0, j1, point) {
  const { stride, spacing } = sheet;
  for (let j = j0; j < j1; j++)
    for (let i = 0; i < stride; i++) point(sheet, j * stride + i, sheet.x0 + i * spacing, sheet.z0 + j * spacing);
}

// How steeply the ground falls across a point of height h, from the heights before and after it (a and b away): the steeper
// of the two sides, so that on loose sand a dune's crest and the foot of its slip face stay sharp lines.
function steeperSlope(before, h, after, a, b) {
  const back = a ? (before - h) / a : 0,
    on = b ? (h - after) / b : 0;
  return Math.abs(back) > Math.abs(on) ? back : on;
}
/**
 * How the ground of a sheet falls across a grid point, from its finished heights. Where the sheet says its crests are
 * kept sharp (`crestAt`, loose sand), the steeper of the two sides is taken, so a dune's crest and the foot of its slip
 * face stay sharp lines.
 * @param {LandSheet} sheet - The sheet.
 * @param {number} i - The point's column.
 * @param {number} j - The point's row.
 * @param {number[]} out - Receives the fall along X and along Z, as rise over run.
 * @returns {number[]} `out`.
 */
export function sheetSlope(sheet, i, j, out) {
  const { heights, stride, rows, spacing } = sheet,
    k = j * stride + i,
    west = Math.max(0, i - 1),
    east = Math.min(stride - 1, i + 1),
    north = Math.max(0, j - 1),
    south = Math.min(rows - 1, j + 1),
    sandy = sheet.crestAt ? sheet.crestAt(k) : 0,
    a = (i - west) * spacing,
    b = (east - i) * spacing,
    c = (j - north) * spacing,
    e = (south - j) * spacing,
    before = heights[j * stride + west],
    after = heights[j * stride + east],
    above = heights[north * stride + i],
    below = heights[south * stride + i];
  let dx = (before - after) / (a + b),
    dz = (above - below) / (c + e);
  if (sandy > 0) {
    dx = lerp(dx, steeperSlope(before, heights[k], after, a, b), sandy);
    dz = lerp(dz, steeperSlope(above, heights[k], below, c, e), sandy);
  }
  out[0] = dx;
  out[1] = dz;
  return out;
}
const _slope = [0, 0], // scratch of sheetNormal and bakeSheetNormals
  _normal = [0, 0, 0];
function unitNormal(dx, dz, out) {
  const len = Math.hypot(dx, 1, dz);
  out[0] = dx / len;
  out[1] = 1 / len;
  out[2] = dz / len;
  return out;
}

/**
 * The normal of a sheet's ground at a point, from its heights: the same numbers {@link bakeSheetNormals} wrote, for those
 * who need one after the sheet has let its normals go.
 * @param {LandSheet} sheet - The sheet.
 * @param {number} k - The point's index.
 * @param {number[]} out - Receives the unit normal [x, y, z].
 * @param {(sheet: LandSheet, i: number, j: number, out: number[]) => number[]} [gradient=sheetSlope] - How the ground's
 *   fall is read, for a sheet with its own edge or crest rule.
 * @param {(dx: number, dz: number, out: number[]) => number[]} [normalize=unitNormal] - How the fall becomes a unit normal.
 * @returns {number[]} `out`.
 */
export function sheetNormal(sheet, k, out, gradient = sheetSlope, normalize = unitNormal) {
  return normalize(...gradient(sheet, k % sheet.stride, Math.floor(k / sheet.stride), _slope), out);
}

/**
 * A sheet's normals from its finished heights.
 * @param {LandSheet} sheet - The sheet, with its `normals`.
 * @param {(k: number, dx: number, dz: number) => void} [onPoint] - Called for each point with its fall along X and Z, for
 * what a land's colours make of a slope (bare rock showing through on steep ground).
 * @param {number} [startRow=0] - The first row to bake.
 * @param {number} [endRow=sheet.rows] - One past the last row to bake.
 * @param {(sheet: LandSheet, i: number, j: number, out: number[]) => number[]} [gradient=sheetSlope] - How the ground's
 *   fall is read, for a sheet with its own edge or crest rule.
 * @param {(dx: number, dz: number, out: number[]) => number[]} [normalize=unitNormal] - How the fall becomes a unit normal.
 */
export function bakeSheetNormals(sheet, onPoint, startRow = 0, endRow = sheet.rows, gradient = sheetSlope, normalize = unitNormal) {
  const { normals, stride } = sheet;
  for (let j = startRow; j < endRow; j++)
    for (let i = 0; i < stride; i++) {
      const k = j * stride + i,
        [dx, dz] = gradient(sheet, i, j, _slope),
        [nx, ny, nz] = normalize(dx, dz, _normal);
      normals[k * 3] = nx;
      normals[k * 3 + 1] = ny;
      normals[k * 3 + 2] = nz;
      if (onPoint) onPoint(k, dx, dz);
    }
}

/** How the water's depth is kept in a sheet's depth channel: from `below` metres under the ground, over `span` metres. */
export const WATER_DEPTH = { below: 2, span: 10 };
const DEPTH_BYTES_A_METRE = 255 / WATER_DEPTH.span;

/**
 * Write a point of a sheet's depth channel (four bytes to a point), as the water's material reads it: R the depth of the
 * water over the ground, G how open its shore is, B how sheltered the water is, A how far it is the sea's (255) and not
 * an inland water's (0): a river handed over to the sea at its mouth lies between.
 * @param {Uint8Array} depth - The channel.
 * @param {number} k - The point's index.
 * @param {number} water - The level of the water that lies there.
 * @param {number} ground - The height of the ground.
 * @param {number} shelter - How sheltered the place is, 0 to 1.
 * @param {boolean | number} inland - Whether the water is a lake's or a river's, not the sea's; or how far, 0 to 1.
 */
export function writeWaterDepth(depth, k, water, ground, shelter, inland) {
  depth[k * 4] = 255 * clamp((water - ground + WATER_DEPTH.below) / WATER_DEPTH.span, 0, 1);
  depth[k * 4 + 1] = 235;
  depth[k * 4 + 2] = 215 * Math.max(shelter, +inland);
  depth[k * 4 + 3] = 255 * (1 - inland);
}

/**
 * Metres of water over the ground at a point, read back off the depth channel: negative where the ground stands clear,
 * down to `-WATER_DEPTH.below`.
 * @param {Uint8Array} depth - The channel.
 * @param {number} k - The point's index.
 * @returns {number} Metres of water.
 */
export const readWaterDepth = (depth, k) => depth[k * 4] / DEPTH_BYTES_A_METRE - WATER_DEPTH.below;

/**
 * The depth channel of a water body standing at its own level over part of a land (a flood, a lake raised by a dam, a
 * sea let into a basin), the land's ground under it read point by point: a grid of `cols` by `rows` points `step` metres apart
 * from (`x0`, `z0`), four bytes a point as {@link writeWaterDepth} writes them, inland and sheltered. Over the last `shore`
 * metres inside its edge the water is written as standing a little under the ground, so a sheet laid over the rectangle fades
 * out there instead of ending in a straight line where the ground lies under the level. A side given no shore is left open, for
 * a water laid as two sheets side by side (a fine one where it is seen near, a coarse one beyond): neither fades where they meet.
 * @param {object} options
 * @param {number} options.x0 - World X of the grid's first column, in metres.
 * @param {number} options.z0 - World Z of the grid's first row, in metres.
 * @param {number} options.cols - Points across X.
 * @param {number} options.rows - Points across Z.
 * @param {number} options.step - Metres between points.
 * @param {number} options.level - The water's level.
 * @param {(x: number, z: number) => number} options.ground - The ground's height at a point.
 * @param {number | { west?: number, east?: number, north?: number, south?: number }} [options.shore=0] - Metres inside the
 *   edge over which the water fades out: one for every side, or each side its own (west the grid's first column, north its first
 *   row), a side left out or 0 being open.
 * @param {Float32Array} [options.heights] - Takes the ground's height at each point as it is sampled (`cols * rows` values, row
 *   by row), for a shore laid from the same samples (`ground-drape.js` `shoreBandPatch`) instead of the ground being read twice.
 * @returns {Uint8Array} The channel, `cols * rows * 4` bytes, row by row.
 */
export function raisedWaterDepth({ x0, z0, cols, rows, step, level, ground, shore = 0, heights = null }) {
  const depth = new Uint8Array(cols * rows * 4),
    dry = WATER_DEPTH.below * 0.5, // metres under the ground the faded water is written as standing
    side = typeof shore === 'number' ? { west: shore, east: shore, north: shore, south: shore } : shore,
    // how much of the water is kept at `metres` inside a side whose shore is `width` metres
    keep = (metres, width) => (width > 0 ? clamp(metres / width, 0, 1) : 1);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        h = ground(x, z),
        kept = Math.min(
          keep(i * step, side.west),
          keep((cols - 1 - i) * step, side.east),
          keep(j * step, side.north),
          keep((rows - 1 - j) * step, side.south),
        ),
        water = lerp(Math.min(level, h - dry), level, kept);
      if (heights) heights[j * cols + i] = h;
      writeWaterDepth(depth, j * cols + i, water, h, 1, true);
    }
  return depth;
}
