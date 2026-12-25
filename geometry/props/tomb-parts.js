/**
 * What a burial chamber is furnished with: a coffin hollowed out of stone, open or with its lid on, or pushed aside.
 *
 * ```js
 * import { stoneCoffin } from 'roamwright/geometry/props/tomb-parts.js';
 *
 * stoneCoffin(into, { long: 2.2, lid: 0.16, aside: 0.7, turned: 0.4 }); // opened
 * ```
 *
 * @level part
 * @need a coffin or a tomb of stone, open or shut
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { flatPiece } from './timber.js';

/**
 * A coffin of stone on a foot: four walls round a hollow, its long side along z. Joints: `rim`, the top of its walls, `inside`, the floor of its
 * hollow, and `lid`, the top of that where it has one.
 */
export const stoneCoffin = definePart(
  'stoneCoffin',
  {
    wide: [1.1, 0.3, 6, 'm'],
    long: [2.3, 0.5, 10, 'm'],
    high: [0.8, 0.1, 4, 'm'], // to the rim
    thick: [0.18, 0.02, 1, 'm'], // of its walls
    foot: [0.16, 0, 1, 'm'], // the height of the slab it stands on, and `spread` how far that reaches past the walls
    spread: [0.05, 0, 1, 'm'],
    ease: [0.012, 0, 0.2, 'm'], // how worn its edges are
    lid: [0, 0, 1, 'm'], // how thick; 0 for none
    aside: [0, -6, 6, 'm'], // how far the lid has been pushed to its side, and by how much it is `turned`
    turned: [0, -3.2, 3.2, 'radians'],
    stone: [0x7c776e],
  },
  (into, own) => {
    const { wide, long, high, thick, foot, spread, lid, aside, turned, stone, detail } = own,
      ease = detail ? 0 : own.ease,
      halfWide = wide / 2,
      halfLong = long / 2;
    within(into, 'stone', own, builder => {
      const slab = (x0, x1, z0, z1, low, top, tone = 1) =>
          flatPiece(
            builder,
            [
              [x0, z1],
              [x1, z1],
              [x1, z0],
              [x0, z0],
            ],
            { low, high: top, ease },
            C(stone).map(v => v * tone),
          ),
        inner = halfWide - thick,
        floor = foot || Math.min(0.1, high * 0.2);
      slab(-halfWide - spread, halfWide + spread, -halfLong - spread, halfLong + spread, 0, floor, 0.94);
      for (const s of [-1, 1]) {
        slab(...(s < 0 ? [-halfWide, -inner] : [inner, halfWide]), -halfLong, halfLong, floor, high, 1 + s * 0.02);
        slab(-inner, inner, ...(s < 0 ? [-halfLong, -halfLong + thick] : [halfLong - thick, halfLong]), floor, high, 0.98);
      }
      if (lid) {
        const [c, s] = [Math.cos(turned), Math.sin(turned)],
          reach = [halfWide + spread, halfLong + spread];
        flatPiece(
          builder,
          [
            [-1, 1],
            [1, 1],
            [1, -1],
            [-1, -1],
          ].map(([x, z]) => [aside + x * reach[0] * c + z * reach[1] * s, z * reach[1] * c - x * reach[0] * s]),
          { low: high, high: high + lid, ease },
          C(stone).map(v => v * 1.05),
        );
      }
    });
    return {
      rim: standAt(own, [0, high, 0], wide, long),
      inside: standAt(own, [0, foot, 0], wide - 2 * thick, long - 2 * thick, { high: high - foot }),
      ...(lid && { lid: standAt(own, [aside, high + lid, 0], wide, long, { turn: turned }) }),
    };
  },
);
