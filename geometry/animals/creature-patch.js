/**
 * Small sheets of a creature's body too fine for its skin's own net, a nostril, the seam of the lips, an ear: rows of corners, each corner
 * [place, normal, colour, tag], given their normals from one another and joined into triangles.
 *
 * @level part
 * @module
 */

import { cross, unit } from '../../math/numbers/vectors.js';
import { reachSkin } from './creature-drape.js';
import { wayOut } from './creature-hair.js';

const NEAR_ENOUGH = 0.00006, // of the skin, in withers heights
  STILL = 0.0004;

/**
 * Gives each corner of a grid its normal, square to the way from row to row and that along its row.
 * @param {Array<Array<[number[], number[], number[], number]>>} grid Changed in place.
 * @param {boolean} ring Each row's last corner runs on to its first.
 * @param {number} way 1 or -1: which side of the sheet is out.
 */
function shadeRows(grid, ring, way) {
  const n = grid[0].length,
    at = (i, j) => grid[Math.max(0, Math.min(grid.length - 1, i))][ring ? (j + n) % n : Math.max(0, Math.min(n - 1, j))][0];
  grid.forEach((row, i) =>
    row.forEach((corner, j) => {
      const a = at(i - 1, j),
        b = at(i + 1, j),
        c = at(i, j - 1),
        d = at(i, j + 1);
      const out = cross(
        b.map((v, k) => v - a[k]),
        d.map((v, k) => (v - c[k]) * way),
      );
      // a row drawn together into one point has no way along it, and keeps the normal it was given: with none it shone white
      if (Math.hypot(...out) > 0) corner[1] = unit(out);
    }),
  );
}

/**
 * `reachSkin` for points that lie side by side on a smooth skin: each is sought from how far out the one before it was, in a few steps where a
 * search from the inside takes twenty.
 * @param {object} field
 * @returns {(from: number[], way: number[], most?: number) => number} How far along the ray the skin is.
 */
function skinSeeker(field) {
  let last = null;
  return (from, way, most = 0.6) => {
    const at = t => field.at(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t);
    if (last !== null) {
      let t = last;
      for (let i = 0; i < 5; i++) {
        const d = at(t);
        if (Math.abs(d) < NEAR_ENOUGH) return (last = t);
        const slope = (at(t + STILL) - d) / STILL;
        if (slope < 0.3) break; // the ray runs along the skin here, or comes into a hollow: it has to be sought from within
        t -= d / slope;
      }
    }
    return (last = reachSkin(field, from, way, most));
  };
}

/**
 * Gives some of a grid's corners the way out of the body itself, so that the light runs on from the sheet into the skin with no seam.
 *
 * @param {{ at: Function }} field The creature's shape.
 */
function seatCorners(corners, field) {
  for (const corner of corners) {
    corner[1] = [0, 0, 0];
    wayOut(field, ...corner[0], corner[1]);
  }
}

/**
 * Joins a grid's rows into triangles that face the way `shadeRows` turned them.
 * @param {import('../builder/builder.js').GB} builder The builder, which keeps tags.
 * @param {Array<Array<[number[], number[], number[], number]>>} grid
 * @param {boolean} ring
 * @param {number} way
 * @param {number[]} bones [bone, bone, share of the first], for all of it.
 */
function joinRows(builder, grid, ring, way, bones) {
  const n = grid[0].length,
    order = way > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4];
  for (let i = 1; i < grid.length; i++)
    for (let j = 0; j < (ring ? n : n - 1); j++) {
      const k = (j + 1) % n,
        corners = [grid[i - 1][j], grid[i][j], grid[i][k], grid[i - 1][j], grid[i][k], grid[i - 1][k]];
      for (const c of order) {
        const [place, normal, colour, tag] = corners[c];
        builder.tv = tag;
        builder.raw(...place, ...normal, ...colour, ...bones);
      }
    }
}

export { joinRows, seatCorners, shadeRows, skinSeeker };
