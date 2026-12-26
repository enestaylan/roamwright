/**
 * Read a regular grid of values between its points: on the two triangles a mesh draws of each cell, so that what stands on
 * a heightfield stands on what is drawn, or blended from a cell's four corners. Plain arithmetic on arrays, safe in a
 * worker; nothing here allocates.
 *
 * A grid's frame is `{ x0, z0, spacing, stride, rows }`: the world coordinates of its first point, the metres between
 * points, the points to a row (along X) and the number of rows (along Z). Point (i, j) is at index `j * stride + i`.
 * A cell is split along the diagonal from its corner along X to its corner along Z, as `terrainChunks` draws it.
 *
 * ```js
 * const grid = { x0: 0, z0: 0, spacing: 10, stride: 3, rows: 3 },
 *   heights = new Float32Array([0, 0, 0, 0, 5, 0, 0, 0, 0]);
 * gridTriangleHeight(grid, heights, 12, 12); // as the mesh is drawn there
 * ```
 *
 * @level matter
 * @need how high the ground stands between the points it was baked at
 * @module
 */

/**
 * @typedef {object} GridFrame
 * @property {number} x0 - World X of the grid's first point.
 * @property {number} z0 - World Z of the grid's first point.
 * @property {number} spacing - Metres from one point to the next, along either axis.
 * @property {number} stride - Points to a row.
 * @property {number} [rows] - Rows of points; `stride` when omitted (a square grid).
 */

/**
 * Blend a cell's four corner values at a place inside it.
 * @param {number} here - Value at the cell's first corner.
 * @param {number} alongX - Value at the corner one point along X.
 * @param {number} alongZ - Value at the corner one point along Z.
 * @param {number} across - Value at the opposite corner.
 * @param {number} tx - Share of the way along X, 0 to 1.
 * @param {number} tz - Share of the way along Z, 0 to 1.
 * @returns {number} The bilinear blend.
 */
export const bilinearBlend = (here, alongX, alongZ, across, tx, tz) =>
  here + (alongX - here) * tx + (alongZ - here) * tz + (here - alongX - alongZ + across) * tx * tz;

/**
 * Read an array between the four points of the cell whose first corner has index `k`.
 * @param {ArrayLike<number>} values - One value to a grid point.
 * @param {number} stride - Points to a row.
 * @param {number} k - Index of the cell's first corner.
 * @param {number} tx - Share of the way along X, 0 to 1.
 * @param {number} tz - Share of the way along Z, 0 to 1.
 * @returns {number} The bilinear blend of the four corners.
 */
export const bilinear = (values, stride, k, tx, tz) =>
  bilinearBlend(values[k], values[k + 1], values[k + stride], values[k + stride + 1], tx, tz);

/**
 * Height on the triangle of a cell that a place falls in.
 * @param {ArrayLike<number>} values - One height to a grid point.
 * @param {number} stride - Points to a row.
 * @param {number} k - Index of the cell's first corner.
 * @param {number} a - Share of the way along X, 0 to 1.
 * @param {number} b - Share of the way along Z, 0 to 1.
 * @returns {number} The height the mesh's triangle has there.
 */
export function triangleHeight(values, stride, k, a, b) {
  const alongX = values[k + 1],
    alongZ = values[k + stride];
  if (a + b <= 1) {
    const here = values[k];
    return here + a * (alongX - here) + b * (alongZ - here);
  }
  const across = values[k + stride + 1];
  return across + (1 - a) * (alongZ - across) + (1 - b) * (alongX - across);
}

/**
 * The same triangle read for heights that are worked out on demand. Only the three corners of the triangle are asked for.
 * @param {(di: number, dj: number) => number} corner - Height of the cell's corner `di` points along X and `dj` along Z (each 0 or 1).
 * @param {number} a - Share of the way along X, 0 to 1.
 * @param {number} b - Share of the way along Z, 0 to 1.
 * @returns {number} The height the mesh's triangle has there.
 */
export function triangleHeightOf(corner, a, b) {
  if (a + b <= 1) {
    const here = corner(0, 0);
    return here + a * (corner(1, 0) - here) + b * (corner(0, 1) - here);
  }
  const across = corner(1, 1);
  return across + (1 - a) * (corner(0, 1) - across) + (1 - b) * (corner(1, 0) - across);
}

/**
 * The weights of a cell's four corners in the triangle a place falls in, for reading several arrays at one place.
 * @param {number} across - Share of the way along X, 0 to 1.
 * @param {number} up - Share of the way along Z, 0 to 1.
 * @param {number[]} out - Receives the weights of the first corner, the one along X, the one along Z and the opposite one.
 * @returns {number[]} `out`; the weight of the corner outside the triangle is 0.
 */
export function triangleWeights(across, up, out) {
  if (across + up <= 1) {
    out[0] = 1 - across - up;
    out[1] = across;
    out[2] = up;
    out[3] = 0;
  } else {
    out[0] = 0;
    out[1] = 1 - up;
    out[2] = 1 - across;
    out[3] = across + up - 1;
  }
  return out;
}

/**
 * Find the cell of a grid that a place lies in, clamped to the grid.
 * @param {GridFrame} grid - The grid's frame.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {number} slack - How far short of the last point a place past the far edges is held, in cells (it then reads the last cell).
 * @param {{ i: number, j: number, a: number, b: number, k: number }} out - Receives the cell's column and row, the shares of the way across it, and the index of its first corner.
 * @returns {{ i: number, j: number, a: number, b: number, k: number }} `out`.
 */
export function gridCell(grid, x, z, slack, out) {
  const u = (x - grid.x0) / grid.spacing,
    v = (z - grid.z0) / grid.spacing,
    lastX = grid.stride - 1 - slack,
    lastZ = (grid.rows ?? grid.stride) - 1 - slack,
    cu = u < 0 ? 0 : u > lastX ? lastX : u,
    cv = v < 0 ? 0 : v > lastZ ? lastZ : v,
    i = Math.floor(cu),
    j = Math.floor(cv);
  out.i = i;
  out.j = j;
  out.a = cu - i;
  out.b = cv - j;
  out.k = j * grid.stride + i;
  return out;
}

/**
 * Height of a grid at a place, on the triangles its mesh draws.
 * @param {GridFrame} grid - The grid's frame.
 * @param {ArrayLike<number>} values - One height to a grid point.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {number} [slack=1e-4] - See {@link gridCell}.
 * @returns {number} The drawn height; past the grid's edge, the edge's.
 */
export function gridTriangleHeight(grid, values, x, z, slack = 1e-4) {
  const u = (x - grid.x0) / grid.spacing,
    v = (z - grid.z0) / grid.spacing,
    lastX = grid.stride - 1 - slack,
    lastZ = (grid.rows ?? grid.stride) - 1 - slack,
    cu = u < 0 ? 0 : u > lastX ? lastX : u,
    cv = v < 0 ? 0 : v > lastZ ? lastZ : v,
    i = Math.floor(cu),
    j = Math.floor(cv);
  return triangleHeight(values, grid.stride, j * grid.stride + i, cu - i, cv - j);
}

/**
 * A grid's value at a place, blended from the four points round it.
 * @param {GridFrame} grid - The grid's frame.
 * @param {ArrayLike<number>} values - One value to a grid point.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {number} [slack=1e-4] - See {@link gridCell}.
 * @returns {number} The bilinear blend; past the grid's edge, the edge's.
 */
export function gridBilinear(grid, values, x, z, slack = 1e-4) {
  const u = (x - grid.x0) / grid.spacing,
    v = (z - grid.z0) / grid.spacing,
    lastX = grid.stride - 1 - slack,
    lastZ = (grid.rows ?? grid.stride) - 1 - slack,
    cu = u < 0 ? 0 : u > lastX ? lastX : u,
    cv = v < 0 ? 0 : v > lastZ ? lastZ : v,
    i = Math.floor(cu),
    j = Math.floor(cv);
  return bilinear(values, grid.stride, j * grid.stride + i, cu - i, cv - j);
}

/**
 * The index of the grid point nearest a place, clamped to the grid.
 * @param {GridFrame} grid - The grid's frame.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @returns {number} `j * stride + i` of the nearest point.
 */
export function nearestGridIndex(grid, x, z) {
  const i = Math.round((x - grid.x0) / grid.spacing),
    j = Math.round((z - grid.z0) / grid.spacing),
    lastX = grid.stride - 1,
    lastZ = (grid.rows ?? grid.stride) - 1;
  return (j < 0 ? 0 : j > lastZ ? lastZ : j) * grid.stride + (i < 0 ? 0 : i > lastX ? lastX : i);
}
