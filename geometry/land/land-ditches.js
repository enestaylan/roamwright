/**
 * The ground of a banked road with ditches, laid finer than the land's mesh. A heightfield with a point every few metres
 * cannot hold a ditch and the dyke beyond it, a few metres each: its triangles stand over the ditch's floor and cut its sides
 * into a zigzag. So beside such a road the ground is laid again as its earthworks are shaped (`land-earthworks.js`), a row
 * every few metres along it and a column every metre or less across, from the road's middle out over the plain, and the
 * land's mesh is drawn lower wherever it lies under that ground ({@link DitchedGround.sunkAt}, which `terrainChunks`
 * asks), so that none of it shows through. Over the plain at its edges the finer ground lies a little over the mesh, and
 * tucks under it at the very edge. What stands or walks on the ground stands on the finer ground ({@link DitchedGround.relief}).
 *
 * Typed arrays only, the same on a page and in a worker; the caller makes meshes of the strips.
 *
 * ```js
 * const { fbm, vnoise } = createNoise(7),
 *   earthworks = createEarthworks({ fbm, vnoise }),
 *   ditched = createDitchedGround({ earthworks });
 * ```
 *
 * @level part
 * @need a road's bank and ditches with sides that hold, where the land's mesh is too coarse
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { gridCell, triangleWeights } from './grid-sample.js';
import { nearestPathPoint } from '../ground/path-field.js';

/**
 * The shape of the finer ground, in metres unless said. Pass any of these to {@link createDitchedGround} to change it.
 */
export const DITCHED_GROUND_SHAPE = {
  /** The mesh is drawn this much lower under the finer ground: more than its triangles stand over a ditch's floor. */
  sink: 2.5,
  /** Past a dyke's foot the finer ground runs on over the plain this far: past the last cell of the mesh, at its coarsest drawn level, that has a point sunk. */
  rim: 26,
  /** Between its rows, along the road. */
  along: 2,
  /** Rows of the near version to one of the far version's. */
  farRows: 4,
  /** Rows to a piece, each culled on its own (a multiple of `farRows`). */
  rows: 64,
  /** It keeps this far over the mesh where it lies on the plain, */
  lift: 0.04,
  /** and lies this far under it at its edges, and on the bank's top where the mesh there is whole: a road drawn on the ground shows. */
  tuck: 0.1,
  /** Metres of ground to one unit of the strips' texture coordinates, as the land's own mesh has them. */
  grain: 9,
};

/**
 * One piece of the finer ground, as the arrays of an indexed mesh.
 * @typedef {object} StripArrays
 * @property {Float32Array} position - World positions.
 * @property {Float32Array} normal - Its own normals, from its neighbouring points.
 * @property {Float32Array} uv - The ground's grain coordinates.
 * @property {Uint16Array} index - Two triangles to a cell, facing up.
 */

/**
 * @typedef {object} DitchedGround
 * @property {(sheet: { x0: number, z0: number, spacing: number, stride: number, heights: Float32Array }) => void} layOver -
 * Works out the finer ground of the earthworks' ditched roads over a land's sheet, once the earthworks are laid out and the heights baked.
 * @property {() => void} forget - Lets go of what was laid.
 * @property {(k: number) => number} sunkAt - Metres the land's mesh is drawn lower at grid point `k`.
 * @property {(x: number, z: number) => number} relief - Metres the finer ground stands over the mesh's triangles at a place; 0 away from a ditched road.
 * @property {() => { near: StripArrays, far: StripArrays }[]} strips - The finer ground in pieces, each near and far (the far version a row every `farRows` and coarser columns).
 */

/**
 * Make the finer ground of a land's ditched roads.
 * @param {object} options
 * @param {import('./land-earthworks.js').Earthworks} options.earthworks - The land's earthworks.
 * @param {Partial<typeof DITCHED_GROUND_SHAPE>} [options.shape] - Changes to {@link DITCHED_GROUND_SHAPE}.
 * @returns {DitchedGround}
 */
export function createDitchedGround({ earthworks, shape = {} }) {
  const {
    sink: SINK,
    rim: RIM,
    along: ALONG,
    farRows: FAR_ROWS,
    rows: ROWS,
    lift: LIFT,
    tuck: TUCK,
    grain: GRAIN,
  } = { ...DITCHED_GROUND_SHAPE, ...shape };
  const { bankHeight, plainAt } = earthworks,
    near = { d: 0, t: 0, side: 1 }; // the nearest point of the path last asked about
  // Its columns across, from the road's middle: [from, to, metres between near, metres between far] for each part of the road's
  // earthworks (the bank's `at`), fine on the sides of the ditches and dykes, coarser on their level floors and tops
  // and over the plain. The far version (seen far off, where a metre is a few pixels) keeps four columns
  // on each side and the dyke's foot, which round each eased slope off by less than a tenth of a metre.
  const parts = bank => [
    [0, bank.top, 2, 3],
    [bank.top, bank.at[0], 0.5, 0.9],
    [bank.at[0], bank.at[1], 1, 3],
    [bank.at[1], bank.at[2], 0.5, 0.9],
    [bank.at[2], bank.at[3], 1.4, 7],
    [bank.at[3], bank.at[4], 0.7, 1.75],
    [bank.at[4], bank.at[4] + 6, 1.5, 3],
    [bank.at[4] + 6, bank.at[4] + RIM, 5, 5],
  ];
  // For each ditched road, the points of the sheet's grid near it: the height its earthworks give each (with the plain under the
  // road standing for the ground beyond them), and whether the mesh is drawn sunk there.
  let tables = [],
    sheet = null; // the sheet they are laid over
  function layOver(land) {
    sheet = land;
    tables = earthworks.ditchedBanks().map(bank => {
      const { spacing, x0, z0 } = sheet,
        reach = bank.at[4] + RIM + 2 * spacing,
        last = sheet.stride - 1,
        firstColumn = clamp(Math.floor((bank.box[0] - reach - x0) / spacing), 0, last),
        lastColumn = clamp(Math.ceil((bank.box[1] + reach - x0) / spacing), 0, last),
        firstRow = clamp(Math.floor((bank.box[2] - reach - z0) / spacing), 0, last),
        lastRow = clamp(Math.ceil((bank.box[3] + reach - z0) / spacing), 0, last),
        columnCount = lastColumn - firstColumn + 1,
        rowCount = lastRow - firstRow + 1,
        laid = new Float32Array(columnCount * rowCount),
        sunk = new Uint8Array(columnCount * rowCount),
        from = bank.dug[0], // metres along the road over which the finer ground is laid
        to = (bank.n - 1) * bank.step - bank.dug[0];
      for (let j = 0; j < rowCount; j++)
        for (let i = 0; i < columnCount; i++) {
          const x = x0 + (firstColumn + i) * spacing,
            z = z0 + (firstRow + j) * spacing;
          if (!nearestPathPoint(bank, x, z, reach, near)) continue;
          const at = near.t * (bank.n - 1),
            s = at * bank.step;
          laid[j * columnCount + i] = bankHeight(bank, at, near.d, plainAt(bank, at));
          // sunk under the earthworks, a cell of the mesh at its third level clear of the finer ground's ends
          sunk[j * columnCount + i] = near.d <= bank.at[4] && s > from + RIM && s < to - RIM ? 1 : 0;
        }
      return { b: bank, i0: firstColumn, j0: firstRow, ni: columnCount, nj: rowCount, laid, sunk, from, to, reach: bank.at[4] + RIM };
    });
  }
  // Lets go of the tables and the sheet (a land is let go).
  function forget() {
    tables = [];
    sheet = null;
  }
  // Metres the ground's mesh is drawn lower at point k of the land's grid.
  function sunkAt(k) {
    const table = tables;
    for (let t = 0; t < table.length; t++) {
      const { i0: firstColumn, j0: firstRow, ni: columnCount, nj: rowCount, sunk } = table[t],
        i = (k % sheet.stride) - firstColumn,
        j = Math.floor(k / sheet.stride) - firstRow;
      if (i >= 0 && j >= 0 && i < columnCount && j < rowCount && sunk[j * columnCount + i]) return SINK;
    }
    return 0;
  }
  // The sheet's grid round (x, z), as the mesh's triangles have it: its cell, and the weights of the cell's corner points in the
  // triangle (x, z) lies in (grid-sample.js).
  const cell = { i: 0, j: 0, a: 0, b: 0, k: 0, w: [0, 0, 0, 0] };
  function cellOf(x, z) {
    gridCell(sheet, x, z, 1e-4, cell);
    triangleWeights(cell.a, cell.b, cell.w);
    return cell;
  }
  // What the mesh's triangles make of table T's heights at (x, z) (cellOf has been asked).
  function laidByMesh(table) {
    const { i, j, w } = cell,
      k = (j - table.j0) * table.ni + (i - table.i0);
    return w[0] * table.laid[k] + w[1] * table.laid[k + 1] + w[2] * table.laid[k + table.ni] + w[3] * table.laid[k + table.ni + 1];
  }
  // Metres the finer ground at (x, z) stands over the mesh's triangles drawn from the true heights: what the
  // earthworks' shape has that the mesh's points every 6 m round off. 0 away from a ditched road.
  function relief(x, z) {
    const table = tables;
    for (let t = 0; t < table.length; t++) {
      const tb = table[t],
        bank = tb.b;
      if (!nearestPathPoint(bank, x, z, tb.reach, near)) continue;
      const at = near.t * (bank.n - 1),
        s = at * bank.step;
      if (s < tb.from || s > tb.to) continue;
      const own = bankHeight(bank, at, near.d, plainAt(bank, at));
      cellOf(x, z);
      return own - laidByMesh(tb);
    }
    return 0;
  }
  // The finer ground beside each ditched road of the land laid out, in pieces of ROWS rows: for each piece the arrays of a mesh
  // laid over the ground's own and lit by its own normals, near and far ({ near, far }), the far
  // version a row every FAR_ROWS and its coarser columns. On the page, once the land is baked.
  function strips() {
    const pieces = [];
    for (const table of tables) {
      const near = columns(table.b, 2),
        far = columns(table.b, 3),
        rows = Math.round((table.to - table.from) / ALONG) + 1;
      for (let fromRing = 0; fromRing < rows - 1; fromRing += ROWS) {
        const r1 = Math.min(rows - 1, fromRing + ROWS);
        pieces.push({ near: stripPiece(table, near, fromRing, r1, 1, rows), far: stripPiece(table, far, fromRing, r1, FAR_ROWS, rows) });
      }
    }
    return pieces;
  }
  // The metres from the road's middle of the columns of bank b's finer ground, at the spacing in place `which` of its parts.
  function columns(bank, which) {
    const across = [0];
    for (const part of parts(bank)) {
      const [from, to] = part,
        n = Math.max(1, Math.round((to - from) / part[which]));
      for (let c = 1; c <= n; c++) across.push(from + ((to - from) * c) / n);
    }
    return across;
  }
  // Rows `fromRing` to `toRing` (every `every`, and the last) of the `rows` of the finer ground beside a table's road, both sides, its columns `across`
  // metres from the road's middle.
  function stripPiece(table, across, fromRing, toRing, every, rows) {
    const bank = table.b,
      { heights, stride } = sheet,
      acrossCount = across.length,
      n = Math.ceil((toRing - fromRing) / every) + 1,
      count = 2 * n * acrossCount,
      position = new Float32Array(count * 3),
      normal = new Float32Array(count * 3),
      uv = new Float32Array(count * 2),
      index = new Uint16Array(2 * (n - 1) * (acrossCount - 1) * 6),
      step = (table.to - table.from) / (rows - 1);
    let vertex = 0;
    for (const side of [-1, 1])
      for (let row = 0; row < n; row++) {
        const ring = Math.min(toRing, fromRing + row * every),
          s = table.from + ring * step,
          at = s / bank.step,
          i = Math.min(bank.n - 2, Math.floor(at)),
          f = at - i,
          [ax, az] = bank.line[i],
          [bx, bz] = bank.line[i + 1],
          len = Math.hypot(bx - ax, bz - az),
          dx = (bx - ax) / len,
          dz = (bz - az) / len,
          px = ax + (bx - ax) * f,
          pz = az + (bz - az) * f,
          plain = plainAt(bank, at);
        for (let column = 0; column < acrossCount; column++, vertex++) {
          const aside = across[column],
            x = px + dz * aside * side,
            z = pz - dx * aside * side;
          cellOf(x, z);
          const { i: ci, j: cj, w } = cell,
            k = cj * stride + ci,
            t = (cj - table.j0) * table.ni + (ci - table.i0),
            mesh = w[0] * heights[k] + w[1] * heights[k + 1] + w[2] * heights[k + stride] + w[3] * heights[k + stride + 1],
            drawn =
              mesh -
              SINK *
                (w[0] * table.sunk[t] + w[1] * table.sunk[t + 1] + w[2] * table.sunk[t + table.ni] + w[3] * table.sunk[t + table.ni + 1]),
            own = mesh + bankHeight(bank, at, aside, plain) - laidByMesh(table),
            under = column === acrossCount - 1 || ring === 0 || ring === rows - 1 || (aside <= bank.top && own < drawn + LIFT);
          position[vertex * 3] = x;
          position[vertex * 3 + 1] = under ? drawn - TUCK : Math.max(own, drawn + LIFT);
          position[vertex * 3 + 2] = z;
          uv[vertex * 2] = x / GRAIN;
          uv[vertex * 2 + 1] = z / GRAIN;
        }
      }
    // normals from the neighbouring points along and across; two triangles to a cell, wound to face up on either side
    const at = (side, r, c) => (side * n + clamp(r, 0, n - 1)) * acrossCount + clamp(c, 0, acrossCount - 1);
    let corner = 0;
    for (let side = 0; side < 2; side++)
      for (let row = 0; row < n; row++)
        for (let column = 0; column < acrossCount; column++) {
          const v = at(side, row, column),
            f = at(side, row + 1, column) * 3,
            g = at(side, row - 1, column) * 3,
            h = at(side, row, column + 1) * 3,
            e = at(side, row, column - 1) * 3,
            lx = position[f] - position[g],
            ly = position[f + 1] - position[g + 1],
            lz = position[f + 2] - position[g + 2],
            cx = position[h] - position[e],
            cy = position[h + 1] - position[e + 1],
            cz = position[h + 2] - position[e + 2];
          const nx = ly * cz - lz * cy,
            ny = lz * cx - lx * cz,
            nz = lx * cy - ly * cx,
            k = (ny < 0 ? -1 : 1) / Math.hypot(nx, ny, nz);
          normal[v * 3] = nx * k;
          normal[v * 3 + 1] = ny * k;
          normal[v * 3 + 2] = nz * k;
          if (row === n - 1 || column === acrossCount - 1) continue;
          const v10 = at(side, row + 1, column),
            v01 = at(side, row, column + 1),
            v11 = at(side, row + 1, column + 1);
          // along the road and out to its right faces up; on its left side, whose columns run the other way, the turn is reversed
          index[corner++] = v;
          index[corner++] = side === 1 ? v10 : v01;
          index[corner++] = side === 1 ? v01 : v10;
          index[corner++] = v10;
          index[corner++] = side === 1 ? v11 : v01;
          index[corner++] = side === 1 ? v01 : v11;
        }
    return { position, normal, uv, index };
  }

  return { layOver, forget, sunkAt, relief, strips };
}
