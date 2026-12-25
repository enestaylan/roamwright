/**
 * A bag of hide or canvas as a soft box, which the bags of today and a pouch at a belt are made of.
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { ROOT } from '../bodies/figure-bones.js';
import { addSheet } from './laid-sheet.js';
import { PART } from './sewn-lines.js';

/** How far off a seam is told to be where none runs (sewn-lines.js, `aSewn`), millimetres. */
const FREE = 32000;

/**
 * A colour made darker.
 *
 * @param {number[]} colour Linear.
 * @param {number} k How much of it is left, 0 to 1.
 * @returns {number[]}
 */
const dim = (colour, k) => colour.map(c => c * k);

/**
 * A soft box: its corners are round and its sides belly out a little.
 *
 * @param {object} on
 * @param {object} on.body The builder.
 * @param {object} on.build Whose body it hangs on (`createBuild`), or `AS_LAID` (laid-sheet.js).
 * @param {boolean} on.far In few triangles.
 * @param {object} box
 * @param {number[]} box.middle Metres.
 * @param {number[]} box.size Half its size: across, up and deep, metres.
 * @param {number[]} box.out The way its front faces, a unit way in the level.
 * @param {number[]} box.colour Linear.
 * @param {number} box.tag What it is made of (garment-tags.js).
 * @param {(i: number, j: number) => number[]} [box.follows] The bones of a point, bone then share: the trunk's.
 * @param {number} [box.sag=0.12] How much fuller it is below.
 */
function softBox({ body, build, far }, { middle, size, out, colour, tag, follows = () => [ROOT, 1], sag = 0.12 }) {
  const across = [out[2], 0, -out[0]],
    around = far ? 8 : 20,
    up = far ? 4 : 9,
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2,
      [s, c] = [Math.sin(a), Math.cos(a)],
      [x, z] = [Math.sign(s) * Math.abs(s) ** 0.42, Math.sign(c) * Math.abs(c) ** 0.5],
      row = [];
    for (let j = 0; j <= up; j++) {
      const v = (j / up) * 2 - 1,
        near = (1 - Math.abs(v) ** 5) ** 0.4,
        full = near * (1 + sag * (1 - v) * 0.5 * (1 - v * v)),
        high = Math.sign(v) * (1 - (1 - Math.abs(v)) ** 1.6);
      row.push(
        [0, 1, 2].map(
          k =>
            middle[k] +
            across[k] * x * size[0] * lerp(1, full, 0.5) * near ** 0.5 +
            out[k] * z * size[2] * full +
            (k === 1 ? high * size[1] : 0),
        ),
      );
    }
    rows.push(row);
  }
  addSheet(body, build, {
    rows,
    round: true,
    follows,
    colour: (_i, j) => dim(colour, lerp(0.7, 1, j / up)),
    tag,
    lines: (i, j) => [
      Math.round((up - j) * ((size[1] * 2000) / up)),
      FREE,
      Math.round((i / around) * 600),
      Math.round(rows[i][j][1] * 1000),
    ],
    cut: [0, PART.strap, 14, 0],
  });
}

export { FREE, dim, softBox };
