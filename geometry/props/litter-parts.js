/**
 * What falls in a wood and stays: splinters and torn twigs, needles, bark. It lies on the ground however that rises, thicker towards a place if
 * told, and leaves free what is to stay bare. For stones on the ground there are `stones`, for leaves the wind drives `createBlownLeaves`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { woodLitter } from 'roamwright/geometry/props/litter-parts.js';
 *
 * const into = new GeometryBuilder(), groundAt = (x, z) => 0.2 * Math.sin(x) * Math.cos(z);
 * woodLitter(into, { groundAt, wide: 30, deep: 20, count: 300, long: [0.2, 1.4], sprays: 4 }); // splinters
 * woodLitter(into, { groundAt, wide: 12, deep: 12, count: 1500, long: [0.09, 0.2], thick: 0.012, colors: [0x806545, 0x4d392e], seed: 2 }); // needles
 * ```
 *
 * @level part
 * @need splinters, torn twigs or dry needles on the ground of a wood, under a felled tree, about a chopping block
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { writeShared } from './shared-corners.js';

const FLAT = 0.03; // metres: what is thinner lies as a sliver, seen from above alone

/** The litter, spread over a rectangle about its joint. No joints. */
export const woodLitter = definePart(
  'woodLitter',
  {
    wide: [10, 0.1, 400, 'm'],
    deep: [10, 0.1, 400, 'm'],
    count: [200, 1, 40000],
    long: [[0.2, 1.2]], // the shortest and the longest, metres
    thick: [0.05, 0.002, 1, 'm'],
    sprays: [0, 0, 20], // twigs at the end of each
    middle: [0.5, 0.1, 6], // how they are spread: 0.5 evenly, over it more of them towards the middle
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame it is built in. Level if not said
    keeps: [null], // `(x, z) => 1`, 0 where none is to lie
    colors: [[0x52412d, 0x4b3a29, 0x98836b]], // by turns
    mottled: [0.26, 0, 0.8],
  },
  (into, own) => {
    const { at, wide, deep, long, thick, sprays, middle, groundAt, keeps, colors, mottled, detail, seed } = own,
      count = Math.ceil(own.count / (1 + detail)),
      chance = mulberry32(seed),
      [ox, oy, oz] = at ? at.elements.slice(12, 15) : [0, 0, 0],
      high = (x, z) => (groundAt ? groundAt(ox + x, oz + z) - oy : 0),
      off = () => {
        const share = chance() * 2 - 1;
        return (Math.sign(share) * Math.abs(share) ** (middle * 2)) / 2;
      };
    within(into, 'wood', own, builder => {
      const sliver = ([x0, y0, z0], [x1, y1, z1], breadth, color) => {
        const run = Math.hypot(x1 - x0, z1 - z0) || 1,
          [sx, sz] = [((z1 - z0) / run) * (breadth / 2), (-(x1 - x0) / run) * (breadth / 2)],
          ridge = breadth < FLAT ? 0 : breadth * 0.7,
          corners = [
            [x0 + sx, y0, z0 + sz, sx / breadth, 0.8, sz / breadth, 0.8],
            [x0 - sx, y0, z0 - sz, -sx / breadth, 0.8, -sz / breadth, 0.9],
            [x1 + sx * 0.4, y1, z1 + sz * 0.4, sx / breadth, 0.8, sz / breadth, 1],
            [x1 - sx * 0.4, y1, z1 - sz * 0.4, -sx / breadth, 0.8, -sz / breadth, 1.05],
          ];
        if (!ridge) return writeShared(builder, corners, [0, 1, 3, 0, 3, 2], color);
        corners.push([x0, y0 + ridge, z0, 0, 1, 0, 1.1], [x1, y1 + ridge * 0.5, z1, 0, 1, 0, 1.15]);
        writeShared(builder, corners, [0, 4, 5, 0, 5, 2, 4, 1, 3, 4, 3, 5, 0, 1, 4, 3, 2, 5], color);
      };
      for (let i = 0; i < count; i++) {
        const [x, z] = [off() * wide, off() * deep],
          way = chance() * TAU,
          reach = lerp(...long, chance()),
          [u, v] = [x + Math.sin(way) * reach, z + Math.cos(way) * reach],
          kept = keeps ? keeps(ox + x, oz + z) : 1,
          color = C(colors[i % colors.length], mottled, chance);
        if (chance() >= kept) continue;
        const end = [u, high(u, v) + thick * 0.35, v];
        sliver([x, high(x, z) + 0.006, z], end, thick * lerp(0.6, 1.2, chance()), color);
        for (let j = 0; j < (detail ? 0 : sprays); j++) {
          const turn = way + (j / sprays - 0.4) * 2.6,
            far = reach * lerp(0.2, 0.5, chance()),
            [p, q] = [u + Math.sin(turn) * far, v + Math.cos(turn) * far];
          sliver(end, [p, high(p, q) + 0.01, q], Math.min(thick * 0.4, FLAT * 0.9), color);
        }
      }
    });
    return {};
  },
);
