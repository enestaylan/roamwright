/**
 * A land's baked ground from a world's shape functions: one main sheet that every builder, walker and map of the land reads
 * (`land-sheet.js`), and any coarser sheets that carry the ground on past its edge, which are only drawn. The world says what
 * a point of ground is (`point`: its height and whatever channels it names, a colour, a cover, a water depth), what must be
 * worked out once before the first row (`prepare`), what a slope does to a point's channels once the heights are finished
 * (`slope`), and how its horizon angles are traced (`horizon`); this module owns everything else of the sheets' life:
 * laying them out, baking their rows (on a pool's workers, `runtime/workers/land-bake.js`, or on the page: the same arithmetic),
 * finishing their normals and horizon angles, the fixed order their arrays are kept and handed over in, and letting go.
 *
 * Nothing here imports Three.js or a browser global, so a worker lays out the same land and bakes its share of the rows.
 * The sheets are drawn by `terrainChunks` (`terrain-chunks.js`) under a ground material made with `createLandMaterial`
 * (`rendering/land/land-material.js`).
 *
 * ```js
 * const land = createLand({ point: (sheet, k, x, z) => (sheet.heights[k] = 10 + 6 * Math.sin(x / 120) * Math.cos(z / 90)) });
 * ```
 *
 * @level place
 * @need a land's ground from two or three functions of your own
 * @module
 */

import { gridTriangleHeight, nearestGridIndex } from './grid-sample.js';
import { bakeHorizonAngles } from './horizon-angles.js';
import { bakeSheetNormals, bakeSheetRows, createLandSheet, landSheetArrays, sheetNormal } from './land-sheet.js';

/** Arrays every sheet has before its own channels: one height to a point, then the normals and horizon angles that follow from the heights. */
const FIRST_PARTS = ['heights', 'normals', 'horizon'];
/** Arrays that follow from the finished heights rather than being baked a row at a time. */
const FINISHED = new Set(['normals', 'horizon']);

/**
 * The frame of a sheet, as `createLandSheet` takes it, with the channels it holds.
 * @typedef {object} LandFrame
 * @property {number} x0 - World X of the first point.
 * @property {number} z0 - World Z of the first point.
 * @property {number} spacing - Metres between points.
 * @property {number} stride - Points to a row.
 * @property {number} [rows] - Rows of points; `stride` when omitted.
 * @property {number} cells - Grid cells to a drawn chunk.
 * @property {number} [size] - Metres across.
 * @property {Record<string, import('./land-sheet.js').SheetChannel>} channels - The sheet's own channels, by name, in the order they are kept.
 * @property {(sheet: import('./land-sheet.js').LandSheet, k: number) => number} [crest] - How far a point keeps its crests sharp (`createLandSheet`).
 */

/**
 * @typedef {object} Land
 * @property {import('./land-sheet.js').LandSheet} sheet - The main sheet: the same object for the life of the land, laid out
 *   anew by each `layOut`, so references to it held by a world's builders stay good. Its arrays are null until laid out.
 * @property {(layout: { frame: LandFrame, beyond?: LandFrame[], normals?: boolean, horizonAngles?: boolean }) => import('./land-sheet.js').LandSheet[]} layOut -
 *   Lays the sheets out empty: the main sheet in `frame`, and one sheet for each of `beyond`. `normals` false leaves out the
 *   normals and horizon angles (a worker, which bakes rows only); `horizonAngles` false leaves out only the horizon angles (a
 *   ground drawn without the low sun's horizon shadows). Returns the sheets beyond.
 * @property {() => import('./land-sheet.js').LandSheet[]} sheets - The main sheet, then the sheets beyond it.
 * @property {(sheet: import('./land-sheet.js').LandSheet) => ArrayLike<number>[]} rowArrays - The arrays of a sheet that are
 *   baked a row at a time, in their fixed order: what a pool's row jobs hand back (`cutRows`).
 * @property {() => ArrayLike<number>[]} bakeArrays - Every array of every sheet the bake fills, in a fixed order: what is kept between visits.
 * @property {(sheet: import('./land-sheet.js').LandSheet, startRow: number, endRow: number) => void} bakeRows - Bakes rows
 *   [startRow, endRow) of a sheet, preparing the land first if no row has been baked since it was laid out.
 * @property {() => void} bakeNormals - Every sheet's normals from its finished heights, each slope handed to the world's `slope`.
 * @property {(sheet: import('./land-sheet.js').LandSheet, startRow: number, endRow: number, withChannels?: boolean) => void} bakeNormalRows -
 *   Rows [startRow, endRow) of a sheet's normals and, unless `withChannels` is false, its slope-dependent channels: a pool
 *   can bake colour bands independently, or take normals alone for geometry that needs nothing else.
 * @property {(sheet: import('./land-sheet.js').LandSheet) => void} bakeHorizon - A sheet's horizon angles from its finished heights, where it has them.
 * @property {() => void} releaseNormals - Lets go of every sheet's normals once the meshes have drawn their slope from them; `normalAt` works one out again.
 * @property {() => void} forget - Lets go of every array of every sheet and of the sheets beyond; the next `layOut` starts afresh.
 * @property {(x: number, z: number) => number} heightAt - The height of the main sheet's triangles at (x, z), as its finest mesh draws them.
 * @property {(x: number, z: number) => number} pointAt - The index of the main sheet's point nearest (x, z).
 */

/**
 * Make a land: its sheets are laid out by `layOut` and baked by the world's hooks.
 * @param {object} hooks
 * @param {(sheet: import('./land-sheet.js').LandSheet, k: number, x: number, z: number) => void} hooks.point - Fills point
 *   `k`, at world (x, z), of every array a sheet's rows hold.
 * @param {() => void} [hooks.prepare] - What the rows are baked from, worked out once after a layout, before its first row
 *   (in whichever thread bakes it).
 * @param {(sheet: import('./land-sheet.js').LandSheet, k: number, dx: number, dz: number) => void} [hooks.slope] - Called for each
 *   point as the normals are baked, with its fall along X and Z: for what a slope makes of its colours (bare rock on steep ground).
 * @param {(sheet: import('./land-sheet.js').LandSheet) => { steps?: Float32Array | number[], coarse?: number }} [hooks.horizon] -
 *   How a sheet's horizon angles are traced (`bakeHorizonAngles`' options).
 * @param {(sheet: import('./land-sheet.js').LandSheet, i: number, j: number, out: number[]) => number[]} [hooks.gradient] -
 *   How a sheet's fall along X and Z is read, where its edge or crest rule differs from `sheetSlope`; normals and the
 *   `slope` hook both use it, and `normalAt` keeps it after the normal array is released.
 * @param {(dx: number, dz: number, out: number[]) => number[]} [hooks.normalize] - How a fall becomes a unit normal, where
 *   a sheet keeps its own arithmetic as well as its own gradient.
 * @returns {Land}
 */
export function createLand({ point, prepare = () => {}, slope, horizon = () => ({}), gradient, normalize }) {
  const sheet = {
    cells: 0,
    stride: 0,
    rows: 0,
    spacing: 0,
    x0: 0,
    z0: 0,
    size: 0,
    heights: null,
    normals: null,
    horizon: null,
    normalAt: (k, out) => sheetNormal(sheet, k, out, gradient, normalize),
  };
  let beyond = [],
    parts = FIRST_PARTS, // the main sheet's arrays by name, in their kept order
    prepared = false;
  const partsOf = new WeakMap(); // each sheet beyond: its arrays by name

  function layOut({ frame, beyond: farther = [], normals = true, horizonAngles = normals }) {
    const { channels, crest, rows = frame.stride, size = (frame.stride - 1) * frame.spacing, ...rest } = frame;
    Object.assign(sheet, rest, { rows, size }, landSheetArrays(frame.stride * rows, channels, normals, horizonAngles));
    sheet.crestAt = crest ? k => crest(sheet, k) : undefined;
    parts = [...FIRST_PARTS, ...Object.keys(channels)];
    beyond = farther.map(far => {
      const made = createLandSheet({ ...far, normals, horizonAngles });
      partsOf.set(made, [...FIRST_PARTS, ...Object.keys(far.channels)]);
      return made;
    });
    prepared = false;
    return beyond;
  }
  const sheets = () => [sheet, ...beyond];
  const namesOf = s => (s === sheet ? parts : partsOf.get(s));
  const rowArrays = s =>
    namesOf(s)
      .filter(name => !FINISHED.has(name) && s[name])
      .map(name => s[name]);
  const bakeArrays = () =>
    sheets().flatMap(s =>
      namesOf(s)
        .map(name => s[name])
        .filter(Boolean),
    );

  function bakeRows(s, startRow, endRow) {
    if (!prepared) {
      prepared = true;
      prepare();
    }
    bakeSheetRows(s, startRow, endRow, point);
  }
  function bakeNormalRows(s, startRow, endRow, withChannels = true) {
    const onPoint = withChannels && slope ? (k, dx, dz) => slope(s, k, dx, dz) : undefined;
    bakeSheetNormals(s, onPoint, { startRow, endRow, gradient, normalize });
  }
  function bakeNormals() {
    for (const s of sheets()) bakeNormalRows(s, 0, s.rows);
  }
  function bakeHorizon(s) {
    if (s?.horizon) s.horizon.set(bakeHorizonAngles(s.heights, s.stride, s.rows, s.spacing, horizon(s)));
  }
  function releaseNormals() {
    for (const s of sheets()) s.normals = null;
  }
  function forget() {
    for (const s of sheets()) for (const name of namesOf(s)) s[name] = null;
    beyond = [];
  }
  return {
    sheet,
    layOut,
    sheets,
    rowArrays,
    bakeArrays,
    bakeRows,
    bakeNormals,
    bakeNormalRows,
    bakeHorizon,
    releaseNormals,
    forget,
    heightAt: (x, z) => gridTriangleHeight(sheet, sheet.heights, x, z),
    pointAt: (x, z) => nearestGridIndex(sheet, x, z),
  };
}
