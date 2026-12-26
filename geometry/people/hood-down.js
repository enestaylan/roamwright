/**
 * A hood thrown back: a bag of cloth, open above, that hangs from the garment's neck down the upper back and lies about the neck in a soft
 * roll. It is sewn to the garment's own edge and lies on the garment as that hangs on its wearer.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { clothAbout } from './folded-collar.js';
import { garmentTag, KIND } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { liesOver } from './lies-over.js';
import { neckLine } from './neck-line.js';
import { PART } from './sewn-lines.js';

const TAU = Math.PI * 2,
  LINES = [40, 14], // round the neck, near and far
  HANGS = [0.03, 0.185], // how far down it lies from the neck, metres: at the throat, and at the nape
  DEEP = [0.013, 0.05], // and how deep the bag is there
  HOLLOW = 0.6, // how light its inside is
  FREE = 32000,
  INSIDE = 4, // the points of a section that are of the lining
  // from the seam down the lining to the bottom and up the outside to the edge it was put up by: shares of how far it hangs and how deep it is
  SECTION = [
    [-0.02, -0.06],
    [0.14, 0.12],
    [0.45, 0.14],
    [0.8, 0.16],
    [0.98, 0.3],
    [1.02, 0.55],
    [0.9, 0.84],
    [0.64, 1],
    [0.36, 1.04],
    [0.14, 1],
    [0.03, 0.82],
    [0.02, 0.55],
  ];

/**
 * Lays a hood on a garment.
 *
 * @param {object} on What a pattern's trims are given (person-dress.js).
 */
export function addHoodDown(on) {
  const { made, piece, build, bones, body, wearer, colour, kind, far } = on,
    { fem } = build,
    ring = neckLine(made, piece.cut, fem, LINES[far ? 1 : 0]);
  if (!ring.length) return;
  const cloth = clothAbout(made, fem),
    section = far ? SECTION.filter((_, j) => j % 2 === 0 || j === SECTION.length - 1) : SECTION,
    lining = far ? INSIDE / 2 : INSIDE,
    lines = ring.map(({ at, out, angle }) => {
      const off = Math.PI - Math.min(angle, TAU - angle), // from the nape, radians
        behind = sstep(2.4, 0.35, off),
        long = lerp(...HANGS, behind) * (1 + 0.05 * Math.cos(off * 7)),
        // a crease where its two halves are sewn together
        thick = lerp(...DEEP, behind) * (1 - 0.14 * Math.exp(-((off / 0.2) ** 2))),
        // it goes outward over the shoulders and down the back
        steep = lerp(0.45, 1.25, behind),
        way = [out[0] * Math.cos(steep), -Math.sin(steep), out[2] * Math.cos(steep)],
        base = [],
        row = section.map(([down, high]) => {
          const there = at.map((v, k) => v + way[k] * down * long),
            { middle, faces, base: under } = cloth(there),
            lies = high * thick - faces.reduce((sum, v, k) => sum + v * (there[k] - middle[k]), 0);
          base.push(under);
          return there.map((v, k) => v + faces[k] * lies);
        });
      return { row, base };
    }),
    [a, b] = [lines[lines.length >> 1].row, lines[(lines.length >> 1) + 1].row],
    last = section.length - 1,
    outer = last - 3,
    [u, v] = [b[outer].map((p, k) => p - a[outer][k]), a[outer + 1].map((p, k) => p - a[outer][k])],
    // seen from outside, lines follow one another to the right of the way their points run
    faces = cloth(a[outer]).faces;
  if ((u[1] * v[2] - u[2] * v[1]) * faces[0] + (u[2] * v[0] - u[0] * v[2]) * faces[1] + (u[0] * v[1] - u[1] * v[0]) * faces[2] < 0)
    lines.reverse();
  liesOver(
    wearer,
    lines.flatMap(({ row }) => row.slice(lining)),
    fem,
  );
  addSheet(body, build, {
    rows: lines.map(({ row }) => row),
    round: true,
    follows: (i, j) => bones(lines[i].base[j], lines[i].row[j]),
    colour: (_i, j) => (j < lining ? colour.map(c => c * HOLLOW) : colour),
    tag: garmentTag(0.3, KIND[kind]),
    lines: (i, j) => {
      let edge = 0;
      for (let k = j; k < last; k++) edge += Math.hypot(...[0, 1, 2].map(c => lines[i].row[k + 1][c] - lines[i].row[k][c]));
      return [Math.round(edge * 1000), FREE, FREE, Math.round(lines[i].row[j][1] * 1000)];
    },
    cut: [0, PART.collar, far ? 0 : 20, 0],
  });
}
