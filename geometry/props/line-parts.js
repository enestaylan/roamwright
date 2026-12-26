/**
 * What is told by its lines alone: roots, withies or boughs that have grown or were bent into a shape of one's own; and fine strands slung from
 * place to place, spiders' threads, gossamer, blown fleece; and a web of vines sagging from one tree to the next.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bentLimbs, slungThreads, vineWeb } from 'roamwright/geometry/props/line-parts.js';
 *
 * bentLimbs(new GeometryBuilder(), { limbs: [{ points: [[0, 0, 0], [0.1, 0.9, 0], [0.6, 1.4, 0]], thick: 0.12 }], bark: 0x382b22 });
 * vineWeb(new GeometryBuilder(), { from: [-3, 4.4, 0], to: [3, 3.8, 0], ropes: 9 });
 * slungThreads(new GeometryBuilder(), { points: [[0, 2, 0], [3, 2.4, 1], [6, 2.1, 0]], strands: 3 });
 * ```
 *
 * @level part
 * @need roots, boughs or withies in a shape of my own; threads or webs slung between branches; vines, creepers or lianas hung between two trees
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
    of: ['wood'], // what they are of, 'polished' for ivory
    bark: [0x56422e],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const chance = mulberry32(own.seed),
      bark = C(own.bark);
    within(into, own.of, own, builder => {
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

/** A web of vines between two places: ropes that sag from the one to the other, one under another, and others that hang from them to the ground. No joints. */
export const vineWeb = definePart(
  'vineWeb',
  {
    from: [[-3, 4, 0]], // the topmost rope's ends, metres
    to: [[3, 4, 0]],
    ropes: [9, 0, 60],
    drop: [3.4, 0, 20, 'm'], // from the topmost rope's ends to the lowest's
    sag: [0.95, 0, 10, 'm'], // how far a rope's middle hangs under its ends, half as much more or less
    hung: [8, 0, 60], // those that hang straight down
    thick: [0.075, 0.01, 1, 'm'],
    stray: [0.12, 0, 2, 'm'], // how far a rope wanders from its line
    bark: [0x3a4030],
    vary: [0.25, 0, 1],
  },
  (into, own) => {
    const chance = mulberry32(own.seed),
      off = far => (chance() - 0.5) * 2 * far,
      { from, to, stray, thick, drop } = own,
      along = t => from.map((value, axis) => lerp(value, to[axis], t)),
      low = 0.02 + thick / 2,
      line = (steps, at) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps)),
      ropes = Array.from({ length: own.ropes }, (_, i) => {
        const under = (i / own.ropes) * drop,
          sag = own.sag * (0.5 + chance());
        return {
          thick: thick * (0.7 + 0.6 * chance()),
          tip: 0.8,
          points: line(9, t => {
            const [x, y, z] = along(t);
            return [x + off(stray), Math.max(low, y - under - Math.sin(t * Math.PI) * sag + off(stray)), z + off(stray * 2)];
          }),
        };
      }),
      hung = Array.from({ length: own.hung }, () => {
        const [x, y, z] = along(0.08 + 0.84 * chance()),
          top = Math.max(low, y - own.sag * 0.6 - chance() * drop * 0.5);
        return {
          thick: thick * (0.6 + 0.4 * chance()),
          tip: 0.35,
          points: line(6, t => [x + off(stray * 1.3), lerp(top, low, t), z + off(stray * 1.3)]),
        };
      });
    const { at, bone, bark, vary, detail, seed } = own;
    bentLimbs(into, { at, bone, limbs: [...ropes, ...hung], bark, vary, detail, seed });
    return {};
  },
);
