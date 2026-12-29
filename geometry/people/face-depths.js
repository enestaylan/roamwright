/**
 * How far forward each place of a face lies, from cheek to cheek and brow to chin, how far out its sides stand before the ears, and the
 * drawing of a sculpted solid onto those depths and breadths. The solid (head-form.js) gives the face its undercuts, its lids and the wings of its nose; this gives it a real face's
 * measured run from one form into the next, which blended parts alone leave in ridges and valleys.
 *
 * @level matter
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

// Millimetres forward of the middle of the head, by height above the pupils (rows) and distance from the middle line (columns).
const ACROSS = [0, 4, 8, 12, 16, 20, 25, 30, 35, 40, 45, 50, 56],
  DEPTHS = [
    [92, 71.5, 71.4, 71, 70.2, 69, 67.4, 64.6, 61, 56.6, 51.2, 44.6, 36.8, 25.5],
    [82, 81.5, 81.4, 81, 80.3, 79.2, 77.8, 75.2, 71.8, 67.5, 62.2, 55.6, 47.6, 35.6],
    [70, 89, 88.9, 88.6, 88, 87, 85.7, 83.4, 80.3, 76.2, 71, 64.4, 56.2, 43.6],
    [58, 93, 92.9, 92.7, 92.2, 91.3, 90, 87.8, 84.8, 80.9, 75.8, 69.2, 60.8, 47.6],
    [44, 94.2, 94.1, 93.9, 93.4, 92.5, 91.2, 89, 86, 82.1, 77.1, 70.5, 62, 48.6],
    [30, 93.6, 93.5, 93.3, 92.8, 91.8, 90.5, 88.3, 85.4, 81.6, 76.6, 70, 61.6, 48.4],
    [24, 95, 95, 94.7, 94, 93, 92, 90, 87.9, 85, 80.6, 74.5, 66.5, 51],
    [20, 96.5, 96.5, 95.6, 94.6, 94, 93.7, 91.8, 90.3, 87.6, 83.6, 77.8, 69.5, 53],
    [16, 97, 96.7, 96, 95.1, 93.9, 92.7, 91.4, 90.1, 88, 84.3, 78.7, 70.6, 56],
    [12, 96, 95.2, 94, 92.4, 90.3, 88.5, 87.4, 87, 85.6, 82.6, 77.8, 70.6, 57.1],
    [8, 94.5, 93.3, 90, 87.5, 85.2, 82.9, 83.8, 85.5, 84.5, 80.5, 76.1, 70.2, 58],
    [4, 94, 92.5, 89, 85.5, 82.8, 81, 83, 85.5, 85, 81, 74, 70, 59],
    [0, 96, 94, 89.5, 85.5, 82.7, 80.3, 82.5, 85.7, 85.3, 81, 73.5, 70, 60],
    [-4, 99, 96.6, 91, 86, 83, 81, 82.5, 84.6, 84.3, 80.6, 73.7, 70.3, 60.7],
    [-8, 102, 99.3, 93, 87, 83.8, 81.9, 82.7, 83.6, 83.1, 80, 74.4, 70.7, 61.7],
    [-12, 104.8, 101.9, 95, 88.3, 84.8, 83.1, 82.8, 82.9, 82.3, 80, 75.7, 70.6, 61.2],
    [-16, 107.5, 104.5, 97.2, 89.8, 85.5, 83.8, 83.1, 83, 82.5, 80.6, 77, 72.1, 62.4],
    [-22, 111.3, 108.2, 100.3, 92, 87, 84.6, 83.7, 83.6, 83, 81.3, 77.4, 72.3, 62.4],
    [-28, 114.7, 111.8, 103.8, 95, 89, 86, 84, 83.8, 82.9, 81, 76.7, 71, 60.5],
    [-33, 117.3, 115, 106.6, 98, 91, 87.3, 84.7, 83.3, 82, 79.8, 75.7, 69, 57.8],
    [-37, 118.8, 117.2, 109.8, 102.6, 96, 88.2, 85.4, 83.6, 81.9, 79.2, 74.6, 67.3, 55.5],
    [-41, 118, 116, 109.2, 105.4, 99.6, 89, 86, 83.8, 81.7, 78.5, 73.2, 65.2, 53],
    [-45, 112.5, 111.2, 107.5, 105, 98.5, 89.8, 86.2, 83.7, 81.3, 77.6, 71.6, 62.9, 50.5],
    [-53, 100.8, 101.3, 100.6, 98.5, 95.6, 92.5, 88.6, 85.2, 81.5, 76.7, 69.3, 59.9, 47],
    [-57, 100.7, 102, 101.3, 99, 96, 92.8, 88.8, 85.2, 81.2, 75.9, 68.3, 58.3, 45.1],
    [-61, 102.1, 104, 102.9, 100.1, 96.5, 93, 88.4, 85.1, 80.8, 75.1, 67.1, 56.7, 43.4],
    [-65, 104.6, 104.6, 103.7, 101.4, 97.9, 93.4, 87.9, 84.1, 80.3, 74.3, 65.9, 55.2, 41.9],
    [-69, 102.3, 102.2, 101.4, 99.4, 96.1, 92.2, 86.6, 83.3, 79.6, 73.4, 64.8, 53.7, 39.9],
    [-74, 102.9, 103.1, 102.5, 100.5, 97.1, 92.8, 87.3, 83.6, 78.8, 72.1, 63.3, 51.7, 37.4],
    [-78, 101.1, 101.3, 100.6, 98.7, 95.4, 91.6, 87.2, 82.9, 77.7, 70.9, 61.6, 49.6, 35.2],
    [-83, 95, 95, 94.7, 93.6, 91.9, 89.2, 85.5, 81.4, 75.9, 68.7, 58.8, 46.3, 30.9],
    [-88, 95, 94.9, 94.4, 93.2, 91.2, 88.4, 84.3, 79.6, 73.7, 66, 55.7, 42.4, 26],
    [-94, 97, 96.8, 96.1, 94.5, 92.1, 88.8, 83.6, 77.7, 70.8, 62, 50.5, 36, 18],
    [-100, 98, 97.7, 96.7, 94.7, 91.6, 87.5, 81, 74, 65.7, 55.5, 42, 27, 10],
    [-106, 95, 94.6, 93.3, 90.6, 86.6, 81.6, 74, 67.5, 57, 44, 30, 15, 0],
  ],
  UNDER_NOSE = [-46, -52, 18]; // rows between which, and how far out, the depth jumps from the nose back to the lip

// A smooth value among four, even spaced or not: x0 < x1 <= x <= x2 < x3.
function smooth(x, x0, x1, x2, x3, a, b, c, d) {
  const span = x2 - x1,
    t = (x - x1) / span,
    mb = x1 > x0 ? ((c - a) / (x2 - x0)) * span : c - b,
    mc = x3 > x2 ? ((d - b) / (x3 - x1)) * span : c - b,
    t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * mb + (3 * t2 - 2 * t3) * c + (t3 - t2) * mc;
}
const rowAt = (row, x) => {
  let i = 1;
  while (i < ACROSS.length - 1 && x > ACROSS[i]) i++;
  const v = k => row[clamp(k, -1, ACROSS.length - 1) === -1 ? 2 : clamp(k, 0, ACROSS.length - 1) + 1], // the row goes on, the same, past the middle line
    at = k => (k < 0 ? -ACROSS[1] : ACROSS[Math.min(k, ACROSS.length - 1)]);
  return smooth(Math.min(x, 56), at(i - 2), at(i - 1), at(i), at(i + 1), v(i - 2), v(i - 1), v(i), v(i + 1));
};
/**
 * The measured depth of the face at (x, y), millimetres.
 *
 * @returns {number} Millimetres.
 */
function faceDepth(x, y) {
  let j = 1;
  while (j < DEPTHS.length - 1 && y < DEPTHS[j][0]) j++;
  const row = k => DEPTHS[clamp(k, 0, DEPTHS.length - 1)];
  // (from the lowest up, so that the heights rise)
  return smooth(
    clamp(y, DEPTHS[DEPTHS.length - 1][0], DEPTHS[0][0]),
    row(j + 1)[0],
    row(j)[0],
    row(j - 1)[0],
    row(j - 2)[0],
    rowAt(row(j + 1), x),
    rowAt(row(j), x),
    rowAt(row(j - 1), x),
    rowAt(row(j - 2), x),
  );
}

// Half the breadth of the face before the ears, by height above the pupils (rows) and distance forward (columns): one convex sweep from
// the cheekbone's arch over the cheek to the edge of the jaw, whose angles stand furthest out behind it, under the lobes of the ears.
const FORWARD = [-4, 5, 12, 20, 30, 40, 50, 60],
  BREADTHS = [
    [-14, 59.5, 71, 73.2, 73.2, 71.8, 69.2, 65.8, 61],
    [-22, 60.5, 69, 72.2, 72.6, 71.6, 69.4, 66.2, 61.5],
    [-30, 61.4, 67.4, 70.4, 71.2, 70.6, 68.8, 65.6, 61],
    [-40, 62, 65.4, 67.6, 68.6, 68.3, 66.8, 63.7, 59],
    [-50, 61.8, 62.4, 63.4, 63.9, 63.7, 62.6, 60, 55.9],
    [-60, 60.2, 57, 56.4, 56.1, 55.9, 55.4, 53.9, 51.2],
    [-66, 57.8, 53.4, 52.6, 52, 51.7, 51.3, 50.4, 48.3],
    [-73, 56, 51.3, 49.8, 49, 48.6, 48.2, 47.3, 45.4],
    [-81, 53.6, 50.6, 48.8, 47.2, 46, 45.2, 44.2, 42.4],
    [-89, 47, 43.4, 41.4, 40.6, 40.4, 40.8, 40.8, 39.6],
  ];
/**
 * The measured half breadth of the face at a height and a distance forward, millimetres.
 *
 * @param {number} y Up from the eyes' level, millimetres.
 * @param {number} z Forward.
 * @returns {number} Millimetres.
 */
function faceBreadth(y, z) {
  const last = FORWARD.length - 1,
    [at, i] = [
      clamp(z, FORWARD[0], FORWARD[last]),
      clamp(
        FORWARD.findLastIndex(v => v <= z),
        0,
        last - 1,
      ),
    ],
    row = values => {
      const v = k => values[clamp(k, 0, last) + 1],
        f = k => FORWARD[clamp(k, 0, last)];
      return smooth(at, f(i - 1), f(i), f(i + 1), f(i + 2), v(i - 1), v(i), v(i + 1), v(i + 2));
    },
    down = clamp(y, BREADTHS[BREADTHS.length - 1][0], BREADTHS[0][0]);
  let j = 1;
  while (j < BREADTHS.length - 1 && down < BREADTHS[j][0]) j++;
  const r = [j + 1, j, j - 1, j - 2].map(k => BREADTHS[clamp(k, 0, BREADTHS.length - 1)]);
  return smooth(down, ...r.map(values => values[0]), ...r.map(row));
}

// What a solid's surface is short of its measures, over a grid of cells two millimetres apart: each cell smoothed from those about it that
// hold a measure, and read between them. It is worked out when it is first asked: that takes a fifth of a second, and a page whose heads are
// made on workers never asks.
const STEP = 2,
  MOST = 9; // no place is drawn further than this
function shortfall(grid, measure) {
  let read = null;
  return (x, y) => (read ??= measured(grid, measure))(x, y);
}
function measured({ wide, high, from, mirrored }, measure) {
  const drawn = new Float64Array(wide * high),
    smoothed = new Float64Array(wide * high),
    held = new Uint8Array(wide * high);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const short = measure(from[0] + i * STEP, from[1] + j * STEP);
      if (short === null) continue;
      held[j * wide + i] = 1;
      drawn[j * wide + i] = clamp(short, -MOST, MOST);
    }
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      let sum = 0,
        all = 0;
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const o = clamp(j + b, 0, high - 1) * wide + clamp(mirrored ? Math.abs(i + a) : i + a, 0, wide - 1),
            w = held[o] * Math.exp(-(a * a + b * b) / 1.3);
          sum += w * drawn[o];
          all += w;
        }
      smoothed[j * wide + i] = all > 1e-6 ? sum / all : 0;
    }
  return (x, y) => {
    const u = clamp((x - from[0]) / STEP, 0, wide - 1.001),
      v = clamp((y - from[1]) / STEP, 0, high - 1.001),
      i = Math.floor(u),
      j = Math.floor(v),
      o = j * wide + i;
    return lerp(lerp(smoothed[o], smoothed[o + 1], u - i), lerp(smoothed[o + wide], smoothed[o + wide + 1], u - i), v - j);
  };
}
// How far along a line toward the solid its surface is met.
function met(distance, from, least) {
  let t = from;
  for (let n = 0; n < 60 && t > least; n++) {
    const d = distance(t);
    if (d < 0.02) break;
    t -= d * 0.9;
  }
  return t;
}

const FRONT = { wide: 34, high: 115, from: [0, -122], mirrored: true },
  FADES = [106, 90], // over these heights the crown is left as the solid has it
  SIDE = { wide: 46, high: 56, from: [-14, -104], mirrored: false };
/**
 * The same solid with the sides of its face, before the ears, drawn onto the measured breadths.
 * @param {{at: function}} field - A creature's field (creature-field.js), in millimetres.
 * @returns {{at: function}}
 */
function drawnToSides(field) {
  const lean = shortfall(SIDE, (z, y) => {
    const share =
      sstep(-12, -4, z) * sstep(68, 56, z) * sstep(-8, -20, y) * sstep(-98, -88, y) * Math.max(sstep(0, 12, z), sstep(-28, -42, y)); // (not in the bowl of the ear)
    if (!share) return 0;
    return share * (faceBreadth(y, z) - met(x => field.at(x, y, z), 110, 20));
  });
  return {
    at(x, y, z) {
      const far = Math.abs(x);
      if (z < -14 || z > 74 || y < SIDE.from[1] || y > 4 || far < 14) return field.at(x, y, z);
      const out = lean(z, y) * sstep(14, 40, far);
      return field.at(x < 0 ? x + out : x - out, y, z);
    },
  };
}
/**
 * The same solid with the front of its face drawn onto the measured depths. Only what is broader than a few millimetres is
 * moved: a groove or a fold of the solid keeps its shape.
 * @param {{at: function}} field - A creature's field (creature-field.js), in millimetres.
 * @returns {{distance: function, gradient: function}}
 */
function drawnToFace(field) {
  const lean = shortfall(FRONT, (x, y) => {
    if (y < UNDER_NOSE[0] && y > UNDER_NOSE[1] && x < UNDER_NOSE[2]) return null;
    if (y > FADES[0] || y < -112 || x > 62) return 0;
    const z = met(at => field.at(x, y, at), 125, 0);
    return z > 5 ? sstep(...FADES, y) * sstep(-112, -100, y) * sstep(56, 34, x) * (faceDepth(x, y) - z) : 0;
  });
  const distance = (x, y, z) => {
    if (z < 8 || y < FRONT.from[1] || y > FADES[0]) return field.at(x, y, z);
    return field.at(x, y, z - lean(Math.abs(x), y) * sstep(8, 48, z));
  };
  const gradient = (x, y, z, out, step = 0.4) => {
    out[0] = x === 0 ? 0 : distance(x + step, y, z) - distance(x - step, y, z); // (the two sides are one another's image)
    out[1] = distance(x, y + step, z) - distance(x, y - step, z);
    out[2] = distance(x, y, z + step) - distance(x, y, z - step);
    const long = Math.hypot(out[0], out[1], out[2]) || 1;
    for (let k = 0; k < 3; k++) out[k] /= long;
    return out;
  };
  return { distance, gradient };
}

export { drawnToFace, drawnToSides };
