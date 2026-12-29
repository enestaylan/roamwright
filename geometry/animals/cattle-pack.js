/**
 * A caravan's load on a camel, a mule or whatever else goes loaded, laid on its own skin (geometry/animals/creature-drape.js): a striped blanket over the back, a wooden saddle of two
 * crossed pairs of poles before and behind it, a stuffed sack down each side, a rolled rug lashed over each, and the girths that hold it all.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { onSkin, sheet, strap, taut } from './creature-drape.js';

/** The linear colour of the blanket under a pack. */
const BLANKET = [0.46, 0.4, 0.32],
  SACK = [0.62, 0.55, 0.44],
  RUGS = [
    [0.36, 0.3, 0.24],
    [0.56, 0.5, 0.41],
  ],
  WOOD = [0.3, 0.205, 0.12],
  ROPE = [0.42, 0.34, 0.24],
  CLOTH = 0.8, // tags
  CORD = 0.65,
  TIMBER = 0.35,
  AXIS = 0.77, // the height the girths and the blanket go round
  POLES = [-0.21, 0.17], // where along the back the two pairs of poles stand
  LASHED = [-0.11, 0.09]; // and the ropes round the sacks

/**
 * @param {import('../builder/builder.js').GB} builder The camel being built, its frame in withers heights.
 * @param {object} field The camel's body (geometry/bodies/creature-field.js).
 * @param {number} detail The detail, 0 far to 2 near.
 * @param {{ blanket?: number[], rugs?: number[][] }} [colours] Of the blanket and of the two rugs, linear [r, g, b].
 */
function cattlePack(builder, field, detail, { blanket = BLANKET, rugs = RUGS } = {}) {
  const middle = [0, AXIS, 0],
    bind = p => [BONE.chest, BONE.root, sstep(-0.16, 0.16, p[2])],
    whole = () => [BONE.chest, BONE.root, 0.5],
    over = (z, a, lift) => onSkin(field, [0, AXIS, z], [Math.cos(a), Math.sin(a), 0], lift),
    spread = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => lerp(from, to, i / n));

  // the blanket, its border in a darker band, its stripes across the back
  sheet(
    builder,
    spread(-0.27, 0.25, [9, 12, 26][detail]).map(z =>
      spread(-0.12, Math.PI + 0.12, [10, 16, 34][detail]).map(a =>
        over(z, a, (detail ? 0.013 : 0.042) + 0.004 * Math.sin(a * 9 + z * 31) * sstep(0.5, 0, Math.sin(a))),
      ),
    ),
    (col, p, u, v) => {
      const hem = Math.max(sstep(0.06, 0.045, u), sstep(0.94, 0.955, u), sstep(0.05, 0.035, v), sstep(0.95, 0.965, v)),
        stripe = Math.sin(v * 46) > 0.55 ? 0.45 : Math.sin(v * 46 + 2.4) > 0.86 ? 1.5 : 1;
      for (let i = 0; i < 3; i++) col[i] = lerp(blanket[i] * stripe, 0.3 * blanket[i] + 0.24, hem);
      col[3] = CLOTH;
    },
    { bind, inside: middle },
  );

  // two girths, before and behind the pad it kneels on
  if (detail)
    for (const z of [-0.03, 0.1]) {
      // from the saddle's one side pole round under the belly to the other
      const line = spread(0.45, -Math.PI - 0.45, detail > 1 ? 32 : 14).map(a => [...over(z, a, 0.006), Math.cos(a), Math.sin(a), 0]);
      builder.tv = CORD;
      strap(builder, taut(line, [0, AXIS, z]), { half: 0.016, thick: 0.006, colour: ROPE, edges: detail > 1, bind });
    }

  // a long thing of the load: rings of points about its middle line, `ringOf(t)` giving the middle, the half-breadth and the half-height there
  const roll = (rows, round, ringOf, coat) => {
    const rings = rows.map(t => {
        const [[x, y, z], w, h, up = [0, 1, 0], out = [1, 0, 0], square = 1] = ringOf(t);
        return Array.from({ length: round }, (_, j) => {
          const a = (j / round) * Math.PI * 2,
            c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** square * w,
            s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** square * h;
          return [x + out[0] * c + up[0] * s, y + out[1] * c + up[1] * s, z + out[2] * c + up[2] * s];
        });
      }),
      mid = ringOf(0.5)[0];
    sheet(builder, rings, coat, { bind: whole, inside: mid, ring: true });
  };
  const lashing = z => Math.max(...LASHED.map(at => sstep(0.016, 0.006, Math.abs(z - at))));

  for (const side of [1, -1]) {
    // the sack: flat where it lies on the flank, slumped and full below, drawn in by its ropes
    const at = over(-0.01, side > 0 ? 0.02 : Math.PI - 0.02, 0.05);
    roll(
      [0.0005, 0.006, 0.02, ...spread(0.06, 0.94, [2, 5, 14][detail]), 0.98, 0.994, 0.9995],
      [6, 10, 16][detail],
      t => {
        const z = lerp(-0.25, 0.23, t),
          full = Math.max(0, 1 - Math.abs(2 * t - 1) ** 5) ** 0.5,
          tied = (1 - 0.07 * lashing(z)) * (1 + 0.035 * Math.sin(z * 37 + side * 2)); // no two sacks are filled alike
        return [
          [at[0] + side * 0.028 * full, 0.8 - 0.02 * full + 0.012 * Math.sin(z * 19 + side), z],
          0.082 * full * tied,
          0.158 * full * tied,
          undefined,
          undefined,
          0.8,
        ];
      },
      (col, p) => {
        const weave = 0.9 + 0.1 * Math.sin(p[2] * 230 + p[1] * 40) * Math.sin(p[1] * 210),
          tied = detail ? lashing(p[2]) : 0,
          low = 0.8 + 0.2 * sstep(0.64, 0.86, p[1]);
        for (let i = 0; i < 3; i++) col[i] = lerp(SACK[i] * weave * low, ROPE[i] * 0.8, tied);
        col[3] = lerp(CLOTH, CORD, tied);
      },
    );
    // the rug rolled up over it
    const rug = rugs[side > 0 ? 0 : 1];
    roll(
      [0, 0, 0.03, ...spread(0.08, 0.92, [2, 5, 12][detail]), 0.97, 1, 1],
      [6, 9, 14][detail],
      t => {
        const z = lerp(-0.3, 0.27, t),
          end = t <= 0 || t >= 1 ? 0.55 : 1,
          r = 0.054 * end * (1 - 0.1 * lashing(z));
        return [[at[0] + side * 0.012, 0.985, z], r, r * 0.94];
      },
      (col, p, u, v) => {
        const tied = detail ? lashing(p[2]) : 0,
          stripe = Math.sin(p[2] * 62) > 0.6 ? 0.55 : 1,
          end = v < 0.12 || v > 0.88 ? 0.7 : 1;
        for (let i = 0; i < 3; i++) col[i] = lerp(rug[i] * stripe * end, ROPE[i] * 0.8, tied);
        col[3] = lerp(CLOTH, CORD, tied);
      },
    );
    if (!detail) continue;
    const timber = (col, p) => {
      const grain = 0.86 + 0.2 * Math.sin(p[0] * 170 + p[1] * 23 + p[2] * 190);
      for (let i = 0; i < 3; i++) col[i] = WOOD[i] * grain;
      col[3] = TIMBER;
    };
    // the poles that cross over the back, and the one along each side that joins them
    for (const z of POLES) {
      const foot = over(z, side > 0 ? 0.5 : Math.PI - 0.5, 0.032),
        cross = over(z, Math.PI / 2, 0.03),
        way = [cross[0] - foot[0], cross[1] - foot[1]],
        long = Math.hypot(...way),
        out = [way[1] / long, -way[0] / long, 0];
      roll(
        spread(0, 1, detail > 1 ? 8 : 3),
        detail > 1 ? 8 : 5,
        t => {
          const k = lerp(-0.1, 1.22, t),
            // it bows out round the flesh between its foot and the crossing
            bow = 0.03 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))),
            r = t <= 0 || t >= 1 ? 0.008 : 0.0125;
          return [
            [foot[0] + way[0] * k + out[0] * bow * side * side, foot[1] + way[1] * k + out[1] * bow, z + side * 0.012],
            r,
            r,
            [0, 0, 1],
            out,
          ];
        },
        timber,
      );
    }
    const [a, c] = POLES.map(z => over(z, side > 0 ? 0.55 : Math.PI - 0.55, 0.045));
    roll(
      spread(0, 1, detail > 1 ? 8 : 2),
      detail > 1 ? 8 : 5,
      t => {
        const k = lerp(-0.12, 1.12, t),
          r = t <= 0 || t >= 1 ? 0.009 : 0.0135;
        return [[lerp(a[0], c[0], k), Math.max(lerp(a[1], c[1], k), 0.9), lerp(a[2], c[2], k)], r, r];
      },
      timber,
    );
  }
}

export { BLANKET, cattlePack };
