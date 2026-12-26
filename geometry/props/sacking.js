/**
 * The cloth of a market: lengths folded one on another, and a sack with something in it. Rugs and what is dropped are in `cloth-parts.js`.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, UNDER, within } from './craft.js';
import { sackLying, sackStanding } from './prop-sacks.js';
import { timber } from './timber.js';

/** Lengths of cloth, each folded flat, one on another. Joint: `top`. */
export const foldedCloth = definePart(
  'foldedCloth',
  {
    wide: [0.46, 0.05, 3, 'm'],
    deep: [0.36, 0.05, 3, 'm'],
    high: [0.2, 0.01, 2, 'm'], // of all of them
    lengths: [3, 1, 40],
    turned: [0.15, 0, 2, 'radians'], // how far each may lie from straight
    colors: [[0xb9ad92, 0x8a3a30, 0x3f5a6a]], // of each in turn, from the lowest
  },
  (into, own) => {
    const { wide, deep, high, lengths, turned: turns, colors, detail, seed } = own,
      chance = mulberry32(seed),
      each = high / lengths,
      soft = detail ? 0 : each * 0.45;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < lengths; i++) {
        const angle = (chance() - 0.5) * 2 * turns,
          [cos, sin] = [Math.cos(angle), Math.sin(angle)],
          less = 1 - 0.1 * chance(),
          half = (wide * less) / 2,
          y = (i + 0.5) * each;
        timber(
          builder,
          [-half * cos, y, half * sin],
          [half * cos, y, -half * sin],
          {
            wide: deep * less,
            thick: each * 0.96,
            across: [sin, 0, cos],
            ease: soft,
            step: Infinity,
            end: 0.82,
            against: i ? [] : UNDER,
          },
          dim(C(colors[i % colors.length]), 0.92 + 0.12 * chance()),
        );
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A sack of grain, its mouth gathered and tied: standing, or on its side with its mouth to +x; or standing open, its rim rolled down. Joint: `top` of one that lies. */
export const sack = definePart(
  'sack',
  {
    wide: [0.5, 0.05, 3, 'm'], // across; `deep` and `high` as they come of that and of its length
    long: [0.82, 0.05, 4, 'm'], // from its bottom to its mouth
    high: [0.32, 0.03, 3, 'm'], // of one that lies, pressed flat by its weight
    lying: [false],
    open: [false], // of one that stands
    cloth: [0x8a7a5a],
    grain: [0xcdb27a], // what is seen in an open one
  },
  (into, own) => {
    const { wide, long, high, lying, open, cloth, grain } = own,
      place = { x: 0, y: 0, z: 0, ry: 0, wide };
    within(into, 'cloth', own, builder =>
      lying
        ? sackLying(builder, C(cloth), { ...place, long, high })
        : sackStanding(builder, C(cloth), { ...place, tall: long, grain: open ? C(grain) : null }),
    );
    return lying ? { top: standAt(own, [0, high * 0.9, 0], long * 0.6, wide * 0.7) } : {};
  },
);
