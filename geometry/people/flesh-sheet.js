/**
 * Sheets of a near head's flesh that are not part of its skin (flesh-mesh.js): the lids' edges, the shell of a nostril, the
 * insides of the mouth, each a net of points in rows.
 *
 * @level matter
 * @module
 */
import { outward } from './head-mesh-ease.js';

/**
 * A point of the head on the other side of it.
 *
 * @param {number[]} p The point on the person's left.
 * @param {1 | -1} side 1 leaves it, -1 mirrors it.
 * @returns {number[]} The point.
 */
const mirrored = (p, side) => (side > 0 ? p : [-p[0], p[1], p[2]]);

/**
 * A sheet of points in rows, joined, moved to the person and added, with its own way out at each point.
 * @param {import('./flesh-mesh.js').FleshMesh} flesh
 * @param {number[][][]} rows - Rows of points of the sculpted head, as many in each.
 * @param {function(number[], number[]): number[]} warp - Moves a point to the person's own head.
 * @param {function(Float64Array, Float64Array, number, number): void} paint - Adds a point (its place, its way out, its row and
 *   its place in the row).
 */
function addSheet(flesh, rows, warp, paint) {
  const columnCount = rows[0].length,
    at = new Float64Array(rows.length * columnCount * 3),
    index = [],
    first = flesh.count;
  rows.forEach((row, r) => row.forEach((p, c) => at.set(warp(p, [0, 0, 0]), (r * columnCount + c) * 3)));
  for (let r = 1; r < rows.length; r++)
    for (let c = 1; c < columnCount; c++) {
      const [a, b, d, e] = [(r - 1) * columnCount + c - 1, (r - 1) * columnCount + c, r * columnCount + c - 1, r * columnCount + c];
      index.push(a, d, e, a, e, b);
    }
  const n = outward(at, index);
  for (let i = 0; i < at.length / 3; i++)
    paint(at.subarray(i * 3, i * 3 + 3), n.subarray(i * 3, i * 3 + 3), (i / columnCount) | 0, i % columnCount);
  for (let i = 0; i < index.length; i += 3) flesh.triangle(first + index[i], first + index[i + 1], first + index[i + 2]);
}

export { addSheet, mirrored };
