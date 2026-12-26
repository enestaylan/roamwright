/**
 * The pelts a crowd's people wear who have no clothes cut for them, as pieces of gear (crowd-dress.js): a hide shaped to the body and its
 * hair in locks, in the wearer's own second colour. Metres, of a grown figure.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { loft } from './figure-sculpt.js';
import { CROWD_SECOND } from './crowd-weld.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';

const LOCK = { wide: 0.0095, lift: 0.024, root: 0.42, tip: 1.2, lean: 0.075 }; // how broad a lock is, how far its tip stands off and strays aside (metres), and how light its ends are

const SKIN_UNDER = 0.55; // how dark the hide is under the hair, of the hair's own colour

// Locks round a body, each one point of hair: `rows` of [height, half-breadth, half-depth], `count` between each and the next, every one
// `long`, on the bone `boneAt` gives.
function locksRound(builder, fur, rows, { count, long, wide = LOCK.wide, back, boneAt = () => 0 }) {
  const first = builder.count / 3;
  rows.forEach(([high, broad, deep], r) => {
    const [lower, broader, deeper] = rows[r + 1] ?? [high - 0.02, broad, deep],
      steep = Math.hypot(high - lower, broader - broad),
      [falls, spreads] = [(high - lower) / steep, (broader - broad) / steep]; // the way the hide runs here, down and out
    for (let i = 0; i < count; i++) {
      const chances = [12.9, 78.2, 37.7].map(k => Math.abs(Math.sin(i * k + r * 7.7) * 437.5) % 1),
        [down, aside, length] = chances,
        round = ((i + aside) / count) * 2 * Math.PI,
        [x, z] = [Math.cos(round), Math.sin(round)],
        out = 0.985 + 0.02 * length,
        foot = [x * lerp(broad, broader, down) * out, lerp(high, lower, down), z * lerp(deep, deeper, down) * out + back],
        half = (wide / 2) * (0.7 + 0.6 * length),
        lean = LOCK.lean * (chances[1] + chances[2] - 1),
        reach = long * (0.55 + 0.8 * length),
        off = reach * spreads + LOCK.lift * falls,
        bone = boneAt(x),
        light = 0.7 + 0.6 * ((aside * 7.3) % 1);
      for (const [corner, shade] of [
        [[foot[0] + z * half, foot[1], foot[2] - x * half], LOCK.root],
        [[foot[0] - z * half, foot[1], foot[2] + x * half], LOCK.root],
        [[foot[0] + x * off - z * lean, foot[1] - reach * falls + LOCK.lift * spreads, foot[2] + z * off + x * lean], LOCK.tip],
      ])
        builder.raw(
          ...corner,
          x * falls,
          Math.max(0.3, spreads),
          z * falls,
          ...fur.map(v => Math.min(1, v * shade * light)),
          bone,
          bone,
          1,
        );
    }
  });
  builder.triangles(
    first,
    Array.from({ length: builder.count / 3 - first }, (_, k) => k),
  );
}

/**
 * A pelt over the shoulders, its hair in locks, in its wearer's own second colour; for whoever has no clothes cut for them.
 *
 * @param {import('../builder/builder.js').GB} builder The crowd figure's builder.
 * @param {object} kit What every piece of gear is given (crowd-dress.js).
 * @param {number} kit.sx Half the breadth of the shoulders, metres.
 * @param {boolean} [kit.low=false] Whether it is for the light body, seen from afar.
 * @param {boolean} [short=false] Whether it ends over the breast and leaves the ribs bare.
 */
function peltOver(builder, { sx, low }, short = false) {
  const fur = C(CROWD_SECOND),
    wide = sx + 0.1,
    ring = (y, broad, deep, shade) => [y, broad, deep, 0, -0.025, fur.map(v => v * shade * SKIN_UNDER), 0],
    last = short ? 1.3 : 1.13,
    rows = [
      [1.47, wide * 0.86, 0.165],
      [1.41, wide, 0.19],
      [1.34, wide * 1.01, 0.195],
      [1.27, wide, 0.195],
      [1.2, wide * 0.97, 0.19],
    ].slice(0, short ? 3 : 5);
  builder.tv = low ? 0 : garmentTag(0.5, KIND.fur);
  loft(
    builder,
    0,
    0,
    0,
    [
      ring(1.555, 0.095, 0.1, 0.6),
      ring(1.5, wide * 0.74, 0.145, 0.85),
      ...rows.map(([y, broad, deep]) => ring(y, broad, deep, 0.85)),
      ring(last, wide * 0.92, 0.18, 0.6),
    ],
    low ? 12 : 26,
    { fold: (v, a) => 1 + v * 0.04 * Math.cos(a * 9 + 1) },
  );
  const neck = [
    [1.553, 0.098, 0.102],
    [1.54, 0.14, 0.112],
    [1.525, wide * 0.52, 0.125],
    [1.505, wide * 0.7, 0.142],
    [1.488, wide * 0.79, 0.155],
  ];
  locksRound(builder, fur, low ? rows.slice(-1) : [...neck, ...rows], {
    count: low ? 24 : 400,
    wide: low ? 0.05 : undefined,
    long: 0.11,
    back: -0.025,
  });
}

/**
 * A pelt over the shoulders that hangs to the ribs.
 *
 * @param {import('../builder/builder.js').GB} builder The crowd figure's builder.
 * @param {object} kit What every piece of gear is given (crowd-dress.js).
 */
const shoulderPelt = (builder, kit) => peltOver(builder, kit);

/**
 * A short one, over the shoulders alone.
 *
 * @param {import('../builder/builder.js').GB} builder The crowd figure's builder.
 * @param {object} kit What every piece of gear is given (crowd-dress.js).
 */
const shortPelt = (builder, kit) => peltOver(builder, kit, true);

/**
 * A pelt tied round the hips, likewise.
 *
 * @param {import('../builder/builder.js').GB} builder The crowd figure's builder.
 * @param {object} kit What every piece of gear is given (crowd-dress.js).
 * @param {number[]} kit.belt The belt's linear colour.
 * @param {boolean} [kit.low=false] Whether it is for the light body, seen from afar.
 */
function loinPelt(builder, { low, belt }) {
  const fur = C(CROWD_SECOND),
    ring = (y, broad, deep, shade) => [y, broad, deep, 0, 0, fur.map(v => v * shade * SKIN_UNDER), 0],
    onLegs = (y, a) => [0, Math.cos(a) < 0 ? 6 : 8, 1 - 0.55 * Math.max(0, Math.min(1, (0.95 - y) / 0.4))],
    rows = [
      [0.95, 0.2, 0.15],
      [0.86, 0.225, 0.17],
      [0.77, 0.235, 0.18],
      [0.69, 0.24, 0.185],
    ];
  builder.tv = low ? 0 : garmentTag(0.5, KIND.fur);
  loft(
    builder,
    0,
    0,
    0,
    [ring(1.03, 0.175, 0.13, 0.7), ...rows.map(([y, broad, deep]) => ring(y, broad, deep, 0.85)), ring(0.62, 0.235, 0.18, 0.55)],
    low ? 12 : 24,
    { fold: (v, a) => 1 + v * 0.05 * Math.cos(a * 7), sk: onLegs },
  );
  locksRound(builder, fur, low ? rows.slice(-1) : [[0.985, 0.19, 0.142], ...rows], {
    count: low ? 20 : 340,
    wide: low ? 0.05 : undefined,
    long: 0.115,
    back: 0,
    boneAt: x => (x < 0 ? 6 : 8),
  });
  builder.tv = 0;
  builder.add(plainUnitShapes().cyl16, belt, TRS(0, 0.99, 0, 0.37, 0.045, 0.28));
}

export { loinPelt, shortPelt, shoulderPelt };
