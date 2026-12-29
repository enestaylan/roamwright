/**
 * The height of a land that people have worked: the bare land, and over it level places and graded paths, each running out into the land
 * beside it. Worker-safe.
 *
 * ```js
 * const heightAt = workedHeights({
 *   heightAt: (x, z) => x * 0.04,
 *   grades: [
 *     { points: [[-20, -10], [20, -10], [20, 10], [-20, 10]], y: 0, blend: 8 }, // a square, level
 *     { line: [[20, 0, 0], [60, 2, 5]], width: 4, blend: 5 }, // a path that climbs from it
 *   ],
 * });
 * ```
 *
 * @level matter
 * @need ground made level under a square and graded under paths, running out into the land
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const CELL = 12, // metres, of the squares what is near is filed in
  FIRM = 0.004, // square metres: how much more what is trodden counts than what is a step beside it
  BLEND = 5;

const easeIn = share => share * share * (3 - 2 * share);

// How far a point lies from a graded shape, and its height there, into `out`.
function reachOf(grade, x, z, out) {
  const { points, line, y } = grade;
  if (points) {
    out.y = typeof y === 'function' ? y(x, z) : y;
    if (insidePolygon(points, x, z)) return (out.away = 0);
    let near = Infinity;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) near = Math.min(near, toStretch(points[j], points[i], x, z, 0, 1));
    return (out.away = near);
  }
  let near = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      d = toStretch(a, b, x, z, 0, 2);
    if (d >= near) continue;
    near = d;
    out.y = a[1] + (b[1] - a[1]) * share;
  }
  return (out.away = Math.max(0, near - grade.width / 2));
}

let share = 0; // along the stretch last asked of
function toStretch(a, b, x, z, ix, iz) {
  const dx = b[ix] - a[ix],
    dz = b[iz] - a[iz];
  share = Math.max(0, Math.min(1, ((x - a[ix]) * dx + (z - a[iz]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[ix] - dx * share, z - a[iz] - dz * share);
}

/**
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The bare land, metres.
 * @param {({ points: number[][], y: number | Function, blend?: number, firm?: boolean } | { line: number[][], width: number, blend?: number })[]} options.grades
 *   Places at a height `y` (a number, or a function of x and z) within an outline, and ways along `[x, y, z]` points, so wide. `blend` is how many metres
 *   beside it the land takes to come back, 5 unless given. A `firm` place is that height to its very edge, whatever runs into it.
 * @returns {(x: number, z: number) => number}
 */
export function workedHeights({ heightAt, grades }) {
  const cells = new Map();
  for (const grade of grades) {
    const { points, line, width = 0, blend = BLEND } = grade,
      far = blend + width / 2,
      add = (x0, z0, x1, z1) => {
        for (let i = Math.floor((x0 - far) / CELL); i <= Math.floor((x1 + far) / CELL); i++)
          for (let j = Math.floor((z0 - far) / CELL); j <= Math.floor((z1 + far) / CELL); j++) {
            const key = i * 8192 + j,
              list = cells.get(key);
            if (!list) cells.set(key, [grade]);
            else if (list.at(-1) !== grade) list.push(grade);
          }
      };
    if (points) {
      const xs = points.map(p => p[0]),
        zs = points.map(p => p[1]);
      add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    } else
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]];
        add(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2]));
      }
  }
  const out = { away: 0, y: 0 };
  return (x, z) => {
    const list = cells.get(Math.floor(x / CELL) * 8192 + Math.floor(z / CELL));
    if (!list) return heightAt(x, z);
    let sum = 0,
      weight = 0,
      covered = 0;
    for (let i = 0; i < list.length; i++) {
      const grade = list[i],
        blend = grade.blend ?? BLEND,
        away = reachOf(grade, x, z, out);
      if (away >= blend) continue;
      if (grade.firm && away === 0) return out.y;
      const held = easeIn(1 - away / blend),
        w = held / (away * away + FIRM);
      sum += w * out.y;
      weight += w;
      if (held > covered) covered = held;
    }
    if (!weight) return heightAt(x, z);
    const worked = sum / weight;
    return covered >= 1 ? worked : worked * covered + heightAt(x, z) * (1 - covered);
  };
}

/**
 * The same heights as a laid ground draws them: held at points `cell` metres apart, even between them. What must fit the ground that is seen asks this.
 *
 * @param {(x: number, z: number) => number} heightAt Metres, as `workedHeights` gives it. @param {number} [cell=2] As `layGround` is told.
 * @param {number[]} [first=[0, 0]] Any corner of its squares, `[x, z]`.
 * @returns {(x: number, z: number) => number}
 */
export function heldHeights(heightAt, cell = 2, [x0, z0] = [0, 0]) {
  const held = new Map(),
    node = (i, j) => {
      const key = i * 65536 + j;
      let y = held.get(key);
      if (y === undefined) held.set(key, (y = heightAt(x0 + i * cell, z0 + j * cell)));
      return y;
    };
  return (x, z) => {
    const [u, v] = [(x - x0) / cell, (z - z0) / cell],
      [i, j] = [Math.floor(u), Math.floor(v)],
      [a, b] = [u - i, v - j];
    return (node(i, j) * (1 - a) + node(i + 1, j) * a) * (1 - b) + (node(i, j + 1) * (1 - a) + node(i + 1, j + 1) * a) * b;
  };
}
