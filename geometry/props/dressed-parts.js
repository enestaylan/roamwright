/**
 * Stone that a mason has squared: blocks and slabs with eased edges, one by itself or several side by side, for benches, altars, plinths.
 *
 * ```js
 * const { top } = dressed(into, { wide: 1.6, deep: 0.45, high: 0.42, many: 2, thick: 0.22, stone: 0xd9d4c8 }); // two feet
 * dressed(into, { at: top.at, fits: top, wide: 1.9, high: 0.09, over: 0.03, stone: 0xd9d4c8 }); // and the slab on them
 * ```
 *
 * @level part
 * @need squared stone: a block, a slab, or the feet of a stone bench
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { flatPiece } from './timber.js';

/** Squared blocks in a row along x, their feet at the joint. It is as large as what it lies on, if told no size. Joint: `top`. */
export const dressed = definePart(
  'dressed',
  {
    wide: [null, 0.05, 40, 'm'], // the whole row
    deep: [null, 0.05, 40, 'm'],
    high: [0.4, 0.01, 12, 'm'],
    many: [1, 1, 40],
    thick: [null, 0.02, 12, 'm'], // each block along the row; as broad as the row allows, if not said
    over: [0, 0, 1, 'm'], // how far it stands out over what it lies on
    ease: [0.012, 0, 0.2, 'm'], // how far its edges are taken off
    stone: [0xc9c3b6],
    mottled: [0.03, 0, 0.5], // how far one block's tone may be from another's
  },
  (into, own) => {
    const { fits, high, many, over, stone, mottled, detail, seed } = own,
      wide = own.wide ?? (fits?.wide ?? 1) + over * 2,
      deep = own.deep ?? (fits?.deep ?? 0.5) + over * 2,
      thick = Math.min(own.thick ?? wide / many, wide / many),
      ease = detail > 1 ? 0 : own.ease,
      chance = mulberry32(seed);
    within(into, 'stone', own, builder => {
      for (let i = 0; i < many; i++) {
        const middle = many === 1 ? 0 : (i / (many - 1) - 0.5) * (wide - thick),
          [left, right, back] = [middle - thick / 2, middle + thick / 2, deep / 2],
          outline = [[left, back], [right, back], [right, -back], [left, -back]]; // prettier-ignore
        flatPiece(builder, outline, { low: 0, high, ease, tone: 1 + (chance() - 0.5) * 2 * mottled }, C(stone));
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A seat cut out of one block, its back a slab and an arm on each side; `wide` and `deep` are the seat's. Joints: `seat`, `front`. */
export const hewnSeat = definePart(
  'hewnSeat',
  {
    wide: [1.2, 0.2, 20, 'm'],
    deep: [0.95, 0.2, 20, 'm'],
    high: [0.55, 0.1, 10, 'm'],
    back: [1.35, 0, 30, 'm'], // how high its back goes over the seat
    arms: [0.3, 0, 6, 'm'], // how high its arms are over it, 0 for none
    thick: [0.24, 0.04, 4, 'm'], // of its back and its arms
    ease: [0.03, 0, 0.3, 'm'],
    stone: [0xc9c3b6],
  },
  (into, own) => {
    const { wide, deep, high, back, arms, thick, ease, stone, detail, seed } = own,
      chance = mulberry32(seed),
      block = (builder, [x, z], broad, through, [low, top]) =>
        flatPiece(
          builder,
          [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + (a * broad) / 2, z + (b * through) / 2]), // prettier-ignore
          { low, high: top, ease: detail > 1 ? 0 : ease, tone: 0.94 + 0.12 * chance() },
          C(stone),
        );
    within(into, 'stone', own, builder => {
      block(builder, [0, 0], wide, deep, [0, high]);
      if (back) block(builder, [0, -deep / 2 + thick / 2 - 0.02], wide + thick * 0.8, thick, [0, high + back]);
      if (arms)
        for (const side of [-1, 1])
          block(builder, [side * (wide / 2 + thick * 0.16), thick * 0.4], thick, deep - thick * 0.6, [0, high + arms]);
    });
    return { seat: standAt(own, [0, high, thick / 2], wide - thick, deep - thick), front: standAt(own, [0, 0, deep / 2 + 0.3], wide, 0.6) };
  },
);
