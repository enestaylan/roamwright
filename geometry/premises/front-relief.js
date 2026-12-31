/**
 * A shallow relief cast in bands on a wall. Give the centre lines in the wall's own metres, from the bottom left of the ornament.
 * A band follows its bends in one piece. Give crossing bands different depths so that the one in front casts a shadow over the other.
 *
 * ```js
 * import { CityFaces, OPEN_SKY, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildRelief } from 'roamwright/geometry/premises/front-relief.js';
 *
 * const faces = new CityFaces();
 * faces.place(wallFrame([0, 0], [8, 0], 0).frame, OPEN_SKY);
 * buildRelief(faces, { left: 2, bottom: 4, runs: [{ line: [[0, 0], [2, 1], [4, 0]], width: 0.25 }] });
 * ```
 *
 * @level part
 * @need raised bands of stone, clay or metal over a door or along a wall
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces In the wall frame.
 * @param {object} relief
 * @param {number} [relief.left=0] Metres from the left end.
 * @param {number} [relief.bottom=0] Height in the wall frame.
 * @param {number} [relief.colour] sRGB.
 * @param {string} [relief.surface='stone']
 * @param {{line: number[][], width?: number, out?: number}[]} relief.runs Open paths. Leave room on both sides for half the width.
 */
export function buildRelief(faces, { left = 0, bottom = 0, colour = 0xd6c7ad, surface = 'stone', runs }) {
  faces.use(SURFACE[surface], C(colour), 0.23);
  for (const { line, width = 0.12, out = 0.08 } of runs) {
    const normals = line.slice(1).map(([x, y], i) => {
      const dx = x - line[i][0],
        dy = y - line[i][1],
        length = Math.hypot(dx, dy);
      if (!length) throw new RangeError('Two successive relief points coincide');
      return [-dy / length, dx / length];
    });
    // The bisector reaches the edge of both strips at the same point.
    const cuts = line.map(([x, y], i) => {
      const a = normals[i - 1] ?? normals[i],
        b = normals[i] ?? a,
        u = a[0] + b[0],
        v = a[1] + b[1],
        scale = width / Math.max(0.5, u * u + v * v);
      return [-1, 1].flatMap(side => [0, out].map(depth => [left + x + side * u * scale, bottom + y + side * v * scale, depth]));
    });
    for (let i = 1; i < cuts.length; i++) {
      const [a, b, c, d] = cuts[i - 1],
        [e, f, g, h] = cuts[i];
      faces.face([b, f, d, h]);
      faces.face([a, e, b, f]);
      faces.face([d, h, c, g]);
      if (i === 1) faces.face([a, b, c, d]);
      if (i === cuts.length - 1) faces.face([f, e, h, g]);
    }
  }
}
