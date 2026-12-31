/**
 * What clothes are sold from: a rail on feet or along a wall, with room under it for what hangs there, and a figure that wears them in the window. Each stands at its joint, x along it.
 *
 * ```js
 * import { clothesRail, dressForm } from 'roamwright/geometry/props/clothes-parts.js';
 * import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';
 *
 * const { hung } = clothesRail(into, { wide: 1.6 });
 * for (const side of hung) shelfGoods(into, { at: side.at, fits: side, goods: 'hung' });
 * dressForm(into, { coat: 0x7a2a3a });
 * ```
 *
 * @level part
 * @need a rail of clothes, a mannequin in a shop's window
 * @module
 */
import { uniformSpline } from '../../math/plane/curve.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turned } from './turned.js';

/** A rail clothes hang from. Joints: `hung`, the floor of the room under it that they fill, seen from its front; `top`, where it has a shelf. */
export const clothesRail = definePart(
  'clothesRail',
  {
    wide: [1.5, 0.4, 8, 'm'],
    high: [1.5, 0.8, 2.2, 'm'],
    deep: [0.5, 0.2, 1, 'm'],
    foot: [0.34, 0.1, 1.4, 'm'], // how high the lowest hem is over the floor
    wall: [false], // on brackets from a wall behind it, and not on feet
    shelf: [false],
    color: [0x26282a],
  },
  (into, own) => {
    const { wide, high, deep, foot, wall, shelf, color, detail } = own,
      x = wide / 2,
      z = wall ? deep / 2 : 0;
    within(into, 'polished', own, builder => {
      const { tube, casing } = metalBench(builder, own, color),
        thick = 0.028;
      tube([[-x, high, z], [x, high, z]], { thick }); // prettier-ignore
      for (const s of [-1, 1]) {
        if (wall)
          tube([[s * (x - 0.05), high, z], [s * (x - 0.05), high, 0]], { thick }); // prettier-ignore
        else {
          tube([[s * (x - 0.02), 0.03, 0], [s * (x - 0.02), high, 0]], { thick }); // prettier-ignore
          casing([s * (x - 0.02) - 0.02, 0, -deep / 2], [s * (x - 0.02) + 0.02, 0.03, deep / 2]);
        }
      }
      if (shelf) casing([-x, high + 0.12, z - deep / 2], [x, high + 0.145, z + deep / 2]);
      if (!detail) {
        const many = Math.floor(wide / 0.16);
        for (let i = 0; i < many; i++) tube([[(i + 0.5) * (wide / many) - x, high - 0.06, z], [(i + 0.5) * (wide / many) - x, high + 0.02, z]], { thick: 0.004 }); // prettier-ignore
      }
    });
    return {
      hung: [standAt(own, [0, foot, z], wide - 0.1, deep, { high: high - foot - 0.03 })],
      top: standAt(own, [0, high + 0.145, z], wide, deep),
    };
  },
);

// The same profile with a point more between each two, on the smooth line through them all.
const rounded = rows =>
  rows.flatMap((row, i) => {
    const next = rows[i + 1];
    if (!next) return [row];
    const [before, after] = [rows[i - 1] ?? row, rows[i + 2] ?? next];
    return [row, [0, 1].map(k => uniformSpline(before[k], row[k], next[k], after[k], 0.5))];
  });

/** A figure without a face on a foot of glass, a coat on it or a dress. Joint: `head`. */
export const dressForm = definePart(
  'dressForm',
  {
    high: [1.78, 0.6, 2.4, 'm'],
    skin: [0xe8e4dc],
    coat: [0x2f3f55],
    skirt: [null], // its colour from the hip down, where that is another
    legs: [null], // of trousers down to the foot; null for bare ones
    hem: [0.46, 0.05, 0.8], // how far down what it wears goes, a share of its height over the floor
    base: [0x9aa3a6],
  },
  (into, own) => {
    const { high, skin, coat, skirt, legs, hem, base, detail } = own,
      sides = [22, 12, 8][detail] ?? 8,
      body = (stuff, color, rows, at = [0, 0, 0], flat = 0.62) =>
        within(into, stuff, own, builder =>
          turned(
            builder,
            (detail ? rows : rounded(rows)).map(([r, y]) => [r * high, y * high, 1]),
            { sides, at, flat },
            C(color),
          ),
        );
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, base);
      casing([-0.17, 0, -0.17], [0.17, 0.012, 0.17]);
      tube([[0, 0.01, 0], [0, hem * high + 0.05, 0]], { thick: 0.022 }); // prettier-ignore
    });
    const limb = legs === null ? [[0.016, 0.02], [0.02, 0.06], [0.031, 0.22], [0.026, 0.28], [0.045, 0.46], [0.045, 0.5]] : [[0.036, 0.03], [0.037, 0.06], [0.041, 0.27], [0.046, 0.41], [0.042, 0.46], [0.042, 0.5]]; // prettier-ignore
    for (const s of [-1, 1]) body('cloth', legs ?? skin, limb, [s * 0.05 * high, 0, 0], 1); // prettier-ignore
    const waist = 0.6;
    body('cloth', skirt ?? coat, [[0.105, hem], [0.1, 0.52], [0.082, waist]]); // prettier-ignore
    body('cloth', coat, [[0.084, waist - 0.005], [0.098, 0.7], [0.112, 0.78], [0.098, 0.815], [0.03, 0.84]]); // prettier-ignore
    for (const s of [-1, 1])
      within(into, 'cloth', own, builder => {
        const { tube } = metalBench(builder, { ...own, detail: Math.max(1, detail) }, coat),
          { tube: hand } = metalBench(builder, { ...own, detail: Math.max(1, detail) }, skin),
          at = (x, y, z) => [s * x * high, y * high, z * high];
        tube([at(0.105, 0.785, 0), at(0.128, 0.63, -0.008), at(0.13, 0.52, 0.03)], { thick: 0.05 * high, bend: 0.03 });
        hand([at(0.13, 0.525, 0.028), at(0.128, 0.455, 0.045)], { thick: 0.026 * high });
      });
    body('cloth', skin, [[0.026, 0.83], [0.024, 0.865], [0.04, 0.9], [0.046, 0.94], [0.036, 0.985], [0.004, 1]], [0, 0, 0.01], 1.15); // prettier-ignore
    return { head: standAt(own, [0, high, 0]) };
  },
);
