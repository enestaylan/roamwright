/**
 * The finest lines of a horse's head: the veins that stand under the thin skin of its cheek, and the whiskers of its lips and chin.
 *
 * @level part
 * @module
 */

import { hashNumber } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { onSkin } from './creature-drape.js';
import { drawStrand } from './creature-hair.js';
import { joinRows, seatCorners, shadeRows, skinSeeker } from './creature-patch.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';

const ROUND = [-1, -0.5, 0, 0.5, 1], // a vein's section from side to side,
  RISE = [-0.7, 0.55, 1, 0.55, -0.7], // and how high it stands there, as a share of its height
  STEPS = 10,
  // Each vein: half its breadth and its height in the head's lengths, and the places it passes, [out from the face, along it].
  VEINS = [
    // up from under the jaw before the cheek's muscle, over the end of the ridge, and on towards the inner corner of the eye
    {
      half: 0.005,
      high: 0.00071,
      line: [
        [-0.056, 0.206],
        [-0.036, 0.214],
        [-0.016, 0.224],
        [0.002, 0.226],
        [0.011, 0.214],
      ],
    },
    // from it forward over the side of the nose
    {
      half: 0.0045,
      high: 0.00071,
      line: [
        [-0.004, 0.227],
        [0.009, 0.244],
        [0.017, 0.266],
        [0.015, 0.292],
        [0.018, 0.318],
      ],
    },
    // across the cheek's muscle, below the ridge
    {
      half: 0.0046,
      high: 0.00061,
      line: [
        [-0.036, 0.2],
        [-0.03, 0.182],
        [-0.034, 0.16],
        [-0.026, 0.138],
        [-0.03, 0.112],
      ],
    },
  ],
  WHISKERS = 26;

// A point u of the way along a line of places, eased through them.
function along(line, u) {
  const f = u * (line.length - 1),
    i = Math.min(line.length - 2, Math.floor(f)),
    t = f - i,
    [a, b, c, d] = [-1, 0, 1, 2].map(k => line[Math.max(0, Math.min(line.length - 1, i + k))]);
  return b.map((v, k) => v + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k]))));
}

/**
 * The veins that stand out on a horse's face and legs under thin skin.
 *
 * @param {import('../builder/builder.js').GB} builder The horse being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.field The body's field.
 * @param {Function} options.head The head's frame (`headFrame`).
 * @param {number} options.size The head's size.
 * @param {(p: number[], n: number[]) => number[]} options.skin The coat at a point of the head.
 * @param {number} options.much How far they stand out, 1 as on a horse in health.
 * @returns {Generator<void, void>} Drawn in steps (`runtime/frames/in-steps.js`).
 */
function* veins(builder, { field, head, size, skin, much }) {
  const o = head(0, 0, 0),
    seek = skinSeeker(field);
  for (const side of [1, -1]) {
    const out = unit(head(side, 0.05, 0.0).map((c, i) => c - o[i]));
    yield;
    for (const { half, high, line } of VEINS) {
      const coats = [], // a vein is too narrow for the coat to change from side to side of it
        grid = ROUND.map((r, i) =>
          Array.from({ length: STEPS + 1 }, (_, j) => {
            const u = j / STEPS,
              [up, on] = along(line, u),
              [up1, on1] = along(line, Math.min(1, u + 0.02)),
              [up0, on0] = along(line, Math.max(0, u - 0.02)),
              l = Math.hypot(up1 - up0, on1 - on0) || 1,
              swell = sstep(0, 0.35, u) * sstep(1, 0.65, u),
              wide = half * r * lerp(0.35, 1, swell), // it comes up out of the flesh and sinks into it again
              from = head(0, up + (wide * (on1 - on0)) / l, on - (wide * (up1 - up0)) / l),
              far = seek(from, out) + high * much * size * (RISE[i] * swell - 1.3 * (1 - swell)),
              p = from.map((c, m) => c + out[m] * far);
            const [red, green, blue, tag] = (coats[j] ??= skin(p, out));
            return [p, out, [red, green, blue], tag];
          }),
        );
      shadeRows(grid, false, side);
      seatCorners([...grid[0], ...grid[ROUND.length - 1], ...grid.flatMap(row => [row[0], row[1], row[STEPS - 1], row[STEPS]])], field);
      joinRows(builder, grid, false, side, [BONE.head, BONE.head, 1]);
    }
  }
}

/**
 * Whiskers: few, stiff and dark, out of the lips, the chin and under the nostrils, none in step with another.
 *
 * @param {import('../builder/builder.js').GB} builder The horse being built, its frame in withers heights.
 * @param {object} field The body's field.
 * @param {Function} head The head's frame (`headFrame`).
 * @param {number} k The head's size.
 * @param {number[]} colour Linear colour.
 */
function whiskers(builder, field, head, k, colour) {
  const o = head(0, 0, 0);
  builder.tv = 0.42;
  for (let i = 0; i < WHISKERS; i++) {
    const r = n => hashNumber(i * 5.3 + n * 1.9 + 7),
      s = i % 2 ? 1 : -1,
      chin = i % 3 !== 0,
      way = chin
        ? [s * lerp(0.1, 1, r(1)), lerp(-1.4, -0.7, r(2)), lerp(-0.2, 0.7, r(3))]
        : [s, lerp(-0.7, 0.1, r(2)), lerp(-0.2, 0.9, r(3))],
      out = unit(head(...way).map((c, j) => c - o[j])),
      root = onSkin(field, head(0, chin ? -0.05 : -0.02, lerp(0.35, 0.41, r(4))), out, -0.0005),
      length = k * lerp(0.018, 0.046, r(5) ** 1.6),
      points = [0, 0.55, 1].map(u => root.map((c, j) => c + out[j] * length * u - (j === 1 ? 0.25 * length * u * u : 0)));
    drawStrand(
      builder,
      { points, outs: points.map(() => [0, 1, 0]) },
      { half: 0.00042 * k, colour: () => colour.map(v => v * 0.8), bind: () => [chin ? BONE.jaw : BONE.lip, 1, BONE.lip, 0, 0, 0] },
    );
  }
}

export { veins, whiskers };
