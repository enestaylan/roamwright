/**
 * What is laid on a garment once that is made, a collar or a hood, holds off whatever is worn over it: a strap runs over it and not through.
 *
 * @level part
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { cross, dot, minus, unit } from '../../math/numbers/vectors.js';
import { armShare } from './body-build.js';

const CLEAR = 0.006, // metres that what is worn next stays off it
  BESIDE = 0.016, // metres to the side of a point of what lies there within which the body is under it
  LAID = { clear: 0.0035, about: 0.009, till: 0.012, most: 0.02, evened: 3 }; // how far off a collar the next one stays, how far round a place its points say how it lies,
//   how far past its edge that still holds, the furthest a point is moved, and how many times the moves are evened

/**
 * Has what is worn from now on lie over some points.
 *
 * @param {object} wearer garment-sew.js's: how far off its skin the next garment goes (`body.off`) is raised.
 * @param {Float64Array} wearer.at Its points, three numbers each, metres.
 * @param {Float64Array} wearer.normal Which way each faces.
 * @param {{ at: Float64Array }} wearer.net The sculpted body it was made from.
 * @param {number[][]} points Where the thing lies.
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 */
export function liesOver({ at, normal, body: { off }, net }, points, fem) {
  const [low, high] = [Math.min, Math.max].map(most => most(...points.map(p => p[1])));
  for (let i = 0; i < off.length; i++) {
    const q = i * 3;
    if (at[q + 1] < low - 0.05 || at[q + 1] > high + 0.05 || armShare(net.at[q], net.at[q + 1], fem) > 0.6) continue;
    for (const p of points) {
      const [x, y, z] = [p[0] - at[q], p[1] - at[q + 1], p[2] - at[q + 2]],
        out = x * normal[q] + y * normal[q + 1] + z * normal[q + 2];
      if (out + CLEAR > off[i] && out < 0.08 && x * x + y * y + z * z - out * out < BESIDE ** 2) off[i] = out + CLEAR;
    }
  }
}

/**
 * Keeps how a collar lies, for the next to go round it (`roundLaid`).
 *
 * @param {{ laid?: { at: number[], faces: number[] }[] }} wearer Who wears it.
 * @param {number[][][]} rows The points of its outer side, line by line round the neck, each from the fold down.
 */
export function layDown(wearer, rows) {
  const laid = rows.flatMap((row, i) =>
    row.map((at, j) => {
      const [before, after] = [rows[Math.max(0, i - 1)][j], rows[Math.min(rows.length - 1, i + 1)][j]],
        faces = unit(cross(minus(after, before), minus(row[Math.min(row.length - 1, j + 1)], row[Math.max(0, j - 1)])));
      // (outward: away from the neck and up)
      return { at, faces: faces[0] * at[0] + faces[2] * at[2] + faces[1] * 0.1 < 0 ? faces.map(v => -v) : faces };
    }),
  );
  wearer.laid = [...(wearer.laid ?? []), ...laid];
}

/**
 * Moves the rows of a collar outward until it goes round those that were laid before it, evenly, so that no edge of theirs comes through.
 *
 * @param {{ laid?: { at: number[], faces: number[] }[] }} wearer Who wears it (`layDown`).
 * @param {number[][][]} rows Its points, line by line round the neck.
 * @returns {number[][][]} The rows as they lie then.
 */
export function roundLaid({ laid }, rows) {
  if (!laid?.length) return rows;
  const { clear, about, till, most, evened } = LAID;
  let moves = rows.map(row =>
    row.map(p => {
      let [all, off, least] = [1e-12, 0, Infinity];
      const faces = [0, 0, 0];
      for (const one of laid) {
        const away = minus(p, one.at),
          far = dot(away, away);
        if (far > 9 * about * about + most * most) continue;
        const height = dot(away, one.faces),
          aside = Math.max(0, far - height * height),
          w = Math.exp(-aside / (about * about));
        least = Math.min(least, Math.sqrt(aside));
        all += w;
        off += height * w;
        for (let k = 0; k < 3; k++) faces[k] += one.faces[k] * w;
      }
      const by = clamp(clear - off / all, 0, most) * sstep(till, till / 2, least);
      return by ? unit(faces).map(v => v * by) : [0, 0, 0];
    }),
  );
  for (let time = 0; time < evened; time++)
    moves = moves.map((row, i) =>
      row.map((v, j) => {
        const beside = [moves[i - 1]?.[j], moves[i + 1]?.[j], row[j - 1], row[j + 1]].map(by => by ?? v),
          mean = v.map((x, k) => x / 2 + beside.reduce((sum, by) => sum + by[k], 0) / 8);
        return dot(mean, mean) > dot(v, v) ? mean : v;
      }),
    );
  return rows.map((row, i) => row.map((p, j) => p.map((v, k) => v + moves[i][j][k])));
}
