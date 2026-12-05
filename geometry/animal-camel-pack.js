/**
 * Build a dromedary pack camel's saddle blanket, wooden pack-saddle tree, belly girth, stuffed pannier sacks and lashed bedrolls.
 * @module
 */

import { lerp, sstep } from '../math/scalar.js';
import { tube } from './animal-skin.js';
import { BONE } from '../motion/quadruped.js';

const BLANKET = [0.46, 0.4, 0.32],
  SACK = [0.62, 0.55, 0.44],
  RUGS = [
    [0.36, 0.3, 0.24],
    [0.56, 0.5, 0.41],
  ],
  WOOD = [0.32, 0.22, 0.13],
  ROPE = [0.46, 0.38, 0.27];

/**
 * Append a pack camel's load (woven blanket, belly girth, wooden saddle arches, stuffed pannier sacks and rolled rugs) to `b`
 * on the chest bone, following the camel's hump lift function.
 * @param {import('./builder.js').GeometryBuilder} b Target geometry builder in withers units.
 * @param {number} q Detail level (0 far, 1 mid, 2 near).
 * @param {(x: number, y: number, z: number, extra?: number) => number} humpLift Vertical lift of the dromedary hump.
 * @param {{ blanket?: number[], rugs?: number[][] }} [colours] Optional linear [r, g, b] colours for the blanket and rolled rugs.
 */
function camelPack(b, q, humpLift, { blanket = BLANKET, rugs = RUGS } = {}) {
  const drape = (z, top, bottom, w, out = 0.015) => [
    (top + bottom) / 2,
    z,
    w + out,
    (top - bottom) / 2 + out,
    (top - bottom) / 2 + out,
    0,
    2.3,
  ];
  b.tv = 0.8;
  // Woven striped saddle blanket following the trunk and hump closely (the trunk's stations over the ribs, 0.015 outside them).
  tube(
    b,
    [
      drape(-0.22, 0.955, 0.6, 0.14),
      drape(-0.08, 0.98, 0.545, 0.16),
      drape(0.06, 0.985, 0.51, 0.17),
      drape(0.19, 0.98, 0.5, 0.165),
      drape(0.28, 0.96, 0.53, 0.15),
    ],
    {
      chain: [BONE.chest],
      around: [8, 12, 16][q],
      sub: [1, 2, 2][q],
      arc: [0.05, Math.PI - 0.05],
      warp: (Q, k) => {
        Q[k + 1] += humpLift(Q[k], Q[k + 1], Q[k + 2], 0.022) * 1.04;
      },
      coat: (col, x, y, z) => {
        const stripe = Math.sin((z + 0.22) * 70) > 0.72 ? 0.48 : 1,
          hem = sstep(0.92, 0.86, y);
        for (let i = 0; i < 3; i++) col[i] = lerp(blanket[i] * stripe, 0.68, hem * 0.45);
        col[3] = 0.8;
      },
    },
  );
  // Snug woven belly girth strap hugging the barrel tightly behind the elbows (never floating off the belly).
  const ropeCoat = col => {
    col[0] = ROPE[0];
    col[1] = ROPE[1];
    col[2] = ROPE[2];
    col[3] = 0.65;
  };
  tube(
    b,
    [
      [(0.985 + 0.51) / 2, 0.09, 0.179, (0.985 - 0.51) / 2 + 0.011, (0.985 - 0.51) / 2 + 0.011, 0, 2.5],
      [(0.98 + 0.505) / 2, 0.14, 0.177, (0.98 - 0.505) / 2 + 0.011, (0.98 - 0.505) / 2 + 0.011, 0, 2.5],
    ],
    {
      chain: [BONE.chest],
      around: [8, 10, 12][q],
      sub: 1,
      arc: [-Math.PI - 0.08, 0.08],
      coat: ropeCoat,
    },
  );
  const woodCoat = col => {
    col[0] = WOOD[0];
    col[1] = WOOD[1];
    col[2] = WOOD[2];
    col[3] = 0.35;
  };
  const bagSeg = [6, 7, 9][q],
    bagSub = [1, 2, 2][q],
    rollSeg = [6, 7, 9][q];
  // Wooden pack-saddle side rails resting snugly on the blanket, plus fitted wooden saddle-tree arches hugging the hump.
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0.955, -0.22, 0, 0, 0, 0],
        [0.955, -0.2, 0.013, 0.017, 0.017, 0, 2.6],
        [0.97, 0.0, 0.014, 0.017, 0.017, 0, 2.6],
        [0.965, 0.17, 0.013, 0.017, 0.017, 0, 2.6],
        [0.965, 0.19, 0, 0, 0, 0],
      ],
      { x: s * 0.182, side: s, chain: [BONE.chest], around: [4, 5, 5][q], sub: 1, coat: woodCoat },
    );
    // Front and rear wooden saddle-tree arms curving tightly along the blanket over the front and back of the hump.
    for (const zArch of [-0.19, 0.15]) {
      const zOff = zArch < 0 ? -0.01 : 0.01;
      tube(
        b,
        [
          [0.93, zArch, 0, 0, 0, 0, 2, 0.185],
          [0.95, zArch, 0.012, 0.013, 0.013, 0, 2.4, 0.18],
          [1.045, zArch + zOff * 0.5, 0.012, 0.013, 0.013, 0, 2.4, 0.1],
          [1.11, zArch + zOff, 0.011, 0.011, 0.011, 0, 2.4, 0.014],
          [1.135, zArch + zOff, 0.009, 0.009, 0.009, 0, 2.2, -0.018],
          [1.15, zArch + zOff, 0, 0, 0, 0, 2, -0.03],
        ],
        { x: 0, side: s, chain: [BONE.chest], around: [4, 5, 5][q], sub: 1, coat: woodCoat },
      );
    }
    // Stuffed woven main pannier sack: lofted along z with softly slumped belly, tied ends, and woven grain.
    const sackCoat = (col, x, y, z) => {
      const weave = 0.92 + 0.12 * Math.sin(z * 110 + y * 90),
        band = Math.abs(z + 0.08) < 0.014 || Math.abs(z - 0.09) < 0.014 ? 1 : 0;
      for (let i = 0; i < 3; i++) col[i] = lerp(SACK[i] * weave, ROPE[i], band);
      col[3] = lerp(0.75, 0.55, band);
    };
    tube(
      b,
      [
        [0.85, -0.22, 0, 0, 0, 0],
        [0.85, -0.195, 0.045, 0.068, 0.078, 0, 2.3],
        [0.855, -0.11, 0.084, 0.112, 0.132, 0, 2.4, 0.015],
        [0.86, 0.02, 0.088, 0.116, 0.136, 0, 2.4, 0.018],
        [0.865, 0.13, 0.078, 0.102, 0.118, 0, 2.35, 0.012],
        [0.865, 0.195, 0.036, 0.056, 0.064, 0, 2.2],
        [0.865, 0.215, 0, 0, 0, 0],
      ],
      {
        x: s * 0.245,
        side: s,
        chain: [BONE.chest],
        around: bagSeg,
        sub: bagSub,
        coat: sackCoat,
        // Gentle weight sag and lashing cinch where the two ropes bind the bag.
        warp: (Q, k) => {
          const cinch = Math.max(sstep(0.024, 0.004, Math.abs(Q[k + 2] + 0.08)), sstep(0.024, 0.004, Math.abs(Q[k + 2] - 0.09)));
          Q[k] -= Math.sign(Q[k]) * 0.008 * cinch;
          Q[k + 1] -= 0.012 * sstep(0.9, 0.74, Q[k + 1]);
        },
      },
    );
    // Rolled woven rug / canvas bale lashed along the upper flank with softly closed folded fabric ends.
    const rug = rugs[s > 0 ? 0 : 1],
      rugCoat = (col, x, y, z) => {
        const stripe = Math.sin(z * 55) > 0.65 ? 0.72 : 1,
          tie = Math.abs(z + 0.1) < 0.012 || Math.abs(z - 0.09) < 0.012 ? 1 : 0;
        for (let i = 0; i < 3; i++) col[i] = lerp(rug[i] * stripe, ROPE[i], tie);
        col[3] = lerp(0.8, 0.55, tie);
      };
    tube(
      b,
      [
        [1.015, -0.225, 0, 0, 0, 0],
        [1.015, -0.205, 0.04, 0.038, 0.038, 0, 2.1],
        [1.018, -0.15, 0.056, 0.054, 0.054, 0, 2.15],
        [1.02, 0.0, 0.058, 0.056, 0.056, 0, 2.15],
        [1.02, 0.14, 0.055, 0.053, 0.053, 0, 2.15],
        [1.018, 0.195, 0.038, 0.036, 0.036, 0, 2.1],
        [1.018, 0.215, 0, 0, 0, 0],
      ],
      {
        x: s * 0.238,
        side: s,
        chain: [BONE.chest],
        around: rollSeg,
        sub: [1, 1, 2][q],
        coat: rugCoat,
        warp: (Q, k) => {
          const cinch = Math.max(sstep(0.022, 0.004, Math.abs(Q[k + 2] + 0.1)), sstep(0.022, 0.004, Math.abs(Q[k + 2] - 0.09)));
          Q[k] -= Math.sign(Q[k]) * 0.005 * cinch;
          Q[k + 1] -= 0.004 * cinch;
        },
      },
    );
  }
}

export { camelPack };
