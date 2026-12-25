/**
 * The mound over a grave: earth thrown up long and low along x, the head to +x, with joints for what is set up at the head and the foot.
 *
 * ```js
 * const { head } = graveMound(into, { long: 2, wide: 0.9, earth: 0x5d4a35 });
 * ```
 *
 * @level part
 * @need a grave or a barrow of my own shape
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { ringed } from './limb.js';

/** Earth thrown up over the dead. Joints: `head` and `foot`, the ground at its ends; `top`; `back`, all of it, for what is strewn over it. */
export const graveMound = definePart(
  'graveMound',
  {
    long: [2, 0.1, 60, 'm'],
    wide: [0.95, 0.1, 40, 'm'],
    high: [0.34, 0.02, 15, 'm'],
    lumps: [0.12, 0, 0.6], // how uneven it is, a share of its height
    sunk: [0.12, 0, 2, 'm'], // how far its edge goes into the ground
    earth: [0x5d4a35],
  },
  (into, own) => {
    const { long, wide, high, lumps, sunk, earth, detail, seed } = own,
      chance = mulberry32(seed),
      phases = Array.from({ length: 4 }, () => chance() * TAU),
      columns = [28, 18, 10][detail],
      // from its edge in the ground to its crown: `[share of its breadth, share of its height]`
      rows = [[1.12, 0], [1, 0.02], [0.86, 0.3], [0.66, 0.66], [0.42, 0.9], [0.2, 0.99], [0, 1]].filter((_, i) => detail < 2 || i % 2 === 0), // prettier-ignore
      rough = (a, t) =>
        Math.sin(a * 2 + phases[0]) * 0.4 + Math.sin(a * 5 + phases[1] + t * 4) * 0.35 + Math.sin(a * 9 + phases[2] - t * 7) * 0.25;
    within(into, 'clay', own, builder =>
      ringed(
        builder,
        rows.map(([out, up], r) =>
          Array.from({ length: columns }, (_, k) => {
            const a = (k / columns) * TAU,
              [sin, cos] = [Math.sin(a), Math.cos(a)],
              bump = rough(a, out) * lumps,
              reach = out * (1 + bump * 0.5);
            return [
              (Math.sign(cos) * Math.abs(cos) ** 0.75 * reach * long) / 2,
              r === 0 ? -sunk : up * high * (1 + bump * (out > 0.1 ? 1 : 0)),
              -(Math.sign(sin) * Math.abs(sin) ** 0.75 * reach * wide) / 2,
              0.78 + 0.26 * up + bump * 0.6,
            ];
          }),
        ),
        C(earth),
      ),
    );
    return {
      head: standAt(own, [long * 0.56, 0, 0], wide * 0.5, 0.3, { turn: Math.PI / 2 }),
      foot: standAt(own, [-long * 0.56, 0, 0], wide * 0.5, 0.3, { turn: -Math.PI / 2 }),
      top: standAt(own, [0, high, 0], long * 0.6, wide * 0.5),
      // its whole back, for what is strewn over it
      back: {
        ...standAt(own, [0, 0, 0], long, wide),
        rises: (x, z) => high * Math.sqrt(Math.max(0, 1 - (2 * Math.hypot(x / long, z / wide)) ** 2.4)) * 0.94,
      },
    };
  },
);
