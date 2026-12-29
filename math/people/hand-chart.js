/**
 * The chart of a hand's lines and nails, of its palm and of its back: the great creases of the palm, those a finger folds in, the wrinkles
 * over its joints, the veins under the skin of the back, and the nails in their folds. It is laid out in millimetres: `a` across
 * the hand toward the thumb, `b` down it from above the wrist; each finger lies in it straight, with room for its sides
 * (geometry/people/hand-form.js says where each point of a hand lies in it).
 *
 * ```js
 * const chart = handChart(1.2);
 * ```
 *
 * @level matter
 * @need the lines of a palm and the nails of a hand seen close to
 * @module
 */
import { createNoise } from '../numbers/noise.js';
import { mulberry32 } from '../numbers/random.js';
import { sstep, toByte } from '../numbers/scalar.js';
import { sinkLine } from './skin-lines.js';
import { slopes } from './slope-map.js';

/**
 * How the chart is laid out: texels across one side and up, what it covers (millimetres), and the fingers from the first to the little one and
 * the thumb: the middle `a` of each, the `b` of its root, how far along it each joint is, and half its `nail`'s breadth and the nail's length.
 */
const HAND_CHART = {
  across: 440,
  up: 696,
  left: -58,
  wide: 154,
  high: 228,
  fingers: [
    { a: 40.5, b: 120, joints: [0, 40.9, 65.2, 86.1], nail: [5.9, 11.5] },
    { a: 13.5, b: 123.5, joints: [0, 46, 74.5, 97], nail: [6.2, 12.2] },
    { a: -13.5, b: 119, joints: [0, 42.8, 70.7, 93.2], nail: [5.8, 11.6] },
    { a: -40.5, b: 111.5, joints: [0, 35.4, 57.1, 78.5], nail: [4.8, 9.6] },
    { a: 77, b: 52, joints: [0, 45, 77, 104], nail: [7.4, 14] },
  ],
};
const PALM = 0,
  BACK = 1,
  THUMB = 4,
  GOLDEN = 0.618;

// The great lines of the palm and the two of the wrist: points, breadth, depth, how broken.
const PALM_LINES = [
  [
    [
      [44, 112],
      [29, 108],
      [15, 97],
      [6, 82],
      [2, 66],
      [4, 50],
    ],
    1.5,
    0.75,
    0.2,
  ], // round the ball of the thumb
  [
    [
      [43, 117],
      [26, 116],
      [8, 109],
      [-9, 100],
      [-22, 90],
    ],
    1.3,
    0.62,
    0.3,
  ], // across the middle
  [
    [
      [-46, 107],
      [-30, 110],
      [-12, 114],
      [6, 121],
      [17, 131],
      [21, 139],
    ],
    1.4,
    0.68,
    0.25,
  ], // under the fingers
  [
    [
      [1, 60],
      [3, 80],
      [6, 100],
      [9, 120],
    ],
    0.9,
    0.24,
    0.8,
  ],
  [
    [
      [-32, 34],
      [-14, 37.5],
      [6, 38],
      [30, 34],
    ],
    1.2,
    0.55,
    0.35,
  ],
  [
    [
      [-32, 39],
      [-12, 42.5],
      [8, 42.5],
      [26, 39],
    ],
    1,
    0.32,
    0.6,
  ],
];
// The veins of the back, over the cords.
const VEINS = [
  [
    [-22, 52],
    [-15, 72],
    [-18, 92],
    [-20.5, 118],
  ],
  [
    [18, 50],
    [10, 70],
    [19, 90],
    [20.5, 118],
  ],
  [
    [-15, 72],
    [-2, 84],
    [10, 70],
  ],
  [
    [-2, 84],
    [1, 100],
    [0, 120],
  ],
  [
    [18, 50],
    [32, 74],
    [36, 90],
  ],
];

function linesOf(side, rand) {
  const lines = [],
    line = (points, wide, deep, broken = 0.4, whole = false) => lines.push({ points, wide, deep, broken, whole });
  HAND_CHART.fingers.forEach(({ a: middle, b: root, joints }, f) => {
    const thumb = f === THUMB,
      small = f === 3 ? 0.82 : 1;
    if (side === PALM) {
      // where a finger folds, right across it: twice at its root and its middle joint, once before the tip
      const fold = (along, deep, wide = 1.15, arch = 0.8) =>
        line(
          [-13.4, -7, 0, 7, 13.4].map(x => [middle + x, root + along + arch * (1 - (x / 9) ** 2) + 0.5 * (rand() - 0.5)]),
          wide,
          deep,
          0.3,
          true,
        );
      if (thumb) {
        fold(joints[2] - 0.6, 0.55);
        fold(joints[2] + 1.9, 0.26, 0.9);
        fold(joints[1] + 4, 0.34, 1.2);
      } else {
        fold(joints[1] * 0.44, 0.62, 1.3);
        fold(joints[1] * 0.44 + 2.6, 0.26, 0.9);
        fold(joints[1] - 1.4, 0.56);
        fold(joints[1] + 1.2, 0.42, 1);
        fold(joints[2] - 0.4, 0.52);
      }
      for (let i = 0; i < 9; i++) {
        const along = joints[thumb ? 1 : 0] + 26 * small + rand() * 48 * small,
          x = (rand() - 0.5) * 14;
        line(
          [
            [middle + x - 3, root + along],
            [middle + x + 3, root + along + rand() - 0.5],
          ],
          0.7,
          0.05 + 0.08 * rand(),
          0.7,
        );
      }
      return;
    }
    // the loose skin over a joint, in wrinkles that bow away from its middle
    const wrinkled = (along, offs, half, deep) => {
      for (const off of offs) {
        const long = half * (1 - 0.05 * Math.abs(off)) * (0.86 + 0.28 * rand()),
          aside = (rand() - 0.5) * 4;
        line(
          [-1, -0.5, 0, 0.5, 1].map(x => [
            middle + aside + x * long,
            root + along + off * small * (1 - 0.35 * x * x) + 0.9 * (rand() - 0.5),
          ]),
          0.55 + 0.35 * rand(),
          deep * (0.35 + 0.75 * rand()),
          0.7,
        );
      }
    };
    const [first, second] = thumb ? [joints[2], null] : [joints[1], joints[2]];
    wrinkled(first, [-7.4, -6, -4.6, -3.4, -2.4, -1.2, -0.2, 1, 2.2, 3.5, 5, 6.6], 8 * small, 0.3);
    if (second) wrinkled(second, [-3.8, -2.4, -1.1, 0.2, 1.6, 3], 6.6 * small, 0.22);
    if (thumb) wrinkled(joints[1], [-4, -1.4, 1.6, 4.2], 7, 0.08);
    else wrinkled(0, [-6, -3.2, -0.6, 2, 5], 6, 0.05);
  });
  if (side === PALM) {
    for (const [points, wide, deep, broken] of PALM_LINES) line(points, wide, deep, broken);
    // the many small ones, which run with the great ones or across them
    for (let i = 0; i < 74; i++) {
      const x = -40 + 80 * rand(),
        y = 48 + 84 * ((i * GOLDEN) % 1),
        turn = (x > 8 && y < 95 ? 0.9 : -0.35) + (rand() - 0.5) * 1.3,
        long = 4 + 9 * rand();
      line(
        [
          [x - Math.cos(turn) * long, y - Math.sin(turn) * long],
          [x, y + rand() - 0.5],
          [x + Math.cos(turn) * long, y + Math.sin(turn) * long],
        ],
        0.75,
        0.05 + 0.13 * rand() * rand(),
        0.8,
      );
    }
  }
  return lines;
}

// A nail in its folds, on the back of a finger's end: its height, how dark its groove is, and what it is (0 skin; half its plate, a little more
// at its white half-moon; 1 its free edge).
function nailAt({ joints, nail: [half, long] }, x, along) {
  const tip = joints[joints.length - 1],
    side = x / half,
    root = tip - long - 0.8 + 1.7 * side * side,
    end = tip - 0.9 - 2.2 * side * side,
    within = Math.min(half - Math.abs(x), along - root),
    inside = Math.min(within, end - along);
  if (within < -4 || inside < -6 || along > tip + 2) return null;
  const groove = Math.exp(-((within / 0.45) ** 2)) * sstep(end + 0.6, end - 1, along),
    fold = within < 0 ? 0.36 * Math.exp(-(((within + 1.2) / 1) ** 2)) * sstep(end + 1, end - 3, along) : 0,
    plate = sstep(-0.15, 0.3, inside),
    free = sstep(1.5, 1, end - along),
    moon = sstep(3.1, 2.3, along - root + 1.6 * side * side) * 0.13;
  return {
    height:
      fold -
      0.3 * groove +
      0.14 * plate * (1 - side * side) -
      0.12 * Math.exp(-(((end - along) / 0.4) ** 2)) * sstep(1.1, 0.9, Math.abs(side)),
    dark: 0.38 * groove,
    kind: plate * Math.min(1, 0.5 + moon * (1 - free) + 0.5 * free),
  };
}

/**
 * The chart's bytes: the palm and, beside it, the back. Four to a texel: slope across and down, how deep in a line a place lies, and what of a
 * nail it is.
 * @param {number} slope - The steepest slope held.
 * @param {number} [seed=23]
 * @returns {Uint8Array} Of twice `HAND_CHART.across` texels to a row.
 */
function handChart(slope, seed = 23) {
  const { across, up, left, wide, high, fingers } = HAND_CHART,
    step = wide / across,
    rise = high / up,
    rand = mulberry32(seed),
    { tfbm } = createNoise(seed),
    wander = (x, y) => tfbm(x / 70 + 1, y / 70 + 1, 8, 2, seed + 1),
    out = new Uint8Array(2 * across * up * 4),
    data = new Uint8Array(across * up * 4);
  for (const side of [PALM, BACK]) {
    const height = new Float32Array(across * up),
      map = { height, across, up, left, low: 0, step, rise, reach: 1.35 };
    data.fill(0);
    for (const line of linesOf(side, rand)) sinkLine(map, line, wander);
    for (let o = 0; o < height.length; o++) data[o * 4 + 2] = toByte(-255 * 1.2 * height[o]);
    if (side === BACK) {
      const veins = { ...map, height: new Float32Array(across * up) };
      for (const points of VEINS) sinkLine(veins, { points, wide: 2.8, deep: -0.2, broken: 0.7 }, wander);
      for (let o = 0; o < height.length; o++) height[o] += veins.height[o];
      for (const finger of fingers) {
        const from = Math.max(0, Math.floor((finger.a - 14 - left) / step)),
          to = Math.min(across - 1, Math.ceil((finger.a + 14 - left) / step)),
          tip = finger.b + finger.joints[finger.joints.length - 1];
        for (let j = Math.floor((tip - 22) / rise); j < Math.min(up, (tip + 4) / rise); j++)
          for (let i = from; i <= to; i++) {
            const nail = nailAt(finger, left + i * step - finger.a, j * rise - finger.b);
            if (!nail) continue;
            const o = j * across + i;
            height[o] = height[o] * (nail.kind > 0 ? 0 : 1) + nail.height;
            data[o * 4 + 2] = Math.max(nail.kind > 0.2 ? 0 : data[o * 4 + 2], toByte(255 * nail.dark));
            data[o * 4 + 3] = toByte(255 * nail.kind);
          }
      }
    }
    slopes(data, height, { nx: across, ny: up, step, most: slope });
    for (let j = 0; j < up; j++) out.set(data.subarray(j * across * 4, (j + 1) * across * 4), (j * 2 + side) * across * 4);
  }
  return out;
}

export { HAND_CHART, handChart };
