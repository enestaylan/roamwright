/**
 * Bark that peels: long pale fibres that hang in loops and rags from the lower bole of a tree, as on a cedar, a melaleuca or an old birch.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hungBark } from 'roamwright/geometry/plants/hung-bark.js';
 *
 * hungBark(new GeometryBuilder(), { high: 1.4, girth: 0.22, strips: 9 });
 * ```
 *
 * @level part
 * @need fibres or rags of bark hanging from a tree
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, stick } from '../builder/primitives.js';
import { within } from '../props/craft.js';

/** The strips about one bole, its foot on the joint. No joints. */
export const hungBark = definePart(
  'hungBark',
  {
    high: [1.4, 0.05, 30, 'm'], // where they still hold to it
    girth: [0.22, 0.01, 10, 'm'], // how far from its middle that is, about
    long: [1.2, 0.02, 30, 'm'], // how far the longest hangs down
    strips: [7, 1, 200],
    thick: [0.016, 0.001, 0.5, 'm'],
    loose: [0.5, 0, 3], // how far the ends stand off the bole, beside its girth
    bark: [0xd7d1bc],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { high, girth, long, strips, thick, loose, bark, vary, detail, seed } = own,
      chance = mulberry32(seed),
      joints = detail > 1 ? 1 : 3;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < strips; i++) {
        const turn = (TAU * (i + 0.4 * chance())) / strips,
          from = high * (0.8 + 0.2 * chance()),
          falls = long * (0.45 + 0.55 * chance()),
          out = girth * loose * (0.5 + chance()),
          tone = C(bark, vary, chance),
          point = share => {
            const away = girth + out * Math.sin(share * Math.PI * 0.75);
            return [away * Math.cos(turn + share * 0.3), Math.max(0.03, from - falls * share), away * Math.sin(turn + share * 0.3)];
          };
        let last = point(0);
        for (let k = 1; k <= joints; k++) {
          const next = point(k / joints);
          stick(builder, last, next, thick * (1.2 - (0.6 * k) / joints), tone);
          last = next;
        }
      }
    });
    return {};
  },
);
