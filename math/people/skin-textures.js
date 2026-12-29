/**
 * What the surface of human skin is like close to, as two images made by code: a tile of its fine grain (pores, and the net of
 * creases between them), and a chart of the lines a face is given by its use and its years, laid out in the face's own
 * coordinates (geometry/people/person-head.js). Plain bytes, so that a worker can make them.
 *
 * ```js
 * const grain = skinPixels('grain'); // four numbers a pixel, on a worker or a page
 * ```
 *
 * @level matter
 * @need pores and fine creases on the skin of a face seen close to
 * @module
 */
import { clamp, sstep, toByte } from '../numbers/scalar.js';
import { createNoise } from '../numbers/noise.js';
import { mulberry32 } from '../numbers/random.js';
import { HAND_CHART, handChart } from './hand-chart.js';
import { sinkLine } from './skin-lines.js';
import { slopes } from './slope-map.js';

/** The grain's tile: texels a side, and how much skin it covers (millimetres). */
const GRAIN = { size: 512, wide: 38, slope: 0.9 },
  CELLS = 34, // pores along a side of the tile
  /** The chart: texels across and up, what of the face it covers (millimetres round from the middle, and up), the steepest slope held. */
  CHART = { across: 288, up: 696, wide: 96, low: -128, high: 104, slope: 0.7 },
  /** The image that holds the face's chart, at its left, and beside it the hand's palm and back (hand-chart.js). */
  CHARTS = { across: CHART.across + 2 * HAND_CHART.across, up: CHART.up };
/**
 * The grain of skin: slope across and up, how deep in a pore or a crease (0 none), and a slow wandering value.
 * @param {number} [seed=11]
 * @returns {{ data: Uint8Array, size: number }} Four bytes a texel; it repeats.
 */
function skinGrain(seed = 11) {
  const { size, wide, slope } = GRAIN,
    rand = mulberry32(seed),
    { tfbm } = createNoise(seed),
    cells = Array.from({ length: CELLS * CELLS }, () => [rand(), rand(), 0.35 + 0.65 * rand()]),
    height = new Float32Array(size * size),
    data = new Uint8Array(size * size * 4),
    step = wide / size;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i / size) * CELLS + 0.35 * Math.sin((j / size) * Math.PI * 2 * 9),
        v = (j / size) * CELLS,
        [cu, cv] = [Math.floor(u), Math.floor(v)];
      let near = 9,
        next = 9,
        size1 = 1;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const cell = cells[((cv + b + CELLS) % CELLS) * CELLS + ((cu + a + CELLS) % CELLS)],
            d = Math.hypot(cu + a + 0.1 + 0.8 * cell[0] - u, cv + b + 0.1 + 0.8 * cell[1] - v);
          if (d < near) [next, near, size1] = [near, d, cell[2]];
          else if (d < next) next = d;
        }
      const pore = size1 * sstep(0.3, 0.05, near),
        crease = sstep(0.16, 0, next - near) * (0.4 + 0.6 * tfbm(i / size, j / size, 8, 2, seed + 3)),
        grain = tfbm(i / size, j / size, 64, 2, seed + 5) - 0.5;
      // pores lie thicker in some places than in others
      const many = 0.25 + 1.1 * tfbm(i / size, j / size, 7, 2, seed + 13);
      height[j * size + i] = -0.075 * pore * many - 0.02 * crease + 0.045 * grain;
      const o = (j * size + i) * 4;
      data[o + 2] = toByte(255 * clamp(0.8 * pore + 0.25 * crease, 0, 1));
      data[o + 3] = toByte(255 * tfbm(i / size, j / size, 5, 4, seed + 9));
    }
  slopes(data, height, { nx: size, ny: size, step, most: slope, wrap: true });
  return { data, size };
}

// The lines of a face, each by the points it runs through (round, up), how wide and deep it is (millimetres), and whether it
// is broken along its length.
const LINES = [];
const line = (points, wide, deep, broken = 0.3) => LINES.push({ points, wide, deep, broken });
// across the brow, which show at rest only where they have been worn in: none runs the whole way, and no two alike
for (const [points, wide, deep] of [
  [
    [
      [-6, 37],
      [7, 38.6],
      [18, 40.4],
      [27, 39.4],
    ],
    1.7,
    0.34,
  ],
  [
    [
      [21, 43.6],
      [30, 45.4],
      [40, 42],
      [47, 37],
    ],
    2,
    0.26,
  ],
  [
    [
      [-6, 50.4],
      [6, 49.4],
      [17, 52.6],
      [29, 53.4],
      [38, 50],
    ],
    2.3,
    0.42,
  ],
  [
    [
      [11, 61],
      [20, 63.4],
      [29, 61.6],
    ],
    1.9,
    0.2,
  ],
  [
    [
      [-5, 66.4],
      [8, 66],
    ],
    2,
    0.16,
  ],
])
  line(points, wide, deep, 0.75);
line(
  [
    [5.4, 9],
    [6.6, 17],
    [5, 27],
  ],
  1.5,
  0.55,
  0.2,
);
line(
  [
    [1.4, 12],
    [1.8, 20],
  ],
  1.1,
  0.25,
  0.3,
);
line(
  [
    [0, 6.4],
    [4, 6],
    [8, 4],
  ],
  1,
  0.28,
  0.3,
);
line(
  [
    [0, 2.4],
    [4, 2],
    [8.5, 0],
  ],
  1,
  0.22,
  0.3,
);
for (const [turn, long, deep] of [
  [0.62, 13, 0.3],
  [0.24, 17, 0.42],
  [-0.12, 16, 0.42],
  [-0.5, 14, 0.36],
  [-0.85, 11, 0.26],
])
  line(
    [
      [50.5 + 1.5 * Math.cos(turn), -1 + 4 * Math.sin(turn)],
      [50.5 + long * 0.55 * Math.cos(turn), -1 + 4 * Math.sin(turn) + long * 0.55 * Math.sin(turn) * 0.8],
      [50.5 + long * Math.cos(turn), -1 + 4 * Math.sin(turn) + long * Math.sin(turn) * 0.62],
    ],
    1.05,
    deep,
    0.35,
  );
line(
  [
    [16, -9],
    [25, -13.4],
    [36, -14],
    [46, -10],
  ],
  1.2,
  0.36,
  0.35,
);
line(
  [
    [19, -13],
    [28, -17.6],
    [38, -18],
    [48, -14],
  ],
  1.2,
  0.26,
  0.5,
);
line(
  [
    [22, -20],
    [31, -23],
    [42, -22.6],
  ],
  1.1,
  0.16,
  0.6,
);
line(
  [
    [18.5, -36],
    [23, -45],
    [28.6, -56],
    [32, -68],
    [33, -77],
  ],
  2.5,
  0.85,
  0.1,
);
line(
  [
    [29.5, -72],
    [31.6, -81],
    [31, -92],
  ],
  1.8,
  0.5,
  0.2,
);
line(
  [
    [41, -44],
    [45, -58],
    [44.6, -72],
  ],
  1.3,
  0.12,
  0.6,
);
line(
  [
    [50, -34],
    [54, -52],
    [52, -70],
  ],
  1.2,
  0.1,
  0.6,
);
line(
  [
    [0, -86.6],
    [9, -86],
    [17, -83.5],
  ],
  2,
  0.3,
  0.2,
);
for (let k = 0; k < 7; k++)
  line(
    [
      [2.4 + 3.5 * k, -52 - 0.4 * k],
      [2.7 + 3.35 * k, -61.5 - 0.9 * k],
    ],
    0.95,
    0.24,
    0.35,
  );
for (const [k, up] of [-126, -140, -157].entries())
  line(
    [
      [0, up - 3],
      [30, up - 1],
      [60, up + 6],
      [92, up + 12],
    ],
    1.7,
    0.45 - 0.08 * k,
    0.3,
  );

/**
 * The chart of a face's lines, of its left half: slope round and up, how deep in a line a place lies, and whether the
 * line is one the lifted brows make. The red of the lips has its own fine upright creases.
 * @param {number} [seed=5]
 * @returns {{ data: Uint8Array, across: number, up: number }} Four bytes a texel.
 */
function faceChart(seed = 5) {
  const { across, up, wide, low, high, slope } = CHART,
    { tfbm } = createNoise(seed),
    step = wide / across,
    tall = (high - low) / up,
    height = new Float32Array(across * up),
    data = new Uint8Array(across * up * 4);
  const map = { height, across, up, left: 0, low, step, rise: tall };
  for (const line of LINES)
    sinkLine(
      map,
      line,
      (x, y) => tfbm(x / 60 + 0.5, y / 60 + 0.5, 6, 2, seed + 1),
      x => x <= 0,
    );
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const o = j * across + i,
        [x, y] = [i * step, low + j * tall];
      data[o * 4 + 2] = toByte(-255 * 1.35 * height[o]);
      data[o * 4 + 3] = 255 * sstep(27, 33, y);
      if (y < -54 && y > -88 && x < 30) {
        const lean = x + 0.05 * (y + 69) * x * 0.2,
          crease = Math.abs(Math.sin(lean * 1.9 + 1.4 * Math.sin(lean * 0.7) + 1.1 * tfbm(x / 40, (y + 90) / 90, 8, 2, seed + 2)));
        height[o] -= 0.2 * sstep(0.42, 0, crease) * sstep(30, 24, x) * sstep(0.6, 2.4, x);
      }
    }
  slopes(data, height, { nx: across, ny: up, step, most: slope });
  return { data, across, up };
}

// The face's chart with the hand's two sides after it, in one image.
function charts() {
  const { across, up } = CHART,
    face = faceChart(),
    hand = handChart(CHART.slope),
    data = new Uint8Array(CHARTS.across * up * 4);
  for (let j = 0; j < up; j++) {
    data.set(face.data.subarray(j * across * 4, (j + 1) * across * 4), j * CHARTS.across * 4);
    data.set(hand.subarray((j * hand.length) / up, ((j + 1) * hand.length) / up), (j * CHARTS.across + across) * 4);
  }
  return data;
}

/**
 * One of the two images' bytes by its name, as one job of `paintPersonTexturesBy` (rendering/materials/person-textures.js) makes them.
 * @param {'grain' | 'chart'} what
 * @returns {Uint8Array}
 */
const skinPixels = what => (what === 'grain' ? skinGrain().data : charts());

export { CHART, CHARTS, GRAIN, faceChart, skinGrain, skinPixels };
