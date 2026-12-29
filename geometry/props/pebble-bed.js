/**
 * A bed of loose stones on the ground, in a kerb or without: white pebbles along a wall, gravel round a post, a heap of coal.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { pebbleBed } from 'roamwright/geometry/props/pebble-bed.js';
 *
 * pebbleBed(new GeometryBuilder(), { wide: 6, deep: 0.8 });
 * ```
 *
 * @level part
 * @need a strip of pebbles, a bed of gravel or a heap of small stones
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

/** Its foot on the ground. Joint: `top`, the middle of the stones. */
export const pebbleBed = definePart(
  'pebbleBed',
  {
    wide: [2, 0.1, 40, 'm'],
    deep: [0.6, 0.1, 40, 'm'],
    high: [0.05, 0.01, 2, 'm'], // the stones over the ground, at its edges
    heap: [0, 0, 4, 'm'], // and how much higher in the middle
    stone: [0.09, 0.02, 1, 'm'], // through one of them; never less than 200 for the whole length
    kerb: [0.05, 0, 0.5, 'm'], // how broad its edging is; 0 for none
    rise: [0.03, 0, 0.6, 'm'], // the edging over the stones
    colors: [[0xe9e6dd, 0xdcd8cc, 0xf2f0ea, 0xc9c4b8]],
    edge: [0x9b968c],
  },
  (into, own) => {
    const { wide, deep, high, heap, stone, kerb, rise, colors, edge, detail, seed } = own,
      chance = mulberry32(seed),
      size = Math.max(stone, Math.max(wide, deep) / 200) * [1, 2.5, 8][detail],
      [across, down] = [wide, deep].map(length => Math.max(2, Math.round((length - kerb * 2) / size))),
      [inWide, inDeep] = [wide - kerb * 2, deep - kerb * 2],
      mound = (x, z) => heap * Math.max(0, 1 - Math.hypot((2 * x) / inWide, (2 * z) / inDeep) ** 1.4),
      round = Math.min(size * 0.3, high * 0.8);
    within(into, 'stone', own, builder => {
      // each stone a crown over four corners it shares with nobody, turned and pushed a little by chance; what lies between them is dark
      const bySheet = colors.map(() => ({ corners: [], triangles: [] }));
      for (let i = 0; i < across; i++)
        for (let j = 0; j < down; j++) {
          const { corners, triangles } = bySheet[Math.floor(chance() * colors.length)],
            [x, z] = [((i + 0.5) / across - 0.5) * inWide, ((j + 0.5) / down - 0.5) * inDeep],
            [halfX, halfZ] = [inWide / across / 2, inDeep / down / 2],
            y = high + mound(x, z),
            up = round * (0.7 + 0.5 * chance()),
            tone = 0.82 + 0.3 * chance(),
            [pushX, pushZ] = [(chance() - 0.5) * halfX * 0.7, (chance() - 0.5) * halfZ * 0.7],
            first = corners.length;
          corners.push([x + pushX, y, z + pushZ, 0, 1, 0, Math.min(1.1, tone)]);
          for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) // prettier-ignore
            corners.push([
              x + a * halfX,
              high + mound(x + a * halfX, z + b * halfZ) - up,
              z + b * halfZ,
              a * 0.57,
              0.59,
              b * 0.57,
              detail ? tone * 0.85 : 0.42,
            ]);
          for (let k = 0; k < 4; k++) triangles.push(first, first + 1 + k, first + 1 + ((k + 1) % 4));
        }
      bySheet.forEach(({ corners, triangles }, i) => triangles.length && writeShared(builder, corners, triangles, C(colors[i])));
      if (!kerb) return;
      const { casing } = metalBench(builder, own, edge),
        top = high + rise,
        [x, z] = [wide / 2, deep / 2];
      for (const side of [-1, 1]) {
        casing([-x, 0, Math.min(side * z, side * (z - kerb))], [x, top, Math.max(side * z, side * (z - kerb))], { ease: 0 });
        casing([Math.min(side * x, side * (x - kerb)), 0, -z + kerb], [Math.max(side * x, side * (x - kerb)), top, z - kerb], { ease: 0 });
      }
    });
    return { top: standAt(own, [0, high + heap, 0], inWide, inDeep) };
  },
);
