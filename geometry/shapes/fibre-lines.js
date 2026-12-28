/**
 * How fibres lie over a surface: two numbers for every point of a mesh, how far across the fibres it lies and how far along them, by a way they are combed at
 * each place. Along a fibre the first hardly changes, so whatever is drawn by it (grooves, a grain, single hairs) runs as the fibres do round every bend
 * and never crosses itself; no picture has to be laid out for it. For hair, fur, wood, brushed metal, a furrowed field.
 *
 * ```js
 * const { across, along } = fibreLines(at, index, ([x, y, z], out) => { out[0] = 0; out[1] = -1; out[2] = 0; });
 * ```
 *
 * @level part
 * @need lines, grooves or a grain that follow the form of a surface
 * @module
 */
import { cross, unitInPlace } from '../../math/numbers/vectors.js';

const LOOSE = 0.3, // how much less an even distance between fibres is minded than that they run as they are combed
  STEPS = 260, // of the reckoning at most,
  NEAR = 1e-3; //   and what share of the first error it may stop at

// A first guess: from face to neighbouring face each point takes its value by the slope there. It is near everywhere, but torn where the ways round do not agree.
function guess(count, faces, slopes, at) {
  const value = new Float64Array(count).fill(NaN),
    about = Array.from({ length: count }, () => []);
  for (let t = 0; t < faces.length; t += 3) for (let k = 0; k < 3; k++) about[faces[t + k]].push(t);
  for (let first = 0; first < count; first++) {
    if (!Number.isNaN(value[first])) continue;
    value[first] = 0;
    const line = [first];
    for (let i = 0; i < line.length; i++)
      for (const t of about[line[i]])
        for (let k = 0; k < 3; k++) {
          const [a, b] = [line[i], faces[t + k]];
          if (!Number.isNaN(value[b])) continue;
          value[b] = value[a];
          for (let q = 0; q < 3; q++) value[b] += slopes[t + q] * (at[b * 3 + q] - at[a * 3 + q]);
          line.push(b);
        }
  }
  return value;
}

// Solves for the values whose slope on every face comes nearest to what its row wants, by conjugate gradients from a first guess.
function solve(count, faces, rows, value) {
  const left = new Float64Array(count),
    step = new Float64Array(count),
    made = new Float64Array(count),
    weight = new Float64Array(count),
    eased = new Float64Array(count);
  for (let t = 0; t < faces.length; t += 3)
    for (let a = 0; a < 3; a++) {
      left[faces[t + a]] += rows.want[t + a];
      weight[faces[t + a]] += rows.own[t * 3 + a * 4];
    }
  for (let t = 0; t < faces.length; t += 3)
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) left[faces[t + a]] -= rows.own[t * 3 + a * 3 + b] * value[faces[t + b]];
  let error = 0;
  for (let i = 0; i < count; i++) {
    weight[i] = weight[i] > 1e-9 ? 1 / weight[i] : 0;
    eased[i] = left[i] * weight[i];
    step[i] = eased[i];
    error += left[i] * eased[i];
  }
  const enough = error * NEAR * NEAR;
  for (let round = 0; round < STEPS && error > enough; round++) {
    made.fill(0);
    for (let t = 0; t < faces.length; t += 3)
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) made[faces[t + a]] += rows.own[t * 3 + a * 3 + b] * step[faces[t + b]];
    let along = 0;
    for (let i = 0; i < count; i++) along += step[i] * made[i];
    if (!(along > 0)) break;
    const far = error / along;
    let next = 0;
    for (let i = 0; i < count; i++) {
      value[i] += far * step[i];
      left[i] -= far * made[i];
      eased[i] = left[i] * weight[i];
      next += left[i] * eased[i];
    }
    for (let i = 0; i < count; i++) step[i] = eased[i] + (next / error) * step[i];
    error = next;
  }
  return value;
}

/**
 * Lays fibres over a mesh.
 *
 * @param {ArrayLike<number>} at Three numbers to a point.
 * @param {ArrayLike<number>} index Three corners to a face, counter-clockwise from outside.
 * @param {(place: number[], out: number[]) => void} combed Writes into `out` which way the fibres run at a place, of any length; what of it points off the
 *   surface is left out.
 * @param {(outward: number[]) => boolean} [turned] Says, by the way out of a face, where fibres are counted across the other way about. Those that run down a
 *   body all round it cannot be counted without an end: turned on the side nobody sees, the count goes back there as it came.
 * @returns {{ across: Float64Array, along: Float64Array }} For each point, in the mesh's own measure and about 0 in the middle, how far it lies across the fibres and how far along them.
 */
function fibreLines(at, index, combed, turned = () => false) {
  const count = at.length / 3,
    rows = [0, 1].map(() => ({
      own: new Float64Array(index.length * 3),
      want: new Float64Array(index.length),
      slope: new Float64Array(index.length),
    })),
    way = [0, 0, 0];
  for (let t = 0; t < index.length; t += 3) {
    const face = [0, 1, 2].map(k => [0, 1, 2].map(q => at[index[t + k] * 3 + q])),
      n = cross(
        face[1].map((v, q) => v - face[0][q]),
        face[2].map((v, q) => v - face[0][q]),
      ),
      twice = Math.hypot(...n);
    if (twice < 1e-9) continue;
    unitInPlace(n);
    combed(
      [0, 1, 2].map(q => (face[0][q] + face[1][q] + face[2][q]) / 3),
      way,
      n,
    );
    const off = way[0] * n[0] + way[1] * n[1] + way[2] * n[2],
      run = way.map((v, q) => v - n[q] * off);
    if (Math.hypot(...run) < 1e-6) continue;
    unitInPlace(run);
    const over = turned(n) ? cross(run, n) : cross(n, run),
      // how the value of each corner tilts the face, along the fibres and over them
      tilt = [0, 1, 2].map(k => {
        const slope = cross(
          n,
          face[(k + 2) % 3].map((v, q) => v - face[(k + 1) % 3][q]),
        );
        return [run, over].map(w => (slope[0] * w[0] + slope[1] * w[1] + slope[2] * w[2]) / twice);
      }),
      area = twice / 2;
    // across: level along the fibres above all, and as even over them as that allows; along: the other way about
    rows.forEach(({ own, want, slope }, which) => {
      for (let q = 0; q < 3; q++) slope[t + q] = (which ? run : over)[q];
      const [level, even] = [which, 1 - which];
      for (let a = 0; a < 3; a++) {
        want[t + a] = area * LOOSE * tilt[a][even];
        for (let b = 0; b < 3; b++)
          own[t * 3 + a * 3 + b] = area * (tilt[a][level] * tilt[b][level] + LOOSE * tilt[a][even] * tilt[b][even]);
      }
    });
  }
  const [across, along] = rows.map(row => solve(count, index, row, guess(count, index, row.slope, at)));
  for (const list of [across, along]) {
    let sum = 0;
    for (const v of list) sum += v;
    for (let i = 0; i < count; i++) list[i] -= sum / count;
  }
  return { across, along };
}

export { fibreLines };
