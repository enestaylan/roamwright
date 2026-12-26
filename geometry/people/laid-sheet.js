/**
 * A sheet of cloth or hide laid on someone who is dressed (a collar, a lapel, the upper of a shoe): rows of points where it lies on
 * them standing at ease, joined into one surface, each point following the bones of what is under it.
 *
 * @level matter
 * @module
 */
import { meshNormals } from './cloth-cut.js';

/** The build of a sheet that is written where it lies, and not carried to the pose a skeleton binds. */
export const AS_LAID = Object.freeze({ hung: at => at });

const OUT = 0.01; // metres out of the sheet that is looked, to carry the way it faces to the pose the skeleton binds

/**
 * Adds a sheet to a figure's body.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {object} sheet
 * @param {number[][][]} sheet.rows Lines of points [x, y, z], metres, each line as many: seen from outside, the lines follow one another
 *   to the right of the way their points run.
 * @param {boolean} [sheet.round=false] Whether the last line joins the first.
 * @param {function(number, number): number[]} sheet.follows The bones of the point `j` of line `i`, bone then share.
 * @param {function(number, number): number[]} sheet.colour Its linear colour.
 * @param {number} sheet.tag What it is made of (garment-tags.js).
 * @param {function(number, number): number[]} [sheet.lines] Where its seams run (sewn-lines.js, `aSewn`), millimetres.
 * @param {number[]} [sheet.cut] What is sewn on it (`aCut`).
 */
export function addSheet(body, build, { rows, round = false, follows, colour, tag, lines, cut }) {
  const deep = rows[0].length,
    count = rows.length * deep,
    at = new Float64Array(count * 3),
    corners = [],
    bones = [];
  rows.forEach((row, i) => row.forEach((p, j) => at.set(p, (i * deep + j) * 3)));
  for (let i = 0; i < rows.length - (round ? 0 : 1); i++)
    for (let j = 0; j + 1 < deep; j++) {
      const [a, b] = [i * deep + j, ((i + 1) % rows.length) * deep + j];
      corners.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const normal = meshNormals(at, corners);
  for (let k = 0; k < count; k++) {
    const own = follows(Math.floor(k / deep), k % deep);
    let all = 0;
    for (let n = 1; n < own.length; n += 2) all += own[n];
    bones.push(own.map((v, n) => (n % 2 ? v / all : v)));
  }
  const hung = build.hung(at, bones),
    beyond = build.hung(
      at.map((v, k) => v + normal[k] * OUT),
      bones,
    ),
    first = body.count / 3,
    held = body.tv;
  body.tv = tag;
  for (let k = 0; k < count; k++) {
    const p = k * 3,
      own = bones[k],
      [x, y, z] = [beyond[p] - hung[p], beyond[p + 1] - hung[p + 1], beyond[p + 2] - hung[p + 2]],
      l = Math.hypot(x, y, z) || 1;
    body.raw(
      hung[p],
      hung[p + 1],
      hung[p + 2],
      x / l,
      y / l,
      z / l,
      ...colour(Math.floor(k / deep), k % deep).map(c => Math.min(1, c)),
      own[0],
      own[2] ?? own[0],
      own[1],
    );
    if (own[5] > 0.004) body.third(own[4], own[5], own[6], own[7] ?? 0);
  }
  body.triangles(first, corners);
  body.tv = held;
  if (cut) {
    const sewn = [],
      cuts = [];
    for (let k = 0; k < count; k++) {
      sewn.push(...(lines ? lines(Math.floor(k / deep), k % deep) : [32000, 32000, 32000, 0]));
      cuts.push(...cut);
    }
    body.stitch(first, sewn, cuts);
  }
}
