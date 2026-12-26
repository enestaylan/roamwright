/**
 * What an armoury and a practice yard are put together from: a frame with rails and pegs against a wall and a post to
 * strike at. What hangs on the pegs is `hungTool` (hung-tools.js).
 *
 * ```js
 * import { armsFrame, practicePost } from 'roamwright/geometry/props/arms-parts.js';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 *
 * armsFrame(into, { wide: 2.4, count: 6 });
 * practicePost(into, { at: standing(4, 0, 0) });
 * ```
 *
 * @level part
 * @need a rack for arms or cloaks against a wall, a post to strike at
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { IRON } from './fire-parts.js';
import { timber } from './timber.js';
import { sidesFor, turned } from './turned.js';

const OAK = 0x5f3f2c,
  PEG = 0.017; // metres: how thick an iron peg is

/**
 * A rack against a wall: posts, rails across them and on each rail a pair of iron pegs for every tool that hangs there. The wall is behind it,
 * at its joint. Joint `pegs`: a place on every pair, which says as `rail` and `nth` which it is, from the lowest of `hung` and from the left.
 */
export const armsFrame = definePart(
  'armsFrame',
  {
    wide: [2, 0.3, 30, 'm'],
    high: [2.2, 0.05, 6, 'm'],
    deep: [0.17, 0.02, 1, 'm'], // of its posts, out from the wall
    post: [0.1, 0.03, 0.4, 'm'],
    posts: [2, 0, 20], // 0 for a rail on the bare wall
    rails: [[0.09, 0.6]], // the bare ones, each a share of its height
    rail: [null, 0.02, 0.6, 'm'], // how high its rails are
    hung: [[0.9]], // those that carry something, likewise
    count: [8, 1, 200], // how many hang on each
    peg: [0.17, 0.03, 0.6, 'm'], // how far the pegs reach out of the rail
    gap: [0.06, 0, 0.4, 'm'], // between the two of a pair; 0 for single pegs
    shod: [true], // iron round the feet and the heads of its posts
    wood: [OAK],
    iron: [IRON],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { wide, high, deep, post, posts, rails, hung, count, peg, gap, shod, wood, iron, detail } = own,
      rail = own.rail ?? Math.min(0.15, high * 0.07),
      face = deep * 0.95, // the front of its rails
      postAt = i => (posts > 1 ? i / (posts - 1) - 0.5 : 0) * (wide - post),
      hangAt = i => (count === 1 ? 0 : (i / (count - 1) - 0.5) * (wide - 2 * post - gap * 2));
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let i = 0; i < posts; i++) board([postAt(i), 0, deep / 2], [postAt(i), high, deep / 2], post, deep);
      for (const share of [...rails, ...hung])
        board([-wide / 2, high * share, deep * 0.6], [wide / 2, high * share, deep * 0.6], deep * 0.7, rail, { across: [0, 0, 1] });
    });
    within(into, 'iron', own, builder => {
      const shade = C(iron),
        bar = (from, to, broad, thick) => timber(builder, from, to, { wide: broad, thick, ease: 0, step: Infinity }, shade);
      if (shod)
        for (let i = 0; i < posts; i++)
          for (const y of [0.05, high - 0.1]) bar([postAt(i), y, deep / 2], [postAt(i), y + 0.05, deep / 2], post + 0.012, deep + 0.012);
      for (const share of hung)
        for (let i = 0; i < count; i++)
          for (const side of gap ? [-1, 1] : [0]) {
            const x = hangAt(i) + (side * gap) / 2,
              y = high * share;
            bar([x, y, face - 0.02], [x, y, face + peg], PEG, PEG);
            if (!detail) bar([x, y, face + peg], [x, y + 0.035, face + peg], PEG, PEG); // turned up, so that nothing slips off
          }
    });
    const pegs = hung.flatMap((share, nth) =>
      Array.from({ length: count }, (_, i) => ({
        ...standAt(own, [hangAt(i), high * share + PEG / 2, face + peg * 0.6], gap, peg),
        rail: nth,
        nth: i,
      })),
    );
    return { pegs };
  },
);

/**
 * A post to strike at, as in a practice yard or a guards' hall: a stake with a jacket of plaited straw bound round it. Joint: `top`.
 */
export const practicePost = definePart(
  'practicePost',
  {
    high: [1.75, 0.5, 4, 'm'],
    thick: [0.22, 0.05, 1, 'm'],
    jacket: [0.4, 0, 0.9], // of its height, how much is padded
    from: [0.5, 0, 0.9], // where the padding begins, likewise
    padded: [0.05, 0, 0.4, 'm'], // how thick
    bands: [4, 0, 20], // the ropes round it
    wood: [0x6c5136],
    straw: [0xa58b5c],
    rope: [0x6f5a3a],
  },
  (into, own) => {
    const { high, thick, jacket, from, padded, bands, wood, straw, rope, detail } = own,
      radius = thick / 2,
      sides = sidesFor(radius + padded, detail),
      low = high * from,
      top = Math.min(high - 0.04, low + high * jacket);
    within(into, 'wood', own, builder =>
      turned(
        builder,
        [
          [radius * 1.06, 0],
          [radius, high * 0.3],
          [radius * 0.94, high - 0.03],
          [radius * 0.8, high],
          [0, high + 0.012],
        ],
        { sides },
        C(wood),
      ),
    );
    if (jacket && padded)
      within(into, 'cloth', own, builder => {
        const out = radius + padded,
          bulged = [[radius, low]];
        for (let i = 0; i <= bands; i++) {
          const y = low + ((top - low) * i) / (bands || 1);
          bulged.push([out * 0.93, Math.min(top, Math.max(low, y))]);
          if (i < bands) bulged.push([out, y + (top - low) / bands / 2]);
        }
        turned(builder, [...bulged, [radius, top]], { sides }, C(straw));
        for (let i = 1; i < bands; i++) {
          const y = low + ((top - low) * i) / bands;
          turned(
            builder,
            [
              [out * 0.93, y - 0.016],
              [out * 0.97, y],
              [out * 0.93, y + 0.016],
            ],
            { sides },
            C(rope),
          );
        }
      });
    return { top: standAt(own, [0, high, 0], thick, thick) };
  },
);
