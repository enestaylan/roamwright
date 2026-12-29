/**
 * How high the country past a land's edge lies as it is drawn: in which triangle of its grid (`landEdgeGrid`) a place falls, and the height
 * there. What walks, stands or looks out there asks this, and not the land's own hills. Worker-safe.
 *
 * ```js
 * const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 };
 * const grid = landEdgeGrid({ sheet, groundAt: x => (x < 100 ? 10 : -6), sea: 0 }); // the country round the land
 * const height = landEdgeHeightAt(grid, -1500, 300);
 * ```
 *
 * @level part
 * @need how high the country beyond my map lies, to stand a far tree or a tower there
 * @module
 */

/**
 * The square of a grid a place lies in.
 * @param {import('./land-edge.js').LandEdgeGrid} grid - {@link geometry/land/land-edge!landEdgeGrid landEdgeGrid}'s. Of it are read where its
 *   sheet begins (`x0`, `z0`), how far it goes on past that (`reach`), its finest squares' size in metres (`fine`), how many of those a coarse square
 *   holds along a side (`unit`), how many coarse squares it has along one (`side`), and which a square is cut into or stands for (`quarters`, `cell`).
 * @param {number} x
 * @param {number} z
 * @returns {number} Its number in `within` and `begins`; -1 off the grid.
 */
export function landEdgeCellAt(grid, x, z) {
  const { x0, z0, reach, fine, unit, side, quarters, cell } = grid,
    most = side * unit,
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

/**
 * The triangles of one square of a grid, facing up: two where only its corners stand round it, else a fan from the point its ring begins
 * with, which then stands between two corners.
 *
 * @param {import('./land-edge.js').LandEdgeGrid} grid The grid.
 * @param {Uint32Array | number[]} grid.rings The points round each square, one square after another.
 * @param {Uint32Array | number[]} grid.begins Where each square's ring begins in `rings`.
 * @param {number} k The square.
 * @param {(a: number, b: number, c: number) => void} put Given each triangle, as the indices of its points.
 */
export function squareTriangles({ rings, begins }, k, put) {
  const from = begins[k],
    end = begins[k + 1];
  if (end - from === 4) {
    put(rings[from], rings[from + 1], rings[from + 3]);
    put(rings[from + 3], rings[from + 1], rings[from + 2]);
  } else for (let i = from + 1; i + 1 < end; i++) put(rings[from], rings[i], rings[i + 1]);
}

/**
 * The grid's height at a place, on the triangles {@link geometry/land/land-edge!landEdgeArrays landEdgeArrays} draws, so a test of the outer land (is this sea, how
 * high does a camera stand) agrees with what is seen there.
 * @param {import('./land-edge.js').LandEdgeGrid} grid - {@link geometry/land/land-edge!landEdgeGrid landEdgeGrid}'s.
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
