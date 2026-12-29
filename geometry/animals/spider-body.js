/**
 * Spiders that hunt on foot, one body long: the shield over head and chest with its pale stripe and its rays, the abdomen on its narrow
 * waist with a hunter's marks, stout jaws, short feelers, eight eyes as a wolf spider's stand (four small, two great above them, two
 * behind), and hairy ringed legs, the last pair the longest. Leg lengths, 1.5 to 1.9 bodies, are estimated from photographs.
 *
 * ```js
 * const near = geometryOf(spiderBody()),
 *   far = geometryOf(spiderBody({ far: true }));
 * ```
 *
 * @level part
 * @need a hunting spider that walks on its eight legs
 * @module
 */

import { HIDE } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { beadEyes, chain, legsOf, pelt, walkingLegs } from './arthropod-parts.js';
import { blend, mottle, shade } from './hide-colours.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

/** The eight legs of a spider: where each stands, reaches and steps, in the body's own lengths. */
export const SPIDER_LEGS = legsOf([
  [0.105, 0.17, 0.31, 32, 1.12, 0.36, 0.46, 0.74, 0.2],
  [0.125, 0.17, 0.24, 68, 1.02, 0.37, 0.46, 0.74, 0.2],
  [0.125, 0.17, 0.16, 108, 0.92, 0.38, 0.42, 0.74, 0.18],
  [0.105, 0.17, 0.09, 148, 1.28, 0.37, 0.48, 0.74, 0.21],
]);
/** How it goes: strides in bodies; the feelers in front stir. */
export const SPIDER_GAIT = {
  legs: SPIDER_LEGS,
  stride: 0.8,
  duty: 0.6,
  lift: 0.12,
  bob: 0.012,
  parts: [
    { at: [0.05, 0.15, 0.42], swing: 0.16 },
    { at: [-0.05, 0.15, 0.42], swing: 0.16 },
  ],
};
/** sRGB hex colours: `ground` its coat, `mark` its dark marks, `pale` its stripe, `ring` between the bands of its legs. */
export const SPIDER_COLOURS = { ground: 0x6b5a45, mark: 0x2b221a, pale: 0xa8977b, ring: 0x8a765b, hair: 0x4a3d30, jaw: 0x241812 };

// On each side the jaw and the fang folded under it, and the feeler beside it.
function spiderJaws(builder, far, paint, fur) {
  for (const side of [-1, 1]) {
    chain(
      builder,
      [
        [side * 0.022, 0.185, -0.545],
        [side * 0.03, 0.18, -0.6],
        [side * 0.034, 0.178, -0.625],
      ],
      [0.02, 0.014, 0.005],
      { sides: far ? 3 : 6, color: paint.mark },
    ); // the spinners
    // jaws, and the fang folded under each
    builder.loft(
      [
        [side * 0.04, 0.2, 0.4, 0.034, 0.034, 0.034],
        [side * 0.043, 0.15, 0.452, 0.046, 0.046, 0.04],
        [side * 0.042, 0.08, 0.455, 0.038, 0.036, 0.034],
        [side * 0.036, 0.045, 0.44, 0.02, 0.018, 0.018],
      ],
      {
        sides: far ? 4 : 9,
        steps: far ? 1 : 3,
        up: [0, 0, 1],
        hide: () => [60, 0.5, HIDE.chitin, 0.6],
        color: u => blend(paint.ground, paint.jaw, 0.4 + u),
      },
    );
    if (!far)
      chain(
        builder,
        [
          [side * 0.044, 0.056, 0.452],
          [side * 0.02, 0.04, 0.462],
          [side * 0.004, 0.048, 0.452],
        ],
        [0.013, 0.008, 0.002],
        { color: [0.02, 0.01, 0.008], hide: [1, 0, HIDE.horn, 0.8] },
      );
    // the feelers beside the jaws
    const limb = side > 0 ? -1 : -2;
    chain(
      builder,
      [
        [side * 0.075, 0.15, 0.4],
        [side * 0.125, 0.23, 0.47],
        [side * 0.12, 0.17, 0.57],
        [side * 0.1, 0.07, 0.615],
        [side * 0.096, 0.05, 0.618],
      ],
      [0.028, 0.026, 0.025, 0.021, 0.006],
      {
        sides: far ? 3 : 7,
        limb,
        color: u => {
          const blot = mottle(u * 9 + side * 3.1, 4.2, u * 4.5);
          return blend(paint.ring, paint.mark, clamp(0.65 * sstep(0.46, 0.72, blot) + 0.45 * sstep(0.8, 1, u), 0, 0.85));
        },
        hide: fur,
      },
    );
  }
}

/**
 * @param {object} [o]
 * @param {boolean} [o.far] A few triangles for one that is far.
 * @param {object} [o.colours] Over `SPIDER_COLOURS`.
 * @param {number} [o.shaggy] How thick its hair is; 0 a bare shining spider.
 * @param {number} [o.dead] Its legs are drawn in (0 to 1), as a dead spider's are.
 * @returns {object} Arrays for `geometryOf`, with `aLimb`.
 */
export function spiderBody({ far = false, colours, shaggy = 1, dead = 0 } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...SPIDER_COLOURS, ...colours }).map(([k, v]) => [k, C(v)])),
    fur = [shaggy ? 170 : 90, shaggy ? 1 : 0.6, shaggy ? HIDE.fuzz : HIDE.chitin, shaggy ? 0 : 0.8],
    sides = far ? 6 : 18,
    steps = far ? 1 : 5,
    speck = (at, k) => shade(k, 0.75 + 0.5 * mottle(at[0] * 40 + 9, at[1] * 40, at[2] * 40 + 5));
  // the shield: high at the back of the head, a pale stripe down its middle, dark rays from its pit
  builder.loft(
    [
      [0, 0.17, -0.01, 0.045, 0.03, 0.03],
      [0, 0.175, 0.05, 0.12, 0.07, 0.055],
      [0, 0.18, 0.16, 0.16, 0.1, 0.07],
      [0, 0.18, 0.28, 0.15, 0.115, 0.07],
      [0, 0.18, 0.37, 0.112, 0.11, 0.06],
      [0, 0.18, 0.43, 0.09, 0.09, 0.05],
      [0, 0.18, 0.445, 0.06, 0.06, 0.03],
    ],
    {
      sides,
      steps,
      square: 2.2,
      hide: () => fur,
      color: (u, a, at) => {
        const x = Math.abs(at[0]),
          out = Math.atan2(x, at[2] - 0.14),
          rays = sstep(0.55, 0.9, Math.abs(Math.sin(out * 4))) * sstep(0.03, 0.09, x),
          top = sstep(0.17, 0.22, at[1]);
        const coat = blend(
          blend(paint.ground, paint.mark, 0.55 + 0.4 * rays),
          paint.pale,
          top * sstep(0.034, 0.016, x + 0.012 * mottle(at[2] * 30, 1, 1)),
        );
        return speck(at, blend(coat, paint.pale, 0.55 * sstep(0.135, 0.155, x)));
      },
    },
  );
  // the waist and the abdomen
  chain(
    builder,
    [
      [0, 0.17, 0.03],
      [0, 0.175, -0.04],
      [0, 0.18, -0.1],
    ],
    [0.035, 0.022, 0.04],
    { sides: far ? 4 : 7, color: paint.mark },
  );
  const belly = [0, 0.21, -0.32];
  builder.loft(
    [
      [0, 0.2, -0.045, 0.05, 0.05, 0.04],
      [0, 0.205, -0.1, 0.13, 0.12, 0.085],
      [0, 0.21, -0.22, 0.185, 0.165, 0.12],
      [0, 0.21, -0.36, 0.2, 0.17, 0.13],
      [0, 0.205, -0.47, 0.155, 0.13, 0.105],
      [0, 0.195, -0.545, 0.085, 0.075, 0.06],
      [0, 0.19, -0.57, 0.03, 0.03, 0.025],
    ],
    {
      sides,
      steps,
      hide: () => fur,
      color: (u, a, at) => {
        const x = Math.abs(at[0]) / 0.2,
          z = (at[2] + 0.045) / -0.525, // 0 at the waist, 1 at the spinners
          top = sstep(0.2, 0.28, at[1]),
          heart = sstep(0.24, 0.12, x + 0.35 * Math.max(0, z - 0.28)) * sstep(0.52, 0.4, z),
          chevron = sstep(0.55, 0.85, Math.sin((z - x * 0.24) * 34)) * sstep(0.3, 0.45, z) * sstep(0.62, 0.3, x);
        let col = blend(paint.ground, paint.mark, 0.5 * sstep(0.35, 0.7, x) + 0.35 * (mottle(at[0] * 26, at[1] * 26, at[2] * 26) - 0.4));
        col = blend(col, paint.pale, top * 0.7 * sstep(0.5, 0.2, x) * (1 - heart));
        col = blend(col, paint.mark, top * Math.max(heart, chevron * 0.9));
        return speck(at, blend(shade(paint.pale, 0.72), col, sstep(0.1, 0.2, at[1])));
      },
    },
  );
  spiderJaws(builder, far, paint, fur);
  if (!far) {
    beadEyes(builder, [
      [0.034, 0.222, 0.438, 0.0225, [0.2, 0.15, 1]],
      [0.016, 0.182, 0.45, 0.0105, [0.1, 0, 1]],
      [0.044, 0.184, 0.443, 0.0095, [0.4, 0, 1]],
      [0.054, 0.268, 0.382, 0.019, [0.7, 0.7, 0.2]],
    ]);
    if (shaggy) {
      pelt(builder, belly, [0.195, 0.165, 0.25], {
        count: Math.round(420 * shaggy),
        length: 0.048,
        color: paint.hair,
        back: 0.95,
        width: 0.00072,
      });
      pelt(builder, [0, 0.19, 0.22], [0.15, 0.1, 0.2], {
        count: Math.round(130 * shaggy),
        length: 0.034,
        color: paint.hair,
        back: 0.9,
        under: 0.1,
        width: 0.00062,
      });
    }
  }
  const legs = dead ? SPIDER_LEGS.map(leg => drawnIn(leg, dead)) : SPIDER_LEGS;
  walkingLegs(builder, legs, {
    radii: [
      [0.036, 0.05, 0.036],
      [0.037, 0.036, 0.024],
      [0.023, 0.018, 0.011],
    ],
    sides: far ? 3 : 7,
    steps: far ? 1 : 3,
    bend: [0.05, 0.02, 0.02],
    hide: fur,
    hairs: far || !shaggy ? 0 : Math.round(26 * shaggy),
    hair: 0.076,
    hairWidth: 0.00095,
    hairLay: 0.9,
    hairColor: shade(paint.hair, 0.78),
    claws: far ? 0 : 0.02,
    color: (leg, k, u, a) => {
      // irregular mottled annulations varying per leg and face (darker dorsal saddles and joints, paler underside)
      const seed = leg.pair * 3.7 + leg.side * 1.9 + k * 5.3,
        top = sstep(-0.35, 0.45, Math.sin(a * Math.PI * 2)),
        blot = mottle(u * 8.5 + seed, a * 2.4 + k, seed * 0.7) * 0.65 + mottle(u * 20 + seed * 2, a * 5, k * 3.1) * 0.35,
        joint = sstep(0.16, 0, u) * 0.55 + sstep(0.8, 1, u) * (k === 2 ? 0.82 : 0.65),
        saddle = sstep(0.46, 0.72, blot) * (0.45 + 0.55 * top),
        dark = clamp(Math.max(saddle, joint) * (0.55 + 0.45 * top), 0, 0.88);
      return shade(blend(k === 2 ? shade(paint.ring, 0.82) : paint.ring, paint.mark, dark), 0.86 + 0.28 * blot);
    },
  });
  return builder.parts({ skinned: false, limbs: true });
}

/** A leg curled under the body, as a dead one's folds when nothing presses it out. */
function drawnIn(leg, much) {
  const { hip } = leg,
    out = [leg.toe[0] - hip[0], 0, leg.toe[2] - hip[2]],
    at = (share, up) => [hip[0] + out[0] * share, up, hip[2] + out[2] * share],
    to = (rest, folded) => rest.map((v, k) => v + (folded[k] - v) * much);
  return {
    ...leg,
    knee: to(leg.knee, at(0.34, 0.42)),
    ankle: to(leg.ankle, at(0.3, 0.09 + 0.02 * leg.pair)),
    toe: to(leg.toe, at(0.08, 0.02)),
  };
}
