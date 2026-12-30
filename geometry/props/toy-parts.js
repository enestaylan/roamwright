/**
 * Toys and charms of cloth: a doll in a gown, hooded or with hair of yarn, and a beast sewn of rag and fur. A child's plaything, a witch's
 * poppet, an offering at a shrine.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { clothDoll, ragBeast } from 'roamwright/geometry/props/toy-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { crown } = clothDoll(into, { cloth: 0x4a4552, hair: 0x241b15 });
 * ragBeast(into, { fur: 0x6d6459, ears: 0.05, tooth: 0xf3ecd8 });
 * ```
 *
 * @level part
 * @need a doll, a puppet's body, or a toy animal of cloth and fur
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { bentRod, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const dimmed = (color, by) => color.map(value => value * by);

// What a doll a metre high is turned from: `[radius, height, brightness]`.
const GOWN = [
    [0.2, 0, 0.62],
    [0.215, 0.03, 0.8],
    [0.17, 0.2],
    [0.125, 0.42, 1.04],
    [0.098, 0.55],
    [0.1, 0.62, 1.05],
    [0.062, 0.7, 0.9],
    [0.036, 0.73, 0.7],
    [0, 0.735, 0.7],
  ],
  HEAD = [
    [0, 0.7, 0.7],
    [0.066, 0.712, 0.75],
    [0.108, 0.77, 0.92],
    [0.123, 0.85],
    [0.112, 0.93, 1.04],
    [0.07, 0.985, 1.06],
    [0, 1, 1.06],
  ],
  // drawn over the head and gathered at the neck, longer behind than before
  HAIR = [
    [0.124, 0.8, 0.7],
    [0.142, 0.84, 0.85],
    [0.136, 0.94],
    [0.09, 1.004, 1.1],
    [0, 1.024, 1.1],
  ],
  HOOD = [
    [0.09, 0.69, 0.7],
    [0.135, 0.73, 0.85],
    [0.156, 0.84],
    [0.142, 0.95, 1.05],
    [0.085, 1.03, 1.1],
    [0, 1.075, 1.1],
  ],
  FACE = [
    [0, 0, 1],
    [0.09, 0.012, 1],
    [0.075, 0.03, 0.8],
    [0, 0.036, 0.8],
  ];

const sized = (profile, by) => profile.map(([radius, height, tone = 1]) => [radius * by, height * by, tone]);
// Folds of a gathered skirt, deepest at the hem.
const gathered = (chance, folds, high) => {
  const starts = chance() * TAU;
  return (angle, height) => 1 + 0.07 * Math.max(0, 1 - height / (0.5 * high)) * Math.sin(angle * folds + starts);
};

/**
 * A doll that stands in its gown, `high` in all, its face to +z: a stuffed head tied off at the neck, arms of rolled cloth, and hair of yarn or a
 * hood. Joints: `crown`, over its head, and `hands`, the left and the right.
 */
export const clothDoll = definePart(
  'clothDoll',
  {
    high: [0.24, 0.02, 3, 'm'],
    stout: [1, 0.4, 2.5, 'times'],
    spread: [0.62, -0.4, 2.6, 'radians'], // how far its arms stand off from its sides
    folds: [9, 0, 40], // of its skirt
    cloth: [0x6b5a4a],
    head: [0x9b7a58], // what that is stuffed in
    hair: [0x2a2019], // false for none
    hood: [false], // in place of the hair; its face is in the dark
    cord: [0x8a7650], // at its neck and its waist; false for none
    eyes: [0x1c1512], // two stitches; false for none
  },
  (into, own) => {
    const { high, stout, spread, folds, hood, detail, seed } = own,
      chance = mulberry32(seed),
      cloth = C(own.cloth),
      sides = Math.max(6, sidesFor(high * 0.4, detail)),
      hands = [];
    within(into, 'cloth', own, builder => {
      const wide = TRS(0, 0, 0, stout, 1, stout).clone();
      within(builder, 'cloth', { at: wide }, () =>
        turned(builder, sized(GOWN, high), { sides, drawn: gathered(chance, folds, high) }, cloth),
      );
      turned(builder, sized(HEAD, high), { sides }, C(hood ? own.cloth : own.head));
      if (hood) {
        const tipped = new Matrix4().makeTranslation(0, 0, -0.012 * high);
        within(builder, 'cloth', { at: tipped }, () => turned(builder, sized(HOOD, high), { sides, flat: 1.08 }, dimmed(cloth, 0.92)));
        // the opening, sunk in shadow
        const before = TRS(0, 0.835 * high, 0.128 * high, 1, 1, 1, 0, Math.PI / 2 - 0.1).clone();
        within(builder, 'cloth', { at: before }, () =>
          turned(builder, sized(FACE, high), { sides: Math.min(sides, 10), flat: 1.25 }, dimmed(cloth, 0.12)),
        );
      } else if (own.hair !== false) {
        const back = TRS(0, 0, -0.012 * high, 1, 1, 1, 0, -0.06).clone(),
          strands = detail ? 0 : 0.035;
        within(builder, 'cloth', { at: back }, () =>
          turned(
            builder,
            sized(HAIR, high),
            { sides: detail ? sides : sides * 2, drawn: a => 1 + strands * Math.sin(a * sides) },
            C(own.hair),
          ),
        );
      }
      if (!hood && !detail && own.eyes !== false)
        for (const side of [-1, 1])
          bentRod(
            builder,
            [
              [side * 0.045 * high, 0.862 * high, 0.114 * high],
              [side * 0.045 * high, 0.835 * high, 0.119 * high],
            ],
            { thick: 0.016 * high, sides: 4 },
            C(own.eyes),
          );
      for (const side of [-1, 1]) {
        const turn = spread + (chance() - 0.5) * 0.2,
          from = [side * 0.07 * high * stout, 0.665 * high, 0],
          at = share => {
            const reach = 0.33 * high * share;
            return [from[0] + side * Math.sin(turn) * reach, from[1] - Math.cos(turn) * reach, 0.05 * high * share * share];
          };
        limb(builder, [from, at(0.5), at(1)], { thick: 0.072 * high, tip: 0.72, sides: detail ? 4 : 7, chance }, dimmed(cloth, 0.95));
        const hand = at(1);
        if (!detail)
          within(builder, 'cloth', { at: TRS(...hand, 1, 1, 1).clone() }, () =>
            turned(builder, ball(0.03 * high), { sides: 6 }, C(hood ? own.cloth : own.head)),
          );
        hands.push(standAt(own, hand));
      }
      if (own.cord !== false && !detail)
        for (const [up, round] of [
          [0.728, 0.043],
          [0.56, 0.102 * stout],
        ])
          bentRod(builder, ringAt(round * high, up * high, 9), { thick: 0.016 * high, sides: 4, closed: true, twist: 0.3 }, C(own.cord));
    });
    return { crown: standAt(own, [0, high * (hood ? 1.07 : 1.02), 0]), hands };
  },
);

const ringAt = (radius, y, steps) =>
  Array.from({ length: steps }, (_, i) => [radius * Math.sin((i / steps) * TAU), y, radius * Math.cos((i / steps) * TAU)]);
const ball = radius => [-1, -0.6, 0, 0.6, 1].map(up => [radius * Math.sqrt(1 - up * up), radius * up, 1]);

// A beast's body a metre long, from its rump to its breast, and its head from the nape to the nose.
const BODY = [
    [0, 0, 0.8],
    [0.1, 0.02, 0.85],
    [0.15, 0.12],
    [0.135, 0.34],
    [0.145, 0.62],
    [0.13, 0.82],
    [0.08, 0.94, 0.95],
    [0, 0.98, 0.9],
  ],
  SKULL = [
    [0, 0, 0.8],
    [0.085, 0.03, 0.9],
    [0.1, 0.1],
    [0.085, 0.19],
    [0.048, 0.25],
    [0.038, 0.34, 0.95],
    [0.02, 0.375, 0.8],
    [0, 0.38, 0.7],
  ];
// Where its feet are, a share of its length: `[along, aside, up]`, each leg set on over that at the body.
const STANDING = [
  [0.24, 0.14, 0],
  [0.24, -0.14, 0],
  [-0.3, 0.14, 0],
  [-0.3, -0.14, 0],
];

/**
 * A beast sewn of rag and bound in fur, `long` from its rump to its nose, looking to +z: a wolf, a lamb, a horse, by its ears, its tail and its
 * colours. `feet` sets each foot down elsewhere, for one that runs. Joints: `back`, `mouth`.
 */
export const ragBeast = definePart(
  'ragBeast',
  {
    long: [0.34, 0.03, 4, 'm'],
    stands: [0.3, 0.08, 1.4], // how high its back is, a share of its length
    stout: [1, 0.3, 2.5, 'times'],
    nods: [0.2, -1.5, 1.5, 'radians'], // how far its head hangs
    feet: [STANDING],
    leg: [0.06, 0.01, 0.3], // how thick, a share of its length
    ears: [0.11, 0, 0.6], // how long, a share of its length; `tail` likewise
    tail: [0.4, 0, 1.5],
    fur: [0x6d6459],
    rag: [0xc9b79a], // its belly, where the fur does not reach; false for fur all round
    cord: [0x8a7650], // bound about it; false for none
    tooth: [false], // the colour of one that shows
  },
  (into, own) => {
    const { long, stands, stout, nods, feet, leg, ears, tail, detail, seed } = own,
      chance = mulberry32(seed),
      fur = C(own.fur),
      sides = Math.max(7, sidesFor(long * 0.3, detail)),
      high = stands * long,
      middle = high - 0.13 * long * stout,
      shaggy = detail ? 0 : 0.045,
      along = (z, y) => TRS(0, y, z, 1, 1, 1, 0, Math.PI / 2).clone(), // what is turned about the upright, lying to +z
      drawn = starts => (angle, height) => 1 + shaggy * Math.sin(angle * 7 + starts + height * (40 / long));
    const rump = -0.44 * long;
    within(into, 'cloth', own, builder => {
      if (own.rag !== false)
        within(builder, 'cloth', { at: along(rump, middle - 0.03 * long) }, () =>
          turned(builder, sized(BODY, long * 0.96), { sides, flat: 0.92 }, C(own.rag)),
        );
      within(builder, 'cloth', { at: along(rump, middle) }, () =>
        turned(
          builder,
          sized(BODY, long).map(([r, y, tone]) => [r * stout, y * 0.86, tone]),
          { sides, drawn: drawn(chance() * TAU) },
          fur,
        ),
      );
      const neck = [0, middle + 0.08 * long, 0.3 * long],
        skull = TRS(...neck, 1, 1, 1, 0, Math.PI / 2 + nods).clone();
      within(builder, 'cloth', { at: skull }, () => {
        turned(builder, sized(SKULL, long), { sides, drawn: drawn(chance() * TAU) }, fur);
        // in this frame y runs to its nose and -z is up
        if (ears)
          for (const side of [-1, 1])
            limb(
              builder,
              [
                [side * 0.05 * long, 0.07 * long, -0.06 * long],
                [side * 0.062 * long, 0.05 * long, -(0.075 + ears * 0.6) * long],
                [side * 0.066 * long, 0.045 * long, -(0.08 + ears) * long],
              ],
              { thick: 0.075 * long, sides: detail ? 3 : 5, chance },
              dimmed(fur, 0.88),
            );
        within(builder, 'cloth', { at: TRS(0, 0.375 * long, -0.008 * long, 1, 1, 1).clone() }, () =>
          turned(builder, ball(0.017 * long), { sides: 6 }, dimmed(fur, 0.25)),
        );
        if (own.tooth !== false)
          limb(
            builder,
            [
              [0.02 * long, 0.325 * long, 0.025 * long],
              [0.02 * long, 0.332 * long, 0.085 * long],
            ],
            { thick: 0.02 * long, sides: 5, chance },
            C(own.tooth),
          );
      });
      for (const [z, x, y] of feet) {
        const back = z < 0,
          hip = [Math.sign(x) * 0.075 * long * stout, middle - 0.02 * long, (back ? -0.27 : 0.21) * long],
          foot = [x * long, y * high, z * long],
          bend = (back ? -0.05 : 0.03) * long,
          knee = hip.map((value, i) => (value + foot[i]) / 2 + (i === 2 ? bend : 0));
        limb(builder, [hip, knee, foot], { thick: leg * long * 1.25, tip: 0.65, sides: detail ? 4 : 6, chance }, dimmed(fur, 0.9));
      }
      if (tail) {
        const root = [0, middle + 0.05 * long, rump + 0.02 * long];
        limb(
          builder,
          [
            root,
            [0.01 * long, root[1] - 0.05 * long, root[2] - tail * 0.5 * long],
            [0.03 * long, root[1] - tail * 0.35 * long, root[2] - tail * 0.92 * long],
          ],
          { thick: 0.055 * long, tip: 0.3, sides: detail ? 4 : 6, chance },
          fur,
        );
      }
      if (own.cord !== false && !detail)
        for (const [z, round] of [
          [0.17, 0.148],
          [0.02, 0.142],
          [-0.22, 0.156],
        ]) {
          const slant = (chance() - 0.5) * 0.06 * long;
          bentRod(
            builder,
            ringAt(round * long * stout, 0, 12).map(([a, , b], i) => [a, middle + b, z * long + slant * Math.sin((i / 12) * TAU)]),
            { thick: 0.012 * long, sides: 4, closed: true, twist: 0.3 },
            C(own.cord),
          );
        }
    });
    return {
      back: standAt(own, [0, high, 0]),
      mouth: standAt(own, [0, middle + (0.08 - 0.36 * Math.sin(nods)) * long, (0.3 + 0.36 * Math.cos(nods)) * long]),
    };
  },
);
