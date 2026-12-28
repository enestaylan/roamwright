/**
 * A cliff split from top to bottom by long fissures, one side of a cleft or a gully: two of them, face to face, make its walls. A crag that lies in beds is
 * `crag` (geometry/props/crag-part.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { splitCrag } from 'roamwright/geometry/rooms/split-crag-part.js';
 *
 * splitCrag(new GeometryBuilder(), { wide: 18, high: 8, cracks: 10, cut: 1.2 });
 * ```
 *
 * @level part
 * @need the walls of a cleft, a cliff with deep cracks
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { carvedOutcrop } from '../land/carved-outcrop.js';
import { standAt, underOf, withinRock } from '../props/craft.js';

/**
 * A cliff with vertical fissures in its face, toward +z. The foot follows the ground even on a steep slope.
 * Joint: `foot`, in front of the middle of the face at ground level.
 */
export const splitCrag = definePart(
  'splitCrag',
  {
    wide: [18, 1, 400, 'm'],
    deep: [7, 1, 400, 'm'],
    high: [9, 1, 200, 'm'],
    cracks: [10, 0, 100],
    breadth: [0.018, 0.001, 0.5], // radius of a crack, as a share of half the cliff's width
    cut: [1, 0, 8, 'm'],
    stone: [0x807d76],
    columns: [140, 8, 512],
    rows: [52, 4, 256],
    groundAt: [null],
    random: [null], // a shared stream if several faces belong together
    noise: [null], // smooth noise (x, y, grain) in [0,1]
    grain: [null], // seed for the grain alone
  },
  (into, own) => {
    const { wide, deep, high, cracks, breadth, cut, columns, rows, seed, grain } = own,
      ground = underOf(own, into),
      noise = own.noise ?? createNoise(seed).vnoise,
      random = own.random ?? mulberry32(seed),
      spacing = 1.82 / Math.max(1, cracks),
      marks = Array.from({ length: cracks }, (_, i) => [
        -0.9 + i * spacing + (random() - 0.5) * Math.min(0.06, spacing * 0.5),
        (random() - 0.5) * 0.4,
        breadth,
        0.5 + random() * 0.4,
        -1,
        (random() - 0.5) * 0.3,
      ]);
    withinRock(into, own, builder =>
      carvedOutcrop(builder, {
        width: wide,
        depth: deep,
        height: high,
        columns,
        rows,
        ground,
        colour: C(own.stone),
        noise: (x, y) => noise(x, y, grain ?? seed),
        reliefs: [{ x: 0, y: high / 2, width: wide / 2, height: high * 0.55, depth: cut, marks }],
      }),
    );
    return { foot: standAt(own, [0, ground(0, deep / 2), deep / 2], wide, deep) };
  },
);
