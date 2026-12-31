/**
 * A space frame: rods in two layers with a ball where they meet, that carries a wide roof over a hall, a station or a showroom and is left to be seen.
 * It hangs under its joint, long along x.
 *
 * ```js
 * import { spaceFrame } from 'roamwright/geometry/props/space-frame.js';
 *
 * spaceFrame(into, { long: 25, wide: 9, bay: 2.3, high: 1.1, color: 0xe0ae1c });
 * ```
 *
 * @level part
 * @need a space frame of rods and ball joints under a wide roof
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';

const ROD = { ease: 0, step: Infinity, end: 1 };

/** The frame. Its joint is the middle of its upper layer. Joint: `under`, the middle of its lower one. */
export const spaceFrame = definePart(
  'spaceFrame',
  {
    long: [12, 1, 200, 'm'],
    wide: [8, 1, 100, 'm'],
    high: [1, 0.2, 5, 'm'], // from one layer to the other
    bay: [2.2, 0.5, 8, 'm'], // from ball to ball, as near as its length and breadth allow
    rod: [0.06, 0.01, 0.4, 'm'],
    ball: [0.13, 0, 0.6, 'm'], // across; 0 for none
    color: [0xc9ccce],
    joint: [null], // the colour of the balls; null, as the rods
  },
  (into, own) => {
    const { long, wide, high, bay, rod, ball, color, joint, detail } = own,
      [across, down] = [long, wide].map(size => Math.max(1, Math.round(size / bay))),
      at = (i, j, y) => [(i / across - 0.5) * (long - ball), y, (j / down - 0.5) * (wide - ball)],
      upper = (i, j) => at(i, j, -ball / 2),
      lower = (i, j) => at(i + 0.5, j + 0.5, -high + ball / 2);
    within(into, 'iron', own, builder => {
      const paint = C(color),
        bar = (from, to) => timber(builder, from, to, { wide: rod, thick: rod, ...ROD }, paint),
        balls = [];
      for (let i = 0; i <= across; i++)
        for (let j = 0; j <= down; j++) {
          balls.push(upper(i, j));
          if (i < across) bar(upper(i, j), upper(i + 1, j));
          if (j < down) bar(upper(i, j), upper(i, j + 1));
          if (i === across || j === down) continue;
          balls.push(lower(i, j));
          if (i < across - 1) bar(lower(i, j), lower(i + 1, j));
          if (j < down - 1) bar(lower(i, j), lower(i, j + 1));
          for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) bar(lower(i, j), upper(i + u, j + v)); // prettier-ignore
        }
      if (!ball || detail > 1) return;
      const own = C(joint ?? color);
      for (const [x, y, z] of balls)
        timber(builder, [x, y - ball / 2, z], [x, y + ball / 2, z], { wide: ball, thick: ball, ...ROD, ease: ball * 0.29 }, own);
    });
    return { under: standAt(own, [0, -high, 0], long, wide) };
  },
);
