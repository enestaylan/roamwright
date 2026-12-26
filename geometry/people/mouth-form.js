/**
 * What is behind the lips and in the nostrils of the sculpted head: the inside of the lips and the mouth's hollow, the teeth in
 * their arches with the gums, the tongue. Each is a sheet: rows of points in the head's millimetres, the left half and the
 * right together, with how much of the jaw each row follows.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { SEAM } from './head-form.js';

const SEAM_Y = SEAM[0][1],
  FRONT = 90.5, // how far forward the front teeth's faces stand
  ARCH = [27, 40], // half the arch's breadth, and how far back it runs to there
  TEETH = [
    // breadth and height of each from the middle back, above and below
    [
      [8.4, 10],
      [6.5, 8.8],
      [7.4, 10],
      [6.9, 8],
      [6.6, 7.4],
      [9.6, 6.8],
    ],
    [
      [5.3, 8.4],
      [5.8, 8.6],
      [6.8, 9.6],
      [6.9, 8],
      [7, 7.4],
      [10.4, 6.8],
    ],
  ],
  TOOTH_ACROSS = [-1, -0.62, 0, 0.62, 1],
  TOOTH_UP = [0, 0.1, 0.45, 1];

// A place on the dental arch, by the way along it from the middle: across, back, and the way out.
function archAt(s) {
  // a parabola, walked by its length
  const [a, b] = ARCH;
  let x = s;
  for (let i = 0; i < 6; i++) {
    const slope = (2 * b * x) / (a * a);
    x -= (0.5 * (x * Math.sqrt(1 + slope * slope) + (Math.asinh(slope) * a * a) / (2 * b)) - s) / Math.sqrt(1 + slope * slope);
  }
  const slope = (2 * b * x) / (a * a),
    l = Math.hypot(slope, 1);
  return [x, FRONT - (b * x * x) / (a * a), slope / l, 1 / l];
}

/**
 * The teeth: for each a small sheet, crowned and rounded at its biting edge, its root in the gum.
 * @param {boolean} [filed=false] - Filed to points.
 * @returns {{ rows: number[][][], jaw: number }[]}
 */
function teethForm(filed = false) {
  const sheets = [];
  for (const low of [0, 1])
    for (const side of [-1, 1]) {
      let reached = 0;
      for (const [k, [wide, tall]] of TEETH[low].entries()) {
        const middle = reached + wide / 2,
          bite = SEAM_Y + (low ? -1.4 - 0.12 * k : [-1.6, -0.9, -1.8, -0.9, -0.7, -0.5][k]),
          up = low ? -1 : 1,
          rows = TOOTH_UP.map(v =>
            TOOTH_ACROSS.map(q => {
              // narrower at the neck, its corners rounded at the bite
              const across = q * (wide / 2 - 0.12) * (filed ? sstep(-0.1, 0.55, v) : lerp(1, 0.8, v)),
                [x, z, nx, nz] = archAt(middle + across),
                crown = 0.9 * (1 - q * q) * (1 - 0.4 * v) - (low ? 2.6 : 0) - 0.8 * (1 - v) * (v < 0.05 ? 1 : 0),
                y = bite + up * (tall * v + (v === 0 ? 0.7 * q * q : 0));
              return [side * (x + nx * crown), y, z + nz * crown - 1.4 * v * (low ? -0.4 : 0.5)];
            }),
          );
        sheets.push({ rows: side * up > 0 ? rows.map(r => r.slice().reverse()) : rows, jaw: low });
        reached += wide;
      }
    }
  return sheets;
}

/**
 * The gums: a band round each arch from the teeth's necks up behind the lip.
 *
 * @returns {object[]} The upper one and the lower one, as rows of points in the head's millimetres.
 */
function gumsForm() {
  return [0, 1].map(low => {
    const rows = [0, 1, 2].map(r =>
      Array.from({ length: 25 }, (_, i) => {
        const s = lerp(-44, 44, i / 24),
          [x, z, nx, nz] = archAt(Math.abs(s)),
          scallop = r ? 0 : 0.9 * Math.cos((Math.abs(s) / 7.4) * Math.PI * 2 - Math.PI),
          neck = low ? 7.6 : 7.4,
          out = [0.5, 1.5, -1][r] - (low ? 2.6 : 0),
          y = SEAM_Y + (low ? -1 : 1) * (neck + scallop + [0, 4, 9][r]) - 1.5;
        return [Math.sign(s) * (x + nx * out), y, z + nz * out - 0.6];
      }),
    );
    return { rows: low ? rows : rows.map(r => r.slice().reverse()), jaw: low };
  });
}

/**
 * The tongue, on the floor of the mouth, its tip behind the lower teeth.
 *
 * @returns {{ rows: number[][][], jaw: 1 }} Rows of points, which go with the jaw.
 */
function tongueForm() {
  const rows = [];
  for (let r = 0; r <= 7; r++) {
    const back = r / 7,
      wide = 19 * Math.sqrt(sstep(-0.12, 0.45, back)),
      high = SEAM_Y - 6.5 + 7 * Math.sin(Math.min(1, back * 1.25) * Math.PI * 0.5) - 3.5 * back;
    rows.push(
      Array.from({ length: 9 }, (_, i) => {
        const q = lerp(-1, 1, i / 8);
        return [q * wide, high - 5.5 * q * q * q * q - 1.3 * Math.exp(-((q / 0.16) ** 2)) - (r ? 0 : 3), 84 - 46 * back];
      }),
    );
  }
  return { rows, jaw: 1 };
}

// The inside of the lips and the hollow behind them, a row at a time from the upper lip's seam back and down to the lower one's:
// how far back, how far up, and how much of the jaw.
const HOLLOW = [
  [0, 0, 0],
  [1.8, 0.5, 0],
  [4.4, 3, 0],
  [6.2, 9, 0],
  [26, 13, 0],
  [48, 0, 0.5],
  [26, -16, 1],
  [6.6, -11, 1],
  [4.6, -3.6, 1],
  [2, -0.6, 1],
  [0, 0, 1],
];
/**
 * The mouth's hollow, from the points of its seam (the head mesh's own, in order from one corner to the other).
 *
 * @param {number[][]} seam
 * @returns {object[]} Rows of points, each with how far it goes with the jaw.
 */
function hollowForm(seam) {
  const most = Math.max(...seam.map(p => Math.abs(p[0])));
  return HOLLOW.map(([back, up, jaw]) => ({
    jaw,
    row: seam.map(([x, y, z]) => {
      const in_ = Math.sqrt(Math.max(0, 1 - (x / most) ** 2)), // everything meets at the corners
        deep = Math.min(1, in_ * 1.5);
      return [x * (1 - 0.1 * deep * Math.min(1, back / 8)), y + up * deep, z - back * deep];
    }),
  }));
}

// A nostril's hollow: from its rim up and back into the nose.
const CUP = [
  [0, 1],
  [1.2, 1.02],
  [3.4, 0.92],
  [7, 0.72],
  [11, 0.3],
];
/**
 * A nostril's cup, from the points of its rim.
 *
 * @param {number[][]} rim The points.
 * @returns {number[][][]} Rows of points, from the rim inwards.
 */
function nostrilForm(rim) {
  const middle = [0, 1, 2].map(k => rim.reduce((sum, p) => sum + p[k], 0) / rim.length);
  return CUP.map(([deep, wide]) =>
    rim.map(p => [
      middle[0] + (p[0] - middle[0]) * wide + deep * 0.12,
      middle[1] + (p[1] - middle[1]) * wide + deep * 0.86,
      middle[2] + (p[2] - middle[2]) * wide - deep * 0.42,
    ]),
  );
}

export { gumsForm, hollowForm, nostrilForm, teethForm, tongueForm };
