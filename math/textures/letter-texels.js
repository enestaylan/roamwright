/**
 * Capitals and figures as a small picture of distances, each drawn with a few strokes: for number plates, line numbers and other short
 * lettering that a shader sets itself. Worker-safe.
 *
 * ```js
 * import { LETTERS, letterTexels } from 'roamwright/math/textures/letter-texels.js';
 *
 * const { data, width, height } = letterTexels(); // one byte a texel: over 128 is on a stroke
 * LETTERS.indexOf('7'); // the cell of that figure, counted along the rows from the lowest
 * ```
 *
 * @level matter
 * @need number plates, house numbers and line numbers without a font
 * @module
 */

import { clamp } from '../numbers/scalar.js';

/** The signs in the order of their cells. */
export const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZİ';

/** Cells in a row and rows in the picture, and texels in a cell each way. */
export const LETTER_CELLS = Object.freeze({ columns: 13, rows: 3, width: 24, height: 32 });

// Strokes on a grid 4 broad and 6 high: two figures a point, x and y.
const STROKES = {
  0: ['16 05 01 10 30 41 45 36 16'],
  1: ['15 26 20'],
  2: ['05 16 36 45 44 00 40'],
  3: ['06 46 23 33 42 41 30 10 01'],
  4: ['30 36 02 42'],
  5: ['46 06 03 33 42 41 30 10 01'],
  6: ['36 16 05 01 10 30 41 42 33 03'],
  7: ['06 46 10'],
  8: ['16 05 04 13 33 44 45 36 16', '13 02 01 10 30 41 42 33'],
  9: ['10 30 41 45 36 16 05 04 13 43'],
  A: ['00 26 40', '12 32'],
  B: ['00 06 26 35 34 23 03', '23 33 42 41 30 00'],
  C: ['45 36 16 05 01 10 30 41'],
  D: ['00 06 26 44 42 20 00'],
  E: ['40 00 06 46', '03 33'],
  F: ['00 06 46', '03 33'],
  G: ['45 36 16 05 01 10 30 41 43 23'],
  H: ['00 06', '40 46', '03 43'],
  I: ['20 26'],
  İ: ['20 24', '26 26'],
  J: ['46 41 30 10 01'],
  K: ['00 06', '46 03 40'],
  L: ['06 00 40'],
  M: ['00 06 23 46 40'],
  N: ['00 06 40 46'],
  O: ['16 05 01 10 30 41 45 36 16'],
  P: ['00 06 36 45 44 33 03'],
  Q: ['16 05 01 10 30 41 45 36 16', '22 40'],
  R: ['00 06 36 45 44 33 03', '23 40'],
  S: ['45 36 16 05 04 13 33 42 41 30 10 01'],
  T: ['06 46', '26 20'],
  U: ['06 01 10 30 41 46'],
  V: ['06 20 46'],
  W: ['06 10 24 30 46'],
  X: ['00 46', '06 40'],
  Y: ['06 23 46', '23 20'],
  Z: ['06 46 00 40'],
};

const THICK = 0.42, // half a stroke's breadth, in the grid's units
  REACH = 1.1, // how far from a stroke's edge the distance is told
  MARGIN = 1; // the grid's units left free round a sign

function strokeDistance(x, y, lines) {
  let least = Infinity;
  for (const line of lines)
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i],
        [bx, by] = [line[i + 1][0] - ax, line[i + 1][1] - ay],
        t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1); // a dot has no length
      least = Math.min(least, Math.hypot(x - ax - bx * t, y - ay - by * t));
    }
  return least - THICK;
}

/**
 * Draws the signs.
 *
 * @returns {{ data: Uint8Array, width: number, height: number }} One byte a texel, the lowest row first: 128 on a stroke's edge, more on it.
 */
export function letterTexels() {
  const { columns, rows, width: w, height: tall } = LETTER_CELLS,
    width = columns * w,
    data = new Uint8Array(width * rows * tall);
  [...LETTERS].forEach((sign, cell) => {
    const lines = STROKES[sign].map(line => line.split(' ').map(point => [Number(point[0]), Number(point[1])])),
      [left, foot] = [(cell % columns) * w, Math.floor(cell / columns) * tall];
    for (let j = 0; j < tall; j++)
      for (let i = 0; i < w; i++) {
        const x = ((i + 0.5) / w) * (4 + 2 * MARGIN) - MARGIN,
          y = ((j + 0.5) / tall) * (6 + 2 * MARGIN) - MARGIN;
        data[(foot + j) * width + left + i] = Math.round(clamp(0.5 - strokeDistance(x, y, lines) / (2 * REACH), 0, 1) * 255);
      }
  });
  return { data, width, height: rows * tall };
}
