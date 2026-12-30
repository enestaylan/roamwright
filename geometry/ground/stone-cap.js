/**
 * Dressed granite coping over a wall or stair cheek. Both long arrises are eased and the underside of the overhang is closed.
 * Use the same `cap` on a planted bed's `edge` and the `cheeks` of the flight beside it. The height includes the cap.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStoneCap } from 'roamwright/geometry/ground/stone-cap.js';
 * const faces = new CityFaces();
 * buildStoneCap(faces, { width: 0.3, length: 4, at: (end, inset, down) => [4 * end, 1 + end - down, -inset] }, { high: 0.08, out: 0.03 });
 * ```
 * @level part
 * @need projecting stone caps with continuous joints along level and sloping walls
 * @module
 */
import { COPING, SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';

/**
 * @typedef {object} StoneCap
 * @property {number} high Thickness in metres, included in the wall height.
 * @property {number} [out=0.03] Projection on each side, metres.
 * @property {number} [long=1.2] Joint spacing along the wall, metres.
 * @property {number} [colour=0xbdbdbb] sRGB.
 * @property {number} [wear=0.35]
 */

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces In the wall's frame.
 * @param {object} run
 * @param {number} run.width Breadth before the overhang, metres.
 * @param {number} run.length Length along the wall, metres.
 * @param {number} [run.starts=0] Distance from the start of this course, so a change of slope keeps its joints.
 * @param {boolean[]} [run.open] Which ends are exposed.
 * @param {(end:number, inset:number, down:number) => number[]} run.at Local point at end 0 or 1, metres in from the outer face and down from the top. Looking at the outer face, end 0 is on the left. Continue the mitre for negative insets.
 * @param {StoneCap} cap
 */
export function buildStoneCap(faces, { width, length, starts = 0, open = [true, true], at }, cap) {
  const { high, out = 0.03, long = 1.2, colour = 0xbdbdbb, wear = 0.35 } = cap,
    lip = Math.min(0.009, high / 3, width / 4),
    // From the outside up and across, then back under the lip.
    section = [[-out, high], [-out, lip], [lip - out, 0], [width + out - lip, 0], [width + out, lip], [width + out, high]], // prettier-ignore
    row = section.map(([depth, down]) => [at(0, depth, down), at(1, depth, down)]),
    u = starts / long,
    v = (starts + length) / long;
  faces.use(SURFACE.granite, paint(faces, colour), wear, COPING);
  for (const [i, pair] of row.entries()) {
    const j = (i + 1) % row.length,
      across = k => section[k][0] + (k < 3 ? -1 : 1) * section[k][1];
    faces.face([...pair, ...row[j]], [[u, across(i)], [v, across(i)], [u, across(j)], [v, across(j)]]); // prettier-ignore
  }
  for (const end of [0, 1]) {
    if (!open[end]) continue;
    for (const order of [
      [0, 5, 1, 4],
      [1, 4, 2, 3],
    ]) {
      const indices = end ? order : [order[1], order[0], order[3], order[2]];
      faces.face(
        indices.map(i => row[i][end]),
        indices.map(i => [0.5 + section[i][0] / long, section[i][1]]),
      );
    }
  }
}
