/**
 * What beds are made from: a frame of one or more tiers, and what lies on it. The head is to -z.
 *
 * @level part
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { bedLinen, linenCase } from './bedding.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';

/**
 * A bed's frame: four posts, rails between them, boards at head and foot, and slats. Joint: `beds`, one on each tier.
 */
export const bedstead = definePart(
  'bedstead',
  {
    wide: [0.95, 0.4, 4, 'm'],
    long: [1.98, 0.8, 4, 'm'],
    high: [0.36, 0.05, 2, 'm'], // to what the mattress lies on
    post: [0.075, 0.02, 0.4, 'm'],
    headboard: [0.5, 0, 3, 'm'], // how high it stands over that, 0 for none; `footboard` likewise
    footboard: [0.18, 0, 3, 'm'],
    tiers: [1, 1, 6],
    tier: [0.96, 0.4, 3, 'm'], // from one bed to the one over it
    ...WOODEN,
  },
  (into, own) => {
    const { wide, long, high, post, headboard, footboard, tiers, tier, wood, wear, detail } = own,
      x = wide / 2 - post / 2,
      z = long / 2 - post / 2,
      last = high + (tiers - 1) * tier;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const [end, over] of [
        [-1, headboard],
        [1, footboard],
      ]) {
        const top = last + Math.max(over, tiers > 1 ? 0.24 : 0.02);
        for (const s of [-1, 1]) board([s * x, 0, end * z], [s * x, top, end * z], post, post, { tones: [0.75, 1 + 0.12 * wear] });
        if (over > 0.05)
          for (let i = 0, boards = Math.max(1, Math.round(over / 0.2)); i < boards; i++) {
            const y = last + 0.02 + ((i + 0.5) * (over - 0.05)) / boards;
            board([-x + post / 2, y, end * z], [x - post / 2, y, end * z], (over - 0.05) / boards - 0.003, 0.024, {
              across: [0, 1, 0],
              worn: detail || i < boards - 1 ? [] : [[0.5, 0.96, 1 + 0.2 * wear]],
            });
          }
      }
      for (let i = 0; i < tiers; i++) {
        const y = high + i * tier - 0.06;
        for (const s of [-1, 1]) {
          board([s * x, y, -z + post / 2], [s * x, y, z - post / 2], 0.03, 0.13);
          board([-x + post / 2, y, s * z], [x - post / 2, y, s * z], 0.13, 0.03, { across: [0, 1, 0] });
        }
        const slats = detail ? 0 : Math.round(long / 0.28);
        for (let k = 0; k < slats; k++) {
          const slat = -z + 0.1 + (k * (2 * z - 0.2)) / (slats - 1);
          board([-x, y + 0.045, slat], [x, y + 0.045, slat], 0.07, 0.016, { step: 2, tone: 0.85 });
        }
      }
    });
    return { beds: Array.from({ length: tiers }, (_, i) => standAt(own, [0, high + i * tier, 0], wide - post, long - post)) };
  },
);

/** A sling of canvas laced over a frame, for a cot. Joint: `beds`. */
export const sling = definePart('sling', { wide: [null, 0.3, 3, 'm'], long: [null, 0.5, 4, 'm'], cloth: [0xb6a98c] }, (into, own) => {
  const wide = own.wide ?? (own.fits?.wide ?? 0.85) + 0.05,
    long = own.long ?? (own.fits?.deep ?? 1.9) + 0.05;
  within(into, 'cloth', own, builder =>
    linenCase(builder, {
      x: 0,
      y: -0.03,
      z: 0,
      width: wide,
      height: 0.04,
      length: long,
      tone: C(own.cloth),
      profile: SLING,
      detail: own.detail,
    }),
  );
  return { beds: standAt(own, [0, 0.006, 0], wide - 0.06, long - 0.05) };
});

// A sling's outline from under its middle to over it, as `linenCase` takes one: taut at the edge and low where one lies.
const SLING = [
  [0, 0],
  [0.95, 0.55],
  [1, 0.8],
  [0.95, 1],
  [0.6, 0.72],
  [0, 0.6],
];

/** A mattress with a cover drawn over it and pillows at its head. It lies on a bed. Joint: `top`. */
export const bedding = definePart(
  'bedding',
  {
    wide: [null, 0.3, 4, 'm'],
    long: [null, 0.5, 4, 'm'],
    thick: [0.13, 0.01, 0.6, 'm'], // the mattress
    pillows: [1, 0, 4],
    drawn: [0.72, 0.1, 1], // how far up the bed the cover reaches, as a share of it
    falls: [0.1, 0, 1, 'm'], // how far it hangs down the sides
    cloth: [0x6d5a46],
    linen: [0xcfc4ac],
    straw: [0xa89a78], // the ticking of the mattress
  },
  (into, own) => {
    const { fits, thick, pillows, drawn, falls, cloth, linen, straw, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 0.9) - 0.03,
      long = own.long ?? (fits?.deep ?? 1.9) - 0.03;
    within(into, 'cloth', own, builder =>
      bedLinen(builder, 0, thick, 0, {
        width: wide,
        length: long,
        tick: thick,
        cover: long * drawn,
        drop: falls,
        coverTone: C(cloth),
        linen: C(linen),
        ticking: C(straw),
        pillows,
        detail,
      }),
    );
    return { top: standAt(own, [0, thick + 0.02, 0], wide, long) };
  },
);

/** A blanket rolled out on the ground, the end under the head rolled up. Joint: `top`. */
export const bedroll = definePart(
  'bedroll',
  { wide: [0.76, 0.3, 3, 'm'], long: [1.8, 0.5, 3, 'm'], thick: [0.05, 0.01, 0.3, 'm'], cloth: [0x6b5a4a], linen: [0x8b7b66] },
  (into, own) => {
    const { wide, long, thick, cloth, linen, detail } = own;
    within(into, 'cloth', own, builder => {
      linenCase(builder, { x: 0, y: 0, z: 0, width: wide, height: thick, length: long, tone: C(cloth), profile: SLEPT_ON, detail });
      linenCase(builder, {
        x: 0,
        y: thick * 0.7,
        z: -long / 2 + 0.13,
        width: wide * 0.92,
        height: 0.13,
        length: 0.2,
        tone: C(linen),
        detail,
      });
    });
    return { top: standAt(own, [0, thick, 0], wide, long) };
  },
);

const SLEPT_ON = [
  [0, 0],
  [0.97, 0],
  [1, 0.35],
  [0.97, 0.9],
  [0.7, 1],
  [0.3, 0.82],
  [0, 0.78],
];
