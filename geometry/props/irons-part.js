/**
 * Irons nobody wears: two cuffs and the chain between them, where they were struck off and thrown down. For those on a body see `shackles`
 * (geometry/people/shackles.js), for a chain by itself `linkedChain` (geometry/shapes/chain-links.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { looseIrons } from 'roamwright/geometry/props/irons-part.js';
 *
 * looseIrons(new GeometryBuilder(), { open: 0.9 }); // leg irons as they fell; { cuff: 0.066, links: 5 } for a wrist's
 * ```
 *
 * @level part
 * @need cast-off shackles, leg irons on the floor of a cell or a slave pen
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { chainAlong, linkShape } from '../shapes/chain-links.js';
import { standAt, within } from './craft.js';
import { bentRod } from './turned.js';

/** Two cuffs lying flat, x from one to the other, with their chain slack on the ground between them. Joint: `foot`. */
export const looseIrons = definePart(
  'looseIrons',
  {
    cuff: [0.1, 0.03, 1, 'm'], // across one
    thick: [0.012, 0.002, 0.1, 'm'], // its iron; twice as high as thick
    apart: [0.48, 0.05, 4, 'm'], // from the middle of the one to the middle of the other
    links: [9, 2, 80],
    slack: [0.35, 0, 2], // how much longer the chain is than its way
    open: [0.5, 0, 3, 'radians'], // how far each hangs open on its hinge
    iron: [0x3a3836],
    rust: [0x5a3322],
  },
  (into, own) => {
    const { cuff, thick, apart, links, slack, open, detail, seed } = own,
      chance = mulberry32(seed),
      iron = C(own.iron),
      rust = C(own.rust),
      radius = cuff / 2,
      y = thick;
    within(into, 'iron', own, builder => {
      for (const side of [-1, 1]) {
        // two halves on a hinge at the outer side; the inner one, the chain's, stays, the other has swung out
        const middle = (side * apart) / 2,
          hinge = [middle, y, radius],
          steps = detail ? 4 : 8,
          half = (way, swing) =>
            Array.from({ length: steps + 1 }, (_, i) => {
              const angle = (i / steps) * (TAU / 2),
                [x, z] = [way * Math.sin(angle) * radius, radius * Math.cos(angle) - radius],
                [c, s] = [Math.cos(swing), Math.sin(swing)];
              return [hinge[0] + x * c + z * s, y, hinge[2] + z * c - x * s];
            }),
          tint = iron.map((v, k) => v + (rust[k] - v) * chance() * 0.6);
        bentRod(builder, half(-side, 0), { thick, wide: thick * 2, across: [0, 1, 0], sides: 4 }, tint);
        bentRod(builder, half(side, side * open * (0.4 + 0.8 * chance())), { thick, wide: thick * 2, across: [0, 1, 0], sides: 4 }, tint);
        bentRod(builder, [[hinge[0], 0, hinge[2]], [hinge[0], y * 2.4, hinge[2]]], { thick: thick * 1.5, sides: 5 }, iron); // prettier-ignore
      }
      const from = -apart / 2 + radius,
        to = apart / 2 - radius,
        bow = Math.sqrt(slack * 0.6) * (to - from) * 0.42,
        turns = 14,
        line = Array.from({ length: turns + 1 }, (_, i) => {
          const share = i / turns;
          return [from + (to - from) * share, thick * 0.8, bow * Math.sin(share * TAU) * Math.sin(share * Math.PI)];
        }),
        wide = Math.min(thick * 1.1, (to - from) / links / 2),
        shape = linkShape(0.26),
        pitch = ((to - from) * (1 + slack * 0.6)) / links;
      for (const place of chainAlong(line, { pitch, wide, thick: wide })) builder.add(shape, iron, place);
      shape.dispose();
    });
    return { foot: standAt(own, [0, 0, 0], apart + cuff, cuff) };
  },
);
