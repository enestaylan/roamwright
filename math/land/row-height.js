/**
 * The height of a surface laid in rows of points, as a mesh is made of them, and of a deck: what a body on heaped earth, a ramp, a bank or a
 * bridge stands on.
 *
 * ```js
 * const deck = { x: 0, z: 0, hx: 2, hz: 8, y: 3, c: 1, s: 0 };
 * const height = deckHeight(deck, 1, 4);
 * const bank = rowsTop([[[0, 2, 0], [4, 2, 0]], [[0, 0, 6], [4, 0, 6]]], 1, 3);
 * ```
 *
 * @level matter
 * @need how high somebody stands on a bridge, a ramp or a heaped bank
 * @module
 */

// The height at (x, z) on the triangle of three points, or -Infinity off it.
function onTriangle(first, second, third, x, z) {
  const ux = second[0] - first[0],
    uz = second[2] - first[2],
    vx = third[0] - first[0],
    vz = third[2] - first[2],
    px = x - first[0],
    pz = z - first[2],
    area = ux * vz - uz * vx;
  if (area === 0) return -Infinity;
  const u = (px * vz - pz * vx) / area,
    v = (ux * pz - uz * px) / area;
  return u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 ? -Infinity : first[1] + u * (second[1] - first[1]) + v * (third[1] - first[1]);
}

/**
 * The highest a surface laid in rows of points stands at (x, z), or -Infinity where it does not reach: each quad between two rows as the two
 * triangles from its first corner across, which is how such rows are drawn (geometry/land/earth-forms.js). The points are read as they are now.
 * @param {number[][][]} rows - Rows of as many points each, `[x, y, z]`.
 * @param {number} x Metres.
 * @param {number} z
 * @returns {number} Metres.
 */
export function rowsTop(rows, x, z) {
  let best = -Infinity;
  for (let i = 0; i + 1 < rows.length; i++) {
    const near = rows[i],
      far = rows[i + 1];
    for (let j = 0; j + 1 < near.length; j++) {
      const a = near[j],
        b = near[j + 1],
        c = far[j + 1],
        d = far[j];
      if (Math.min(a[0], b[0], c[0], d[0]) > x || Math.max(a[0], b[0], c[0], d[0]) < x) continue;
      if (Math.min(a[2], b[2], c[2], d[2]) > z || Math.max(a[2], b[2], c[2], d[2]) < z) continue;
      best = Math.max(best, onTriangle(a, b, c, x, z), onTriangle(a, c, d, x, z));
    }
  }
  return best;
}

/**
 * The height of one rotated rectangular deck at (x, z), or -Infinity beside it.
 * @param {{ x: number, z: number, hx: number, hz: number, y: number, k?: number, c: number, s: number, rows?: number[][][] }} deck Its middle, half its
 *   sides, its height there, its rise `k` to a metre of its own z, and the cosine and sine of its turn; with `rows`, the surface those are drawn as, `y` over it.
 * @param {number} x Metres.
 * @param {number} z
 * @returns {number} Metres.
 */
export function deckHeight(deck, x, z) {
  const dx = x - deck.x,
    dz = z - deck.z,
    along = dx * deck.s + dz * deck.c;
  if (!(Math.abs(dx * deck.c - dz * deck.s) <= deck.hx && Math.abs(along) <= deck.hz)) return -Infinity; // nor on what is no place
  if (deck.rows) return deck.y + rowsTop(deck.rows, x, z);
  return deck.k ? deck.y + along * deck.k : deck.y;
}
