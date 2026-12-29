/**
 * Shade before a café or in a garden, that stands by itself: a round pavilion of iron under a pointed cloth with a scalloped hem, and a sail of taut cloth between masts, high at two corners and low
 * at the other two.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { roundPavilion, shadeSail } from 'roamwright/geometry/props/shade-parts.js';
 *
 * roundPavilion(new GeometryBuilder(), { wide: 3.6, color: 0x1d7a68 });
 * shadeSail(new GeometryBuilder(), { wide: 5, deep: 5, color: 0xf0ede4 }); // one of a row
 * ```
 *
 * @level part
 * @need a garden pavilion over tables, a shade sail over a terrace
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet, threads } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

/** The pavilion, its joint on the ground under its middle. Joint: `top`, under its point, for a lamp. */
export const roundPavilion = definePart(
  'roundPavilion',
  {
    wide: [3.4, 1.4, 14, 'm'],
    high: [2.3, 1.8, 6, 'm'], // of its hem
    rise: [1.1, 0.2, 5, 'm'], // from there to its point
    posts: [8, 4, 24],
    hem: [0.22, 0, 1, 'm'], // how far its scallops hang
    color: [0x1d7a68],
    frame: [0x26292a],
  },
  (into, own) => {
    const { wide, high, rise, posts, hem, color, frame, detail } = own,
      round = wide / 2,
      sides = posts * (detail ? 1 : 3),
      hue = C(color),
      // drawn in a hollow line from its hem up to its point, as cloth hangs from one
      up = share => high + rise * (0.45 * share + 0.55 * share ** 2.4),
      place = (u, v, out = 0) => [Math.sin(u * TAU) * (round * v + out), 0, Math.cos(u * TAU) * (round * v + out)];
    within(into, 'cloth', own, builder => {
      const around = threads(sides);
      clothSheet(builder, {
        across: around,
        down: threads(detail ? 3 : 7),
        at: (u, v) => {
          const [x, , z] = place(u, Math.max(0.004, v));
          return [x, up(1 - v), z];
        },
        color: u => (Math.floor(u * posts) % 2 ? hue : dim(hue, 0.9)),
      });
      if (hem && detail < 2)
        clothSheet(builder, {
          across: threads(posts * 6),
          down: [0, 0.5, 1],
          at: (u, v) => {
            const [x, , z] = place(u, 1, 0.012),
              wave = Math.abs(Math.sin(u * posts * 1.5 * TAU));
            return [x, high - v * hem * (0.45 + 0.55 * wave), z];
          },
          color: () => dim(hue, 0.86),
        });
    });
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, frame);
      for (let i = 0; i < posts; i++) {
        const u = i / posts,
          at = (v, y) => {
            const [x, , z] = place(u, v);
            return [x, y, z];
          };
        tube([at(0.97, 0), at(0.97, high - 0.45), at(0.985, high - 0.03)], { thick: 0.034 }); // prettier-ignore
        if (detail < 2) tube([at(0.97, high - 0.03), at(0.55, up(0.45) - 0.03), at(0.02, high + rise - 0.03)], { thick: 0.022 }); // prettier-ignore
      }
      if (detail < 2) tube(Array.from({ length: posts * 2 }, (_, i) => { const [x, , z] = place(i / posts / 2, 0.975); return [x, high - 0.04, z]; }), { thick: 0.026, closed: true }); // prettier-ignore
    });
    return { top: standAt(own, [0, high + rise - 0.1, 0]) };
  },
);

/** The sail, its joint on the ground under its middle. Joints: `corners`, where it is tied: to the left behind, to the right behind, to the right before, to the left before. */
export const shadeSail = definePart(
  'shadeSail',
  {
    wide: [5, 1, 30, 'm'],
    deep: [5, 1, 30, 'm'],
    high: [4.2, 1.8, 20, 'm'], // of its two upper corners
    low: [2.8, 1.5, 20, 'm'], // and of the two others
    hollow: [0.12, 0, 0.4], // how far its edges are drawn in, as a share of their length
    masts: [true],
    girders: [false], // broad beams of steel in place of round masts
    founded: [0.3, 0, 4, 'm'],
    color: [0xf0ede4],
    metal: [0x3a3f42],
  },
  (into, own) => {
    const { wide, deep, high, low, hollow, masts, girders, founded, color, metal, detail } = own,
      ties = [[-1, -1, high], [1, -1, low], [1, 1, high], [-1, 1, low]].map(([u, w, y]) => [(u * wide) / 2, y, (w * deep) / 2]), // prettier-ignore
      hue = C(color),
      bow = share => 4 * share * (1 - share); // 0 at both ends, 1 in the middle
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: threads(detail ? 4 : 10),
        down: threads(detail ? 4 : 10),
        at: (u, v) => {
          const [a, b, c, d] = ties,
            y = a[1] * (1 - u) * (1 - v) + b[1] * u * (1 - v) + c[1] * u * v + d[1] * (1 - u) * v;
          return [(u - 0.5) * wide * (1 - 2 * hollow * bow(v)) * 0.94, y, (v - 0.5) * deep * (1 - 2 * hollow * bow(u)) * 0.94];
        },
        color: () => hue,
      }),
    );
    if (masts)
      within(into, 'iron', own, builder => {
        const { tube, plate } = metalBench(builder, own, metal);
        for (const [x, y, z] of ties) {
          if (girders)
            // two flanges and the web between them
            for (const [off, broad, deepness] of [[-0.14, 0.26, 0.02], [0.14, 0.26, 0.02], [0, 0.016, 0.26]]) plate([x, -founded, z + off], [x, y + 0.45, z + off], broad, deepness, { across: [1, 0, 0] }); // prettier-ignore
          else tube([[x, -founded, z], [x, y + 0.25, z]], { thick: 0.11 }); // prettier-ignore
          if (detail < 2) tube([[x, y, z], [x * 0.93, y, z * 0.93]], { thick: 0.02 }); // prettier-ignore
        }
      });
    return { corners: ties.map(tie => standAt(own, tie)) };
  },
);
