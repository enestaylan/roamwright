/**
 * Rock, snow and cloth as one sheet with sharp edges where it folds and smooth light where it does not.
 *
 * ```js
 * const face = (u, v) => [u * 12, v * 7, Math.abs(Math.sin(u * 9)) * 1.4],
 *   tone = (u, v) => [0.36 + 0.1 * v, 0.34 + 0.1 * v, 0.3 + 0.1 * v];
 * sampleRockSheet(into, 24, 14, face, tone, { crease: 0.8 });
 * ```
 *
 * @level matter
 * @need a face of rock, ice or stiff cloth, sharp where it folds and smooth between
 * @module
 */

import { atOnce } from '../../runtime/frames/in-steps.js';
import { createHash } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';

let fallbackHash = null;
/** Lazily created default 2D coordinate hash for rock/cliff sheet builders. */
export const defaultRockHash = () => (fallbackHash ??= createHash());

/**
 * `creasedSheet(builder, rows, colors, options)` triangulates a rectangular grid of XYZ points with matching linear
 * RGB triples. Corner normals are area weighted over adjoining faces whose cosine is at least `crease` (default −1).
 * Pass `wrap` for a closed column seam, `inside` to reverse winding, and `tint, slopeFrom, slopeTo` for optional
 * upward-facing color. Degenerate triangles emit no vertices.
 *
 * `columns: [from, to]` shapes only the cells of those columns (counted along each row from 0, `to` exclusive), so a
 * sheet too large for one frame is shaped a band at a time with a yield between bands. Every corner's normal is still
 * summed over the faces of the whole grid, exactly as when the sheet is shaped whole, so no seam shows where bands meet.
 *
 * @param {number[][]} tones Linear colours, one to each point.
 */
export const creasedSheet = (builder, rows, tones, options) => atOnce(creasedSheetWork(builder, rows, tones, options));

const CELLS_A_STEP = 1500; // about two milliseconds' work

/**
 * {@link creasedSheet} in steps (runtime/frames/in-steps.js), for a page that must not be held while a large sheet is shaped.
 * @param {object} builder - As creasedSheet's.
 * @param {number[][][]} rows - As creasedSheet's.
 * @param {number[][][]} tones - As creasedSheet's.
 * @param {object} [options={}] - As creasedSheet's.
 * @returns {Generator<void, void>}
 */
function* creasedSheetWork(builder, rows, tones, options = {}) {
  const { wrap = false, inside = false, crease = -1, tint = null, slopeFrom = 0, slopeTo = 1, columns = null } = options;
  if (rows.length < 2 || rows[0].length < 2) return;
  const rowSegments = rows.length - 1,
    cols = rows[0].length,
    columnSegments = wrap ? cols : cols - 1,
    faces = new Float64Array(rowSegments * columnSegments * 6), // each cell's two triangles' normals, as long as twice their areas
    side = inside ? -1 : 1,
    next = i => (wrap && i === cols - 1 ? 0 : i + 1);
  const cross = (output, pointA, pointB, pointC, at) => {
    const ux = pointB[0] - pointA[0],
      uy = pointB[1] - pointA[1],
      uz = pointB[2] - pointA[2],
      vx = pointC[0] - pointA[0],
      vy = pointC[1] - pointA[1],
      vz = pointC[2] - pointA[2];
    output[at] = (uy * vz - uz * vy) * side;
    output[at + 1] = (uz * vx - ux * vz) * side;
    output[at + 2] = (ux * vy - uy * vx) * side;
  };
  for (let j = 0; j < rowSegments; j++)
    for (let i = 0; i < columnSegments; i++) {
      const topLeft = rows[j][i],
        topRight = rows[j][next(i)],
        bottomRight = rows[j + 1][next(i)],
        bottomLeft = rows[j + 1][i],
        at = (j * columnSegments + i) * 6;
      cross(faces, topLeft, topRight, bottomRight, at);
      cross(faces, topLeft, bottomRight, bottomLeft, at + 3);
    }
  yield;
  const length = at => Math.hypot(faces[at], faces[at + 1], faces[at + 2]);
  // The normal at point (j, i) for the triangle whose normal starts at `own` in faces: the triangles round the point that lie
  // within the crease of it, summed by their areas.
  const normal = [0, 0, 0],
    pointNormal = (j, i, own) => {
      const ownLength = length(own) || 1;
      normal[0] = normal[1] = normal[2] = 0;
      for (let row = j - 1; row <= j; row++) {
        if (row < 0 || row >= rowSegments) continue;
        for (let s = -1; s <= 0; s++) {
          let column = i + s;
          if (column < 0) {
            if (!wrap) continue;
            column += cols;
          }
          if (column >= columnSegments) continue;
          // The top-right corner belongs only to the first triangle, the bottom-left only to the second.
          const lower = row === j,
            left = column === i,
            isB = lower && !left,
            isD = !lower && left;
          for (let t = 0; t < 2; t++) {
            if ((t === 0 && isD) || (t === 1 && isB)) continue;
            const at = (row * columnSegments + column) * 6 + t * 3,
              l = length(at);
            if (l < 1e-12) continue;
            if ((faces[at] * faces[own] + faces[at + 1] * faces[own + 1] + faces[at + 2] * faces[own + 2]) / (l * ownLength) < crease)
              continue;
            normal[0] += faces[at];
            normal[1] += faces[at + 1];
            normal[2] += faces[at + 2];
          }
        }
      }
      const l = Math.hypot(normal[0], normal[1], normal[2]);
      if (l < 1e-12) {
        normal[0] = faces[own] / ownLength;
        normal[1] = faces[own + 1] / ownLength;
        normal[2] = faces[own + 2] / ownLength;
      } else for (let k = 0; k < 3; k++) normal[k] /= l;
      return normal;
    };
  const corner = (j, i, own) => {
    const point = rows[j][i],
      n = pointNormal(j, i, own),
      tone = tones[j][i],
      lay = tint ? sstep(slopeFrom, slopeTo, n[1]) : 0;
    builder.raw(
      point[0],
      point[1],
      point[2],
      n[0],
      n[1],
      n[2],
      tone[0] + (tint ? (tint[0] - tone[0]) * lay : 0),
      tone[1] + (tint ? (tint[1] - tone[1]) * lay : 0),
      tone[2] + (tint ? (tint[2] - tone[2]) * lay : 0),
    );
  };
  const [firstColumn, pastColumn] = columns ?? [0, columnSegments];
  let shaped = 0;
  for (let j = 0; j < rowSegments; j++) {
    if ((shaped += pastColumn - firstColumn) > CELLS_A_STEP) {
      yield;
      shaped = 0;
    }
    for (let i = firstColumn; i < pastColumn; i++) {
      const at = (j * columnSegments + i) * 6,
        nextColumn = next(i);
      // Both triangles share the top-left to bottom-right diagonal. Reverse their winding for an inside surface.
      if (length(at) > 1e-12) {
        corner(j, i, at);
        if (inside) {
          corner(j + 1, nextColumn, at);
          corner(j, nextColumn, at);
        } else {
          corner(j, nextColumn, at);
          corner(j + 1, nextColumn, at);
        }
      }
      if (length(at + 3) > 1e-12) {
        corner(j, i, at + 3);
        if (inside) {
          corner(j + 1, i, at + 3);
          corner(j + 1, nextColumn, at + 3);
        } else {
          corner(j + 1, nextColumn, at + 3);
          corner(j + 1, i, at + 3);
        }
      }
    }
  }
}

/**
 * A sheet of rock: `creasedSheet` with the edge rock keeps (a crease of 0.55, so a face turns sharply where it steepens past
 * about 57 degrees) and the dust that settles on its upward-facing ledges, given as `dust` (the creased sheet's tint, from a
 * slope of 0.6 up to 0.86). `columns` shapes only the cells from `from` to `to` of each row, so a sheet too large for one frame
 * is shaped a band at a time; every corner is still shaded from the whole sheet.
 *
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {number[][][]} rows - The grid's points, each `[x, y, z]` in metres.
 * @param {number[][][]} tones - The grid's colours, each `[r, g, b]` in linear light.
 * @param {object} [options]
 * @param {boolean} [options.wrap] - The last column joins the first (a closed column).
 * @param {boolean} [options.inside] - The sheet is seen from within.
 * @param {number} [options.crease=0.55] - The least cosine of two faces that share a soft edge.
 * @param {number[] | null} [options.dust] - The dust's linear colour, or none.
 * @param {[number, number] | null} [options.columns] - The cells to shape, `[from, to)`.
 */
export const rockSheet = (builder, rows, tones, options) => atOnce(rockSheetWork(builder, rows, tones, options));

/**
 * {@link rockSheet} in steps (runtime/frames/in-steps.js).
 * @param {object} builder - As rockSheet's.
 * @param {number[][][]} rows - As rockSheet's.
 * @param {number[][][]} tones - As rockSheet's.
 * @param {object} [options={}] - As rockSheet's.
 * @returns {Generator<void, void>}
 */
export const rockSheetWork = (builder, rows, tones, options = {}) => {
  const { wrap, inside, crease = 0.55, dust, columns } = options;
  return creasedSheetWork(builder, rows, tones, { wrap, inside, crease, tint: dust, slopeFrom: 0.6, slopeTo: 0.86, columns });
};

/**
 * Sample a parametric rock surface `at(u, v) -> [x, y, z]` and `tone(u, v) -> [r, g, b]` across an
 * `nu` by `nv` cell grid (`u` and `v` in `[0, 1]`) and emit it through {@link rockSheet}.
 * The outward face has `u` to the right and `v` upward; pass `{ inside: true }`
 * to flip winding for cave walls or ceilings.
 *
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {number} nu - Horizontal cell divisions along `u`.
 * @param {number} nv - Vertical cell divisions along `v`.
 * @param {(u: number, v: number) => [number, number, number]} at - Surface position sampler in metres.
 * @param {(u: number, v: number) => [number, number, number]} tone - Linear RGB colour sampler.
 * @param {{ wrap?: boolean, inside?: boolean, crease?: number, dust?: number[] | null, columns?: [number, number] | null }} [options]
 */
export function sampleRockSheet(builder, nu, nv, at, tone, options) {
  const rows = [];
  const tones = [];
  for (let j = 0; j <= nv; j++) {
    const row = [];
    const shades = [];
    for (let i = 0; i <= nu; i++) {
      row.push(at(i / nu, j / nv));
      shades.push(tone(i / nu, j / nv));
    }
    rows.push(row);
    tones.push(shades);
  }
  rockSheet(builder, rows, tones, options);
}
