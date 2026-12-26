/**
 * What is told by its lines alone: roots, withies or boughs that have grown or were bent into a shape of one's own; and fine strands slung from
 * place to place, spiders' threads, gossamer, blown fleece.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bentLimbs, slungThreads } from 'roamwright/geometry/props/line-parts.js';
 *
 * bentLimbs(new GeometryBuilder(), { limbs: [{ points: [[0, 0, 0], [0.1, 0.9, 0], [0.6, 1.4, 0]], thick: 0.12 }], bark: 0x382b22 });
 * slungThreads(new GeometryBuilder(), { points: [[0, 2, 0], [3, 2.4, 1], [6, 2.1, 0]], strands: 3 });
 * ```
 *
 * @level part
 * @need roots, boughs or withies in a shape of my own; threads or webs slung between branches
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { limb } from './limb.js';

/** Limbs along lines. No joints. */
export const bentLimbs = definePart(
  'bentLimbs',
  {
    limbs: [[]], // `{ points: [[x, y, z], ...], thick, tip }` each: metres across at its foot, and at its tip a share of that
    thick: [0.1, 0.004, 6, 'm'], // where one does not say
    tip: [0.4, 0, 2],
    bark: [0x56422e],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const chance = mulberry32(own.seed),
      bark = C(own.bark);
    within(into, 'wood', own, builder => {
      for (const { points, thick = own.thick, tip = own.tip } of own.limbs) {
        const tone = 1 + (chance() - 0.5) * 2 * own.vary;
        limb(builder, points, { thick, tip, sides: [7, 5, 3][own.detail], chance }, bark.map(value => value * tone)); // prettier-ignore
      }
    });
    return {};
  },
);

/** Strands from each place to the next, each hanging a little lower than the one before, and rungs between them, as in an old web. No joints. */
export const slungThreads = definePart(
  'slungThreads',
  {
    points: [[[0, 1.8, 0], [2, 1.8, 0]]], // prettier-ignore
    strands: [3, 1, 60], // between two of them
    sag: [0.2, 0, 10, 'm'], // how far the first hangs in its middle
    falls: [0.16, 0, 5, 'm'], // how much farther each next one does
    steps: [2, 2, 60], // straight pieces in each: more for one that hangs deep and is seen from near
    rungs: [0, 0, 60], // threads that tie each strand to the one under it
    thick: [0.01, 0.001, 0.5, 'm'],
    thread: [0xccccb8],
    vary: [0.08, 0, 1],
  },
  (into, own) => {
    const { points, strands, sag, falls, steps, rungs, thick, vary } = own,
      chance = mulberry32(own.seed),
      color = C(own.thread),
      parts = own.detail ? 2 : steps;
    within(into, 'iron', own, builder => {
      const thread = line => limb(builder, line, { thick, tip: 1, sides: 3, chance }, color.map(value => value * (1 + (chance() - 0.5) * 2 * vary))); // prettier-ignore
      for (let i = 1; i < points.length; i++) {
        const [from, to] = [points[i - 1], points[i]],
          lows = Array.from({ length: strands }, (_, j) => (sag + j * falls) * (1 + (chance() - 0.5) * 2 * vary)),
          at = (low, share) => from.map((value, k) => lerp(value, to[k], share) - (k === 1 ? low * 4 * share * (1 - share) : 0));
        for (const low of lows) thread(Array.from({ length: parts + 1 }, (_, n) => at(low, n / parts)));
        for (let r = 0; r < (own.detail ? 0 : rungs); r++)
          for (let j = 1; j < strands; j++) {
            const share = (r + 0.3 + 0.4 * chance()) / rungs;
            thread([at(lows[j - 1], share), at(lows[j], share + 0.06 * (chance() - 0.5))]);
          }
      }
    });
    return {};
  },
);
