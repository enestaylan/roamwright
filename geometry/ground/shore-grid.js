/**
 * Measure signed distance to a land outline directly or bake distances for repeated shoreline queries.
 *
 * @level matter
 * @need how far any point lies from the shore
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';

/**
 * Prepare edges once for repeated {@link outlineDistance} queries. The last point connects to the first.
 *
 * @param {[number, number][]} outline - Ordered [x, z] vertices of a closed polygon in metres.
 * @returns {object[]} The edges.
 */
export const outlineEdges = outline => {
  const edges = outline.map(([x, z], i) => {
    const [endX, endZ] = outline[(i + 1) % outline.length],
      dx = endX - x,
      dz = endZ - z;
    return { x, z, dx, dz, ez: endZ, inv: 1 / (dx * dx + dz * dz || 1) };
  });
  // the box about each run of so many edges, so that a place far from a run asks none of them
  for (let from = 0; from < edges.length; from += RUN) {
    const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (let i = from; i <= Math.min(from + RUN, edges.length); i++) {
      const [x, z] = outline[i % outline.length];
      box.minX = Math.min(box.minX, x);
      box.maxX = Math.max(box.maxX, x);
      box.minZ = Math.min(box.minZ, z);
      box.maxZ = Math.max(box.maxZ, z);
    }
    edges[from].box = box;
  }
  return edges;
};
const RUN = 12;
/**
 * Measure distance to the closest point on a polygon edge. The sign is positive
 * inland, zero on the boundary and negative outside, for either winding order.
 *
 * @param {ReturnType<typeof outlineEdges>} edges - Precomputed edges of one land outline.
 * @param {number} x - World X in metres.
 * @param {number} z - World Z in metres.
 * @param {number} [within] - Metres within which the edge is known to lie, if that is known: the search is then shorter.
 * @returns {number} Metres.
 */
export function outlineDistance(edges, x, z, within = Infinity) {
  let inside = false,
    best = (within + 0.01) ** 2; // a little over, so that the edge itself is found
  for (let from = 0; from < edges.length; from += RUN) {
    const { minX, maxX, minZ, maxZ } = edges[from].box,
      outX = Math.max(minX - x, x - maxX, 0),
      outZ = Math.max(minZ - z, z - maxZ, 0),
      near = outX * outX + outZ * outZ < best,
      end = Math.min(from + RUN, edges.length);
    if (!near && (outZ > 0 || x > maxX)) continue; // no nearer, and no edge of it crosses the line east of the place
    for (let i = from; i < end; i++) {
      const edge = edges[i],
        px = x - edge.x,
        pz = z - edge.z;
      if (edge.z > z !== edge.ez > z && px < (pz * edge.dx) / edge.dz) inside = !inside;
      if (!near) continue;
      const along = (px * edge.dx + pz * edge.dz) * edge.inv,
        edgeFraction = along < 0 ? 0 : along > 1 ? 1 : along,
        offX = px - edge.dx * edgeFraction,
        offZ = pz - edge.dz * edgeFraction,
        d2 = offX * offX + offZ * offZ;
      if (d2 < best) best = d2;
    }
  }
  return Math.sqrt(best) * (inside ? 1 : -1);
}

/**
 * Cache shoreline distances for frequent terrain or material queries. Allocate a
 * square grid, bake one or more land outlines, then sample it by world position.
 * Baking keeps the largest signed distance across all outlines at each grid point.
 * Queries interpolate four neighbouring samples and clamp to the grid near its edge.
 * @example
 * ```js
 * import { createShoreGrid } from 'roamwright/geometry/ground/shore-grid.js';
 *
 * const shore = createShoreGrid();
 * shore.layOutShore(-8, -8, 1, 17);
 * shore.bakeShore([[[-4, -4], [4, -4], [4, 4], [-4, 4]]]);
 * const inland = shore.shoreDistance(0, 0); // 4 metres
 * const offshore = shore.shoreDistance(6, 0); // -2 metres
 * ```
 */
export function createShoreGrid() {
  let grid = null, // the distance samples, with pointsPerSide along each edge
    pointsPerSide = 0,
    x0 = 0,
    z0 = 0,
    step = 0; // metres from one point of the grid to the next

  /**
   * Replace any existing grid with zeroed storage.
   * @param {number} cornerX - Smallest sample X in metres.
   * @param {number} cornerZ - Smallest sample Z in metres.
   * @param {number} spacing - Positive distance between samples in metres.
   * @param {number} points - Samples along each side, at least two.
   */
  function layOutShore(cornerX, cornerZ, spacing, points) {
    x0 = cornerX;
    z0 = cornerZ;
    step = spacing;
    pointsPerSide = points;
    grid = new Float32Array(pointsPerSide * pointsPerSide);
  }
  /**
   * Restore a matching cached grid by writing into this buffer after layout.
   * @returns {Float32Array | null} The live row-major distances, or null before layout.
   */
  const shoreGrid = () => grid;
  /**
   * @param {[number, number][][] | ((x: number, z: number) => number)} shore - Land polygons to rasterize into the allocated grid, or
   * a coast's own distance (such as {@link geometry/land/coastline!createCoast | createCoast}'s `distanceAt`).
   */
  function bakeShore(shore) {
    if (typeof shore === 'function') {
      for (let row = 0, k = 0; row < pointsPerSide; row++)
        for (let i = 0; i < pointsPerSide; i++, k++) grid[k] = shore(x0 + i * step, z0 + row * step);
      return;
    }
    const edges = shore.map(outlineEdges);
    for (let row = 0; row < pointsPerSide; row++)
      for (let i = 0; i < pointsPerSide; i++) {
        const x = x0 + i * step,
          z = z0 + row * step;
        let landDistance = -Infinity;
        for (const outline of edges) landDistance = Math.max(landDistance, outlineDistance(outline, x, z));
        grid[row * pointsPerSide + i] = landDistance;
      }
  }
  /**
   * @param {number} x - World X in metres.
   * @param {number} z - World Z in metres.
   * @returns {number} Interpolated signed distance in metres, positive inland.
   */
  function shoreDistance(x, z) {
    const u = clamp((x - x0) / step, 0, pointsPerSide - 1.001),
      v = clamp((z - z0) / step, 0, pointsPerSide - 1.001),
      column = Math.floor(u),
      row = Math.floor(v),
      columnFraction = u - column,
      rowFraction = v - row,
      gridIndex = row * pointsPerSide + column;
    return lerp(
      lerp(grid[gridIndex], grid[gridIndex + 1], columnFraction),
      lerp(grid[gridIndex + pointsPerSide], grid[gridIndex + pointsPerSide + 1], columnFraction),
      rowFraction,
    );
  }

  return { bakeShore, layOutShore, shoreDistance, shoreGrid };
}
