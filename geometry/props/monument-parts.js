/**
 * What a monument stands on, block by block: steps all round, a foot that spreads in a hollow curve, a shaft with its edges taken off, square, of many sides
 * or round, and the words cut into it (`letterRow`). Each has the joint `top`, where the next one stands.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { spreadFoot } from 'roamwright/geometry/props/monument-parts.js';
 *
 * spreadFoot(new GeometryBuilder(), { wide: 3, top: 2.2, high: 0.8, sides: 8 }); // under a column with eight sides
 * buildThing(new GeometryBuilder(), 'monumentBase', { steps: { count: 3 }, name: { text: 'LIBERTY' }, words: null });
 * ```
 *
 * @level part
 * @need what a statue, a column, a cross or a trophy stands on: steps, a spreading foot, a shaft
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { turned } from './turned.js';

const ROUND = 24, // sides from which a shape is smooth all round
  CURVE = 7; // pieces of a hollow curve

// A body whose outline is even on all sides: its profile, `[half its breadth, height]` from its foot up, over so many sides, a flat one to the front.
function raised(builder, profile, { sides, deep }, color) {
  if (sides >= ROUND) {
    // a rim told twice is sharp
    turned(builder, [...profile.flatMap(ring => [ring, ring]), [0, profile.at(-1)[1]]], { sides }, color);
    return;
  }
  const over = 1 / Math.cos(Math.PI / sides),
    // the middle of side `k`, and the corners at both its ends, for a ring of half that breadth
    wayOf = k => (k / sides) * 2 * Math.PI,
    corner = (half, y, k) => {
      const turn = wayOf(k - 0.5),
        z = Math.cos(turn) * half * over;
      return [Math.sin(turn) * half * over, y, sides === 4 ? z * deep : z];
    },
    face = (corners, normal) => {
      const first = builder.count / 3;
      for (const [x, y, z] of corners) builder.raw(x, y, z, ...normal, ...color);
      builder.triangles(first, corners.length === 4 ? [0, 1, 2, 0, 2, 3] : corners.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
    };
  for (let i = 0; i + 1 < profile.length; i++) {
    const [[r0, y0], [r1, y1]] = [profile[i], profile[i + 1]],
      long = Math.hypot(r1 - r0, y1 - y0);
    if (long < 1e-6) continue;
    const [out, up] = [(y1 - y0) / long, (r0 - r1) / long];
    for (let k = 0; k < sides; k++) {
      const turn = wayOf(k);
      face(
        [corner(r0, y0, k), corner(r0, y0, k + 1), corner(r1, y1, k + 1), corner(r1, y1, k)],
        [Math.sin(turn) * out, up, Math.cos(turn) * out],
      );
    }
  }
  const [half, y] = profile.at(-1);
  face(Array.from({ length: sides }, (_, k) => corner(half, y, k)), [0, 1, 0]); // prettier-ignore
}

// The four sides one may cut words into, by where they are to who looks along +z from it.
const facesOf = (own, y, half, wide, deep) => ({
  front: standAt(own, [0, y, half * deep], wide),
  left: standAt(own, [half, y, 0], wide * deep, undefined, { turn: Math.PI / 2 }),
  back: standAt(own, [0, y, -half * deep], wide, undefined, { turn: Math.PI }),
  right: standAt(own, [-half, y, 0], wide * deep, undefined, { turn: -Math.PI / 2 }),
});

const SHAPE = {
  sides: [4, 3, 64], // 4 square, 8 of eight sides, 24 and more round
  deep: [1, 0.2, 6, 'times'], // from front to back, beside its breadth; for a square one
  of: ['stone'],
  color: [0x8d8a84],
};

/** Steps round all its sides. Joint: `top`. */
export const roundSteps = definePart(
  'roundSteps',
  {
    wide: [2.4, 0.2, 60, 'm'], // the lowest one
    count: [2, 0, 40],
    riser: [0.16, 0.02, 2, 'm'],
    tread: [0.34, 0.02, 4, 'm'],
    ease: [0.012, 0, 0.1, 'm'],
    ...SHAPE,
  },
  (into, own) => {
    const { wide, count, riser, tread, ease, sides, deep, of, color } = own;
    within(into, of, own, builder => {
      for (let i = 0; i < count; i++) {
        const half = wide / 2 - i * tread,
          [low, high] = [i * riser, (i + 1) * riser];
        raised(builder, [[half, low], [half, high - ease], [half - ease, high]], { sides, deep }, C(color)); // prettier-ignore
      }
    });
    const left = wide - 2 * Math.max(0, count - 1) * tread;
    return { top: standAt(own, [0, count * riser, 0], left, left * deep) };
  },
);

/** A foot that draws in from its breadth to that of what stands on it, in a hollow curve over an upright rim. Joints: `top`; `front`, `left`, `back` and `right`, on the rim, for words. */
export const spreadFoot = definePart(
  'spreadFoot',
  {
    wide: [1.5, 0.05, 40, 'm'],
    top: [1.1, 0.03, 40, 'm'], // how broad it is at its head
    high: [0.65, 0.02, 20, 'm'],
    ledge: [0.12, 0, 0.9, 'times'], // how high the upright rim at its foot is, beside the whole
    hollow: [1, -1, 1, 'times'], // 1 a hollow quarter, 0 a plain slope, -1 swelling
    lettersAt: [0.5, 0, 1, 'times'], // how far up the rim the joints of its sides are, the foot of words cut into it
    ...SHAPE,
  },
  (into, own) => {
    const { wide, top, high, ledge, hollow, lettersAt, sides, deep, of, color } = own,
      [from, to] = [wide / 2, top / 2],
      rim = high * ledge,
      curve = Array.from({ length: CURVE + 1 }, (_, i) => {
        const up = i / CURVE,
          round = hollow >= 0 ? 1 - Math.sqrt(1 - (1 - up) ** 2) : Math.sqrt(1 - up ** 2),
          share = (1 - up) * (1 - Math.abs(hollow)) + round * Math.abs(hollow);
        return [to + (from * 0.97 - to) * share, rim + (high - rim) * up];
      });
    within(into, of, own, builder => raised(builder, [[from, 0], [from, rim], ...curve], { sides, deep }, C(color)));
    return { top: standAt(own, [0, high, 0], top, top * deep), ...facesOf(own, rim * lettersAt, from, wide, deep) };
  },
);

/**
 * The shaft: one block or drum, its edges taken off, a little narrower at its head if told so, with a neck that stands back under it. Joints: `top`; `front`, `left`,
 * `back` and `right`, on its faces, for words.
 */
export const dressedShaft = definePart(
  'dressedShaft',
  {
    wide: [1.1, 0.03, 40, 'm'],
    high: [0.85, 0.02, 60, 'm'],
    slims: [0, 0, 0.6, 'times'], // how much of its breadth it loses to its head
    neck: [0.1, 0, 5, 'm'], // how high the part is that stands back under it
    back: [0.04, 0, 2, 'm'], // and how far back
    ease: [0.008, 0, 0.3, 'm'],
    lettersAt: [0.45, 0, 1, 'times'], // how far up its face the joints of its sides are, the foot of words cut into it
    ...SHAPE,
  },
  (into, own) => {
    const { wide, high, slims, neck, back, ease, lettersAt, sides, deep, of, color } = own,
      half = wide / 2,
      head = half * (1 - slims);
    within(into, of, own, builder => {
      if (neck) raised(builder, [[half - back, 0], [half - back, neck]], { sides, deep }, C(color)); // prettier-ignore
      raised(
        builder,
        [[Math.max(0, half - back), neck], [half - ease, neck], [half, neck + ease], [head, neck + high - ease], [head - ease, neck + high]], // prettier-ignore
        { sides, deep },
        C(color),
      );
    });
    return {
      top: standAt(own, [0, neck + high, 0], head * 2, head * 2 * deep),
      ...facesOf(own, neck + high * lettersAt, half + (head - half) * lettersAt, wide, deep),
    };
  },
);
