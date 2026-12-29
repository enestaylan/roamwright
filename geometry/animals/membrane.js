/**
 * Thin sheets with two faces: a sail, a wing, a tent's cloth.
 *
 * ```js
 * const blocks = new GB();
 * membrane(blocks, [[[0, 0, 0], [1, 0.1, 0]], [[0, 0, 1], [1, 0, 1]]], [0.4, 0.2, 0.15], [0.3, 0.15, 0.12]);
 * ```
 *
 * @level matter
 * @need a thin sheet with two faces: a bat's wing, a fin, a sail
 * @module
 */
import { crossInto, unitInPlace } from '../../math/numbers/vectors.js';

// A thin skinned sheet through a rectangular grid of points: wing leather, a fin, or the edge of a plate. The arithmetic and
// vertex order stay independent of Three.js so a worker can fill a geometry builder with it.
const _bones = [0, 0, 1];

/**
 * Append a thin sheet through a rectangular grid of `[x, y, z]` points to a GeometryBuilder.
 * Each grid cell emits two unindexed triangles. With an underside color, it emits a second,
 * reversed face; otherwise the material decides whether the single face is visible from behind.
 * Normals come from neighbouring grid points. A degenerate neighbourhood keeps a zero normal.
 * The builder applies its own transform and receives the vertices' bone weights, so the sheet
 * can be built on a worker and placed or skinned with the rest of its figure.
 * @param {import('../builder/builder.js').GB} builder Builder receiving the vertices through `raw`.
 * @param {number[][][]} rows Points as `rows[row][column] = [x, y, z]`, in local metres.
 * @param {number[3]} color Front-face linear RGB.
 * @param {number[3] | null} undersideColor Back-face linear RGB, or null for one face only.
 * @param {object} [options]
 * @param {(row: number, column: number) => number} [options.tint] Brightness multiplier at a grid point.
 * @param {number[3]} [options.color2] Second linear RGB color mixed into both faces.
 * @param {(row: number, column: number) => number} [options.mix] Amount of `color2` at a grid point, from 0 to 1.
 * @param {(row: number, column: number, out: number[]) => void} [options.bones] Fill `out` with two bone indices and the first
 *   bone's weight as `[first, second, share]`.
 * @param {number} [options.bone] One bone for the whole sheet; defaults to the builder's current bone, then zero.
 */
export function membrane(builder, rows, color, undersideColor, options = {}) {
  const rowCount = rows.length,
    columnCount = rows[0].length,
    normals = rows.map((row, i) =>
      row.map((point, j) => {
        const after = rows[Math.min(rowCount - 1, i + 1)][j],
          before = rows[Math.max(0, i - 1)][j],
          right = row[Math.min(columnCount - 1, j + 1)],
          left = row[Math.max(0, j - 1)];
        return unitInPlace(
          crossInto(
            [after[0] - before[0], after[1] - before[1], after[2] - before[2]],
            [right[0] - left[0], right[1] - left[1], right[2] - left[2]],
            [0, 0, 0],
          ),
        );
      }),
    ),
    put = (i, j, face) => {
      const point = rows[i][j],
        normal = normals[i][j],
        colorOfFace = face > 0 ? color : undersideColor,
        tint = options.tint ? options.tint(i, j) : 1,
        mix = options.color2 ? options.mix(i, j) : 0;
      if (options.bones) options.bones(i, j, _bones);
      else _bones[0] = _bones[1] = options.bone ?? builder.bone ?? 0;
      builder.raw(
        point[0],
        point[1],
        point[2],
        normal[0] * face,
        normal[1] * face,
        normal[2] * face,
        (colorOfFace[0] + (mix ? (options.color2[0] - colorOfFace[0]) * mix : 0)) * tint,
        (colorOfFace[1] + (mix ? (options.color2[1] - colorOfFace[1]) * mix : 0)) * tint,
        (colorOfFace[2] + (mix ? (options.color2[2] - colorOfFace[2]) * mix : 0)) * tint,
        _bones[0],
        _bones[1],
        options.bones ? _bones[2] : 1,
      );
    };
  for (let i = 0; i < rowCount - 1; i++)
    for (let j = 0; j < columnCount - 1; j++) {
      for (const [row, column] of [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j],
        [i + 1, j + 1],
        [i, j + 1],
      ])
        put(row, column, 1);
      if (!undersideColor) continue;
      for (const [row, column] of [
        [i, j],
        [i + 1, j + 1],
        [i + 1, j],
        [i, j],
        [i, j + 1],
        [i + 1, j + 1],
      ])
        put(row, column, -1);
    }
}
