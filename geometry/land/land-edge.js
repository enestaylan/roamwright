/**
 * Land past a land's edge, so that no horizon is empty. Two things, each plain arrays that the caller makes meshes of:
 *
 * - {@link landEdgeGrid}: the country round a square sheet, on squares that are fine along the sheet and wherever a shore or
 *   steep ground runs, and coarse far out. Its ground is the land's own, asked past the sheet as it is asked on it, so a coast
 *   runs on as a coast and a range as a range, with nothing cut or drawn straight at the border. It is plain data, for a worker
 *   to lay out; {@link landEdgeSeam} then joins it to the sheet as that was finished. The same grid carries the sea's sheet
 *   ({@link landEdgeArrays}).
 * - {@link landEdgeRings}: rings of square outline round a land whose border is level all round, each point taking the
 *   border's colour and going over to the land's mean colour further out.
 *
 * `terrain-extension.js` is a third layout: rings that grow by a factor, joined to a mesh's own border vertices.
 *
 * ```js
 * const sheet = { x0: -1000, z0: -1000, size: 2000 },
 *   grid = landEdgeGrid({ sheet, groundAt: (x, z) => 12 + 0.002 * x, sea: 0 });
 * landEdgeHeightAt(grid, 1600, 0); // the height of what is seen out there
 * ```
 *
 * @level part
 * @need country past a land's own sheet, so that no horizon is empty
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The shape of the country past a land's edge, in metres unless said. Its lists give a size of square up to so many metres past the land. */
export const LAND_EDGE_SHAPE = {
  /** The squares far out: this many to the land's side. */
  far: 12,
  /** How many times a far square may be halved. */
  halvings: 6,
  /** The largest squares laid. */
  open: [
    [700, 64],
    [1800, 128],
    [4500, 256],
  ],
  /** The largest a shore is followed with; steep ground is followed with none smaller. */
  shore: [
    [700, 16],
    [2600, 32],
    [6000, 64],
    [11000, 128],
  ],
  /**
   * The largest a river's bed is followed with, never more: in wider ones a bed is lost, and its water with it. Beside the land they
   * are near its own cells, or the river's shore springs aside where it leaves the land.
   */
  river: [
    [450, 6],
    [9000, 16],
    [11000, 32],
  ],
  /** How much deeper a river's bed is laid than it is: a narrow one has few points in it, and its banks reach in between them. */
  bed: 1.5,
  /** Over how many metres past the border it comes to that depth, for a deeper bed draws the water's edge out over its bank. */
  deepens: 450,
  /** A square is halved where its ground misses its corners' by more than this, and by this many metres more a kilometre out. */
  relief: [2, 8],
  /** Ground this far under the sea is not seen, so its shape is not followed. */
  sunk: 7,
  /** Over how many metres past the border what the sheet's ground has and the land's own past it has not is let go. */
  seam: 420,
};

/**
 * @typedef {object} LandEdgeGrid
 * @property {number} x0 - The sheet's first edge along X.
 * @property {number} z0 - The sheet's first edge along Z.
 * @property {number} size - The sheet's side.
 * @property {number} reach - Metres the grid runs out past the sheet each way.
 * @property {number} fine - The side of the finest squares.
 * @property {number} unit - How many of them to the side of a square far out,
 * @property {number} side - and how many of those to the side of the grid.
 * @property {Float64Array} points - Each point's X and Z.
 * @property {Float32Array} height - Each point's height; NaN within the sheet, where the land's own mesh lies.
 * @property {Uint8Array} within - Of each square, whether it lies within the sheet.
 * @property {Uint32Array} rings - The points round each square, one square after another: north-west, south-west, south-east and
 * north-east, with those of finer neighbours between them, one of which then comes first. A square along the sheet's edge that
 * takes the sheet's own points there has its middle first, then the points round it, the first of them again at last.
 * @property {Uint32Array} border - The points along the sheet's edges, two and two: a pair for each edge of a triangle past the sheet
 * that lies on them, in the way its triangle goes round; empty where the sheet's own points were not asked for.
 * @property {Uint32Array} begins - Where in `rings` each square's points begin, and at last where they end.
 * @property {Int32Array} quarters - The tree of the squares: of each, the first of its four quarters, 0 for a whole one,
 * @property {Int32Array} cell - and which square of `within` and `begins` a whole one is.
 */

// A square's side is the land's own halved, so it seldom is the metres a list asks for: up to this many times them it will do,
// which is the nearest of the sides there are.
const NEAR_ENOUGH = Math.SQRT2;

// The entry of a list of [until, value] that holds `past` metres out; Infinity past the last.
function atReach(list, past) {
  for (const [until, value] of list) if (past < until) return value;
  return Infinity;
}

// The points along a sheet's four edges: the grid's own that lie on them, and the sheet's, which are added to `points` and
// `height`. `between(a, b)` are those between two of the grid's points on one edge, from the one to the other; null where the two
// do not share an edge.
function sheetEdges({ x0, z0, size, spacing, points, height, heightAt }) {
  const count = height.length,
    edges = [0, 1].flatMap(axis => [[x0, z0][axis], [x0, z0][axis] + size].map(at => ({ axis, at, from: [z0, x0][axis], along: [] })));
  for (const { axis, at, from, along } of edges) {
    for (let k = 0; k < count; k++) {
      const place = points[2 * k + 1 - axis] - from;
      if (points[2 * k + axis] === at && place >= 0 && place <= size) along.push({ place, id: k });
    }
    const taken = along.map(({ place }) => place).sort((a, b) => a - b);
    let next = 0;
    for (let cell = 1; cell < Math.round(size / spacing); cell++) {
      const place = cell * spacing;
      while (taken[next] < place - spacing * 1e-3) next++;
      if (Math.abs(taken[next] - place) <= spacing * 1e-3) continue; // the grid's own point stands there
      const x = axis === 0 ? at : from + place,
        z = axis === 0 ? from + place : at;
      along.push({ place, id: height.length });
      points.push(x, z);
      height.push(heightAt(x, z));
    }
    along.sort((a, b) => a.place - b.place);
  }
  const whereOn = edges.map(({ along }) => new Map(along.map(({ id }, k) => [id, k])));
  return {
    between(a, b) {
      const on = whereOn.findIndex(where => where.has(a) && where.has(b));
      if (on < 0) return null;
      const from = whereOn[on].get(a),
        to = whereOn[on].get(b),
        ids = edges[on].along.slice(Math.min(from, to) + 1, Math.max(from, to)).map(({ id }) => id);
      return from < to ? ids : ids.reverse();
    },
  };
}

/**
 * The outer land's grid of a square sheet.
 * @param {object} options
 * @param {{ x0: number, z0: number, size: number, spacing?: number }} options.sheet - The land's sheet: with `spacing`, the metres between its own points,
 * the grid has those along its edges too, so that once joined ({@link landEdgeSeam}) it meets the sheet point to point, with no step and no gap.
 * @param {(x: number, z: number) => number} options.groundAt - The land's own ground, asked past its edges and along them.
 * @param {number} options.sea - The sea's level.
 * @param {(x: number, z: number) => number} [options.shoreAt] - Metres from the shore, inland or out to sea: the waterline is followed
 * with fine squares wherever this says it may run. Without it, wherever the ground crosses the sea's level.
 * @param {(x: number, z: number, reach: number) => number} [options.riverAt] - Metres from the nearest river's bank, less than none in its
 * bed; anything greater where none lies within `reach`.
 * @param {(x: number, z: number) => (number | null)} [options.covered] - The height to lay the grid at where another sheet is drawn over it, else null.
 * @param {number} [options.reach=3] - How many times the land's size the grid runs out each way.
 * @param {Partial<typeof LAND_EDGE_SHAPE>} [options.shape] - Changes to {@link LAND_EDGE_SHAPE}.
 * @returns {LandEdgeGrid}
 */
export function landEdgeGrid({ sheet, groundAt, sea, shoreAt = null, riverAt = null, covered = () => null, reach = 3, shape = {} }) {
  const settings = { ...LAND_EDGE_SHAPE, ...shape },
    { x0, z0, size } = sheet,
    unit = 2 ** settings.halvings, // the finest squares to a far one: places are counted in them, from the grid's first corner
    fine = size / settings.far / unit,
    first = reach * settings.far * unit,
    last = first + settings.far * unit,
    side = (2 * reach + 1) * settings.far, // far squares to the grid's side
    lines = side * unit + 1,
    lineAt = (from, i) => (i === last ? from + size : from + (i - first) * fine);
  const known = new Map(); // the height at each point asked so far
  function heightOf(i, j) {
    const key = j * lines + i;
    let h = known.get(key);
    if (h === undefined) known.set(key, (h = groundOut(lineAt(x0, i), lineAt(z0, j))));
    return h;
  }
  // How far a place lies past the sheet, 0 on it.
  const pastOf = (x, z) => Math.max(x0 - x, x - x0 - size, z0 - z, z - z0 - size, 0);
  function groundOut(x, z) {
    const bed = riverAt && riverAt(x, z, 4 * fine) < 0 ? settings.bed * sstep(0, settings.deepens, pastOf(x, z)) : 0;
    return covered(x, z) ?? groundAt(x, z) - bed;
  }
  // Whether the square of `n` finest squares at (i, j) has to be halved to show what lies on it.
  function coarse({ i, j, n }) {
    const width = n * fine,
      half = n / 2,
      x = lineAt(x0, i) + width / 2,
      z = lineAt(z0, j) + width / 2,
      past = Math.max(0, pastOf(x, z) - width / 2);
    if (i >= first && i < last && j >= first && j < last) return false; // under the land the sea's sheet is flat
    if (width > atReach(settings.open, past) * NEAR_ENOUGH) return true;
    if (riverAt && width > atReach(settings.river, past) && riverAt(x, z, width) < width * 0.75) return true;
    if (width <= atReach(settings.shore, past) * NEAR_ENOUGH) return false; // narrow enough for a shore, and for any ground
    if (shoreAt && Math.abs(shoreAt(x, z)) < width) return true;
    const middle = heightOf(i + half, j + half),
      heightA = heightOf(i, j),
      heightB = heightOf(i + n, j),
      heightC = heightOf(i, j + n),
      heightD = heightOf(i + n, j + n),
      top = Math.max(heightA, heightB, heightC, heightD, middle);
    if (!shoreAt && top > sea && Math.min(heightA, heightB, heightC, heightD, middle) < sea) return true;
    if (top < sea - settings.sunk) return false;
    const slack = settings.relief[0] + (settings.relief[1] * past) / 1000;
    return (
      Math.abs(middle - (heightA + heightB + heightC + heightD) / 4) > slack ||
      Math.abs(heightOf(i + half, j) - (heightA + heightB) / 2) > slack ||
      Math.abs(heightOf(i, j + half) - (heightA + heightC) / 2) > slack ||
      Math.abs(heightOf(i + n, j + half) - (heightB + heightD) / 2) > slack ||
      Math.abs(heightOf(i + half, j + n) - (heightC + heightD) / 2) > slack
    );
  }

  // The squares as a tree: the far squares first, row by row, and the four quarters of a halved one after each other.
  const squares = [];
  const lay = (i, j, n) => squares.push({ i, j, n, quarters: 0, cell: -1 });
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) lay(i * unit, j * unit, unit);
  function halve(square) {
    const { i, j } = square,
      n = square.n / 2;
    square.quarters = squares.length;
    lay(i, j, n);
    lay(i + n, j, n);
    lay(i, j + n, n);
    lay(i + n, j + n, n);
  }
  // The whole square that holds the finest square (i, j); null off the grid.
  function squareAt(i, j) {
    if (!(i >= 0 && j >= 0 && i < lines - 1 && j < lines - 1)) return null;
    let square = squares[Math.floor(j / unit) * side + Math.floor(i / unit)];
    while (square.quarters) {
      const n = square.n / 2;
      square = squares[square.quarters + (i >= square.i + n ? 1 : 0) + (j >= square.j + n ? 2 : 0)];
    }
    return square;
  }
  for (const square of squares) if (square.n > 1 && coarse(square)) halve(square); // the list grows as it is gone through
  // no square lies beside one less than half as wide, so at most one point stands between two corners
  for (let before = 0; before < squares.length; ) {
    before = squares.length;
    for (const { i, j, n, quarters } of squares.slice()) {
      if (quarters) continue;
      for (const beside of [squareAt(i - 1, j), squareAt(i + n, j), squareAt(i, j - 1), squareAt(i, j + n)])
        if (beside && beside.n > 2 * n) halve(beside);
    }
  }

  // the points of the squares, each once
  const ids = new Map(),
    points = [],
    height = [],
    cells = [],
    idAt = (i, j) => ids.get(j * lines + i);
  for (const square of squares) {
    if (square.quarters) continue;
    const { i, j, n } = square;
    square.cell = cells.length;
    cells.push(square);
    for (const [column, row] of [
      [i, j],
      [i, j + n],
      [i + n, j + n],
      [i + n, j],
    ]) {
      const key = row * lines + column;
      if (ids.has(key)) continue;
      ids.set(key, height.length);
      points.push(lineAt(x0, column), lineAt(z0, row));
      height.push(column > first && column < last && row > first && row < last ? NaN : heightOf(column, row));
    }
  }
  const edges = sheet.spacing ? sheetEdges({ x0, z0, size, spacing: sheet.spacing, points, height, heightAt: groundOut }) : null,
    rings = [],
    border = [],
    begins = [0];
  for (const { i, j, n } of cells) {
    const inside = i >= first && i < last && j >= first && j < last,
      half = n / 2,
      between = n > 1 ? [idAt(i, j + half), idAt(i + half, j + n), idAt(i + n, j + half), idAt(i + half, j)] : [],
      corners = [idAt(i, j), idAt(i, j + n), idAt(i + n, j + n), idAt(i + n, j)],
      sides = edges && corners.map((corner, side) => edges.between(corner, corners[(side + 1) % 4]));
    if (sides?.some(side => side)) {
      // round its middle, so that no triangle lies along an edge with many points
      const middle = height.length;
      points.push(lineAt(x0, i) + half * fine, lineAt(z0, j) + half * fine);
      height.push(inside ? NaN : groundOut(points[2 * middle], points[2 * middle + 1]));
      rings.push(middle);
      corners.forEach((corner, side) => {
        const along = [corner, ...(sides[side] ?? [between[side]].filter(id => id !== undefined)), corners[(side + 1) % 4]];
        rings.push(...along.slice(0, -1));
        if (sides[side] && !inside) for (let k = 0; k + 1 < along.length; k++) border.push(along[k], along[k + 1]);
      });
      rings.push(corners[0]);
      begins.push(rings.length);
      continue;
    }
    const ring = corners.flatMap((corner, side) => [corner, between[side]]),
      begin = Math.max(
        0,
        ring.findIndex((id, k) => k % 2 && id !== undefined),
      );
    for (let k = 0; k < 8; k++) {
      const id = ring[(begin + k) % 8];
      if (id !== undefined) rings.push(id);
    }
    begins.push(rings.length);
  }
  return {
    x0,
    z0,
    size,
    reach: reach * size,
    fine,
    unit,
    side,
    points: Float64Array.from(points),
    height: Float32Array.from(height),
    within: Uint8Array.from(cells, ({ i, j }) => (i >= first && i < last && j >= first && j < last ? 1 : 0)),
    rings: Uint32Array.from(rings),
    border: Uint32Array.from(border),
    begins: Uint32Array.from(begins),
    quarters: Int32Array.from(squares, square => square.quarters),
    cell: Int32Array.from(squares, square => square.cell),
  };
}

/**
 * What a land's own ground looks like at a grid's points near a shore, the sea's or a river's, so that a strand or a bank runs on
 * over the sheet's edge in one tone instead of ending there in the open country's.
 * @param {LandEdgeGrid} grid - {@link landEdgeGrid}'s.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.shoreAt - Metres to the shore, of either sign.
 * @param {(here: { colors: number[], cover: number[] }, x: number, z: number) => void} options.toneAt - Writes the land's colour at a place, and its three covers, as bytes 0 to 255.
 * @param {(x: number, z: number) => boolean} [options.covered] - Whether another sheet is drawn over the grid at a place, which is then left at 0.
 * @param {number} [options.whole=130] - Metres from the shore within which the tone is the land's own.
 * @param {number} [options.gone=330] - Metres from the shore from where on it is the open country's.
 * @returns {{ tone: Uint8Array, cover: Uint8Array }} Four bytes to a point: `tone` how far the land's own tone holds (0 to 255) and its colour, `cover` its covers and 0.
 */
export function landEdgeTones({ points, height }, { shoreAt, toneAt, covered = () => false, whole = 130, gone = 330 }) {
  const tone = new Uint8Array(height.length * 4),
    cover = new Uint8Array(height.length * 4),
    here = { colors: [0, 0, 0], cover: [0, 0, 0] };
  for (let k = 0; k < height.length; k++) {
    const x = points[2 * k],
      z = points[2 * k + 1];
    if (Number.isNaN(height[k]) || covered(x, z)) continue;
    const near = sstep(gone, whole, Math.abs(shoreAt(x, z)));
    if (near === 0) continue;
    toneAt(here, x, z);
    tone.set([255 * near, ...here.colors], 4 * k);
    cover.set(here.cover, 4 * k);
  }
  return { tone, cover };
}

/**
 * Join a grid to the sheet it lies round, once that is finished: what the sheet's ground has along its edges and the land's own
 * ground has not (what rain wore, what was dug) goes on past them and is let go over a seam.
 * @param {LandEdgeGrid} grid - {@link landEdgeGrid}'s; its heights are changed in place.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt - The sheet's ground, asked along its edges.
 * @param {(x: number, z: number) => number} options.groundAt - The land's own ground there, as the grid was laid out by.
 * @param {(x: number, z: number) => boolean} [options.covered] - Whether another sheet is drawn over the grid at a place, which then stays as it is.
 * @param {number} [options.seam] - Metres past the edges over which it is let go: {@link LAND_EDGE_SHAPE}'s when omitted.
 * @returns {LandEdgeGrid} The grid.
 */
export function landEdgeSeam(grid, { heightAt, groundAt, covered = () => false, seam = LAND_EDGE_SHAPE.seam }) {
  const { x0, z0, size, points, height } = grid,
    along = new Map(); // what the sheet has more at a place of its edge
  for (let k = 0; k < height.length; k++) {
    const x = points[2 * k],
      z = points[2 * k + 1],
      cx = clamp(x, x0, x0 + size),
      cz = clamp(z, z0, z0 + size),
      past = Math.max(Math.abs(x - cx), Math.abs(z - cz));
    if (past >= seam || Number.isNaN(height[k]) || covered(x, z)) continue;
    const key = `${cx},${cz}`;
    let more = along.get(key);
    if (more === undefined) along.set(key, (more = heightAt(cx, cz) - groundAt(cx, cz)));
    height[k] += more * (1 - sstep(0, seam, past));
  }
  return grid;
}

/**
 * The square of a grid a place lies in.
 * @param {LandEdgeGrid} grid - {@link landEdgeGrid}'s.
 * @param {number} x
 * @param {number} z
 * @returns {number} Its number in `within` and `begins`; -1 off the grid.
 */
export function landEdgeCellAt({ x0, z0, reach, fine, unit, side, quarters, cell }, x, z) {
  const most = side * unit,
    i = (x - x0 + reach) / fine,
    j = (z - z0 + reach) / fine;
  if (!(i >= 0 && j >= 0 && i <= most && j <= most)) return -1;
  const column = Math.min(side - 1, Math.floor(i / unit)),
    row = Math.min(side - 1, Math.floor(j / unit));
  let square = row * side + column,
    u = i / unit - column, // where in the square the place lies, 0 to 1 each way
    v = j / unit - row;
  while (quarters[square]) {
    const east = u >= 0.5 ? 1 : 0,
      south = v >= 0.5 ? 1 : 0;
    square = quarters[square] + east + 2 * south;
    u = 2 * u - east;
    v = 2 * v - south;
  }
  return cell[square];
}

// The triangles of square `k`, facing up, given to `put` as the indices of their points: two where only its corners stand round it,
// else a fan from the point its ring begins with, which then stands between two corners.
function squareTriangles({ rings, begins }, k, put) {
  const from = begins[k],
    end = begins[k + 1];
  if (end - from === 4) {
    put(rings[from], rings[from + 1], rings[from + 3]);
    put(rings[from + 3], rings[from + 1], rings[from + 2]);
  } else for (let i = from + 1; i + 1 < end; i++) put(rings[from], rings[i], rings[i + 1]);
}

/**
 * The grid's height at a place, on the triangles {@link landEdgeArrays} draws, so a test of the outer land (is this sea, how
 * high does a camera stand) agrees with what is seen there.
 * @param {LandEdgeGrid} grid - {@link landEdgeGrid}'s.
 * @param {number} x
 * @param {number} z
 * @returns {number} NaN off the grid, and within the sheet where the grid has no height.
 */
export function landEdgeHeightAt(grid, x, z) {
  const { points, height } = grid,
    k = landEdgeCellAt(grid, x, z);
  if (k < 0) return NaN;
  let best = -Infinity, // how far inside the triangle nearest to holding the place it lies: rounding may leave it just outside all
    found = NaN;
  squareTriangles(grid, k, (cornerA, cornerB, cornerC) => {
    const ax = points[2 * cornerA],
      az = points[2 * cornerA + 1],
      ux = points[2 * cornerB] - ax,
      uz = points[2 * cornerB + 1] - az,
      vx = points[2 * cornerC] - ax,
      vz = points[2 * cornerC + 1] - az,
      area = ux * vz - uz * vx,
      s = ((x - ax) * vz - (z - az) * vx) / area,
      t = ((z - az) * ux - (x - ax) * uz) / area,
      inside = Math.min(s, t, 1 - s - t);
    if (inside <= best) return;
    best = inside;
    found = height[cornerA] + (height[cornerB] - height[cornerA]) * s + (height[cornerC] - height[cornerA]) * t;
  });
  return found;
}

/**
 * The arrays of a mesh over a grid's points, its squares triangles facing up.
 * @param {LandEdgeGrid} grid - {@link landEdgeGrid}'s.
 * @param {(k: number) => number} y - The height of point `k`.
 * @param {boolean} [whole=true] - Whether the squares within the sheet are drawn too, where the land's own mesh lies.
 * @returns {{ position: Float32Array, index: number[] }} World positions, and the triangles' indices.
 */
export function landEdgeArrays(grid, y, whole = true) {
  const { points, within } = grid,
    count = points.length / 2,
    position = new Float32Array(count * 3),
    index = [];
  for (let k = 0; k < count; k++) {
    position[k * 3] = points[2 * k];
    position[k * 3 + 1] = y(k);
    position[k * 3 + 2] = points[2 * k + 1];
  }
  for (let k = 0; k < within.length; k++) if (whole || !within[k]) squareTriangles(grid, k, (a, b, c) => index.push(a, b, c));
  return { position, index };
}

// The point at t (0 to 4, once round) on a square outline of half size h about the origin: a side for each whole of t.
function squareAt(t, h, out) {
  const side = Math.floor(t) % 4,
    f = (t - Math.floor(t)) * 2 - 1;
  out[0] = [f, 1, -f, -1][side] * h;
  out[1] = [-1, f, 1, -f][side] * h;
  return out;
}

/**
 * Rings of square outline round a square land whose border is level, from the border out to the far haze, as the arrays of
 * one mesh in two groups (near and far, for two materials). Each point takes the colour of the border where it leaves it,
 * going over to the border's mean colour further out, so that looking along the border, or out over it, it is the same
 * plain running on.
 * @param {object} options
 * @param {number} options.half - Half the size of the innermost ring, in metres (just inside the land's border).
 * @param {number[]} options.past - Metres past that ring of each ring, the first 0.
 * @param {number} options.along - Metres along the border between two points of the first ring.
 * @param {number} options.level - The ground's height at the border all round.
 * @param {(x: number, z: number, past: number) => number} [options.swell] - Metres the plain swells at a place `past` metres out.
 * @param {(x: number, z: number, out: number[]) => number[]} options.colourAt - The land's colour at the border point nearest a place, in linear light.
 * @param {[number, number]} options.meanFrom - Metres past the border where its own colour begins to give way to the mean, and has.
 * @param {number} options.nearRings - How many rings from the border are in the near group.
 * @param {number} [options.grain=9] - Metres of ground to one unit of the texture coordinates, as the land's own mesh has them.
 * @param {number} [options.x=0] - World X of the land's centre.
 * @param {number} [options.z=0] - World Z of the land's centre.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, uv: Float32Array, index: number[], nearCount: number }}
 * The mesh's arrays (its normals straight up: a caller that wants them smooth works them out from the triangles), and how
 * many of its indices belong to the near group.
 */
export function landEdgeRings({
  half,
  past: PAST,
  along,
  level,
  swell = () => 0,
  colourAt,
  meanFrom,
  nearRings,
  grain = 9,
  x: cx = 0,
  z: cz = 0,
}) {
  const inner = half,
    count = Math.round((8 * inner) / along),
    rings = PAST.length,
    position = new Float32Array(rings * count * 3),
    normal = new Float32Array(rings * count * 3),
    color = new Float32Array(rings * count * 3),
    uv = new Float32Array(rings * count * 2),
    xz = [0, 0],
    edge = [0, 0, 0],
    mean = [0, 0, 0],
    // a place on the ring `out` metres past the innermost, t of the way round (0 to 4)
    ringAt = (t, out) => {
      squareAt(t, inner + out, xz);
      if (cx) xz[0] += cx;
      if (cz) xz[1] += cz;
      return xz;
    };
  for (let i = 0; i < count; i++) {
    ringAt((i / count) * 4, 0);
    colourAt(xz[0], xz[1], edge);
    for (let c = 0; c < 3; c++) mean[c] += edge[c] / count;
  }
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < count; i++) {
      const vertex = r * count + i,
        past = PAST[r];
      ringAt((i / count) * 4, past);
      const [x, z] = xz;
      position[vertex * 3] = x;
      position[vertex * 3 + 1] = level + swell(x, z, past);
      position[vertex * 3 + 2] = z;
      normal[vertex * 3 + 1] = 1;
      const toMean = sstep(meanFrom[0], meanFrom[1], past);
      ringAt((i / count) * 4, 0);
      colourAt(xz[0], xz[1], edge);
      for (let c = 0; c < 3; c++) color[vertex * 3 + c] = edge[c] + (mean[c] - edge[c]) * toMean;
      uv[vertex * 2] = x / grain;
      uv[vertex * 2 + 1] = z / grain;
    }
  const index = [];
  let nearCount = 0;
  for (let r = 0; r < rings - 1; r++) {
    if (r === nearRings) nearCount = index.length;
    for (let i = 0; i < count; i++) {
      const a = r * count + i,
        b = r * count + ((i + 1) % count),
        c = a + count,
        d = b + count;
      index.push(a, b, c, b, d, c); // facing up
    }
  }
  return { position, normal, color, uv, index, nearCount };
}
