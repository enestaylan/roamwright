/**
 * Leaves on a bough, for a tree that is written into the same shape as what stands about it: a clump of single leaves near by, and one soft
 * mass of them from afar. (The trees of a wood, drawn by the thousand, are `growTree`'s: geometry/plants/tree-grow.js.)
 *
 * ```js
 * import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';
 * import { leafClump } from 'roamwright/geometry/props/leaf-parts.js';
 *
 * const { boughs } = bole(into, { high: 5, thick: 0.4, boughs: 6, top: 'whole' });
 * for (const fits of boughs) leafClump(into, { at: bough(into, { at: fits.at, fits }).tip.at, wide: 1.8, leaf: 0x5a6a34 });
 * ```
 *
 * @level part
 * @need leaves on a tree or a shrub of my own, a dry palm frond on the ground
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { fallenPalmFrond } from '../shapes/fallen-frond.js';
import { standAt, within } from './craft.js';
import { ringed, unround } from './limb.js';

const SIDES = 11,
  RINGS = 6,
  TURN = Math.PI * (3 - Math.sqrt(5)); // from one leaf to the next round the clump, so that no two rows form

/** A clump of leaves round its joint. Joint: `heart`, its middle. */
export const leafClump = definePart(
  'leafClump',
  {
    wide: [1.6, 0.05, 40, 'm'],
    high: [null, 0.05, 40, 'm'], // seven tenths of that, if not said
    leaf: [0x56652f], // a colour, or a list of them: each clump is of one
    mottled: [0.14, 0, 0.6],
    long: [0.24, 0.02, 2, 'm'], // one leaf
    full: [1, 0.05, 3], // how close they hang: under one the sky shows through
    droops: [0.4, -1, 1], // how far they hang
  },
  (into, own) => {
    const { wide, leaf, mottled, long, full, droops, detail, seed } = own,
      high = own.high ?? wide * 0.7,
      chance = mulberry32(seed),
      tones = [leaf].flat(),
      color = C(tones.length > 1 ? pickR(chance, tones) : tones[0], mottled, chance),
      bulge = unround(chance, 0.2, 2),
      lobes = unround(chance, 0.16, 3),
      size = long * (detail ? 2 : 1),
      // the mass: dark within, for the eye to rest on behind the leaves
      mass = detail > 1 ? 1 : 0.74,
      ragged = detail > 1 ? 0.5 : 0.24; // how torn its outline is
    within(into, 'leaf', own, builder => {
      if (detail > 1 || full >= 0.7)
        ringed(
          builder,
          Array.from({ length: RINGS + 1 }, (_, i) => {
            const down = (1 - i / RINGS) * Math.PI;
            return Array.from({ length: SIDES }, (__, k) => {
              const a = (k / SIDES) * TAU,
                out = Math.sin(down) * bulge(a) * (1 - ragged / 2 + ragged * chance()) * mass;
              return [
                (Math.sin(a) * out * wide) / 2,
                (Math.cos(down) * high * mass * lobes(a + down) * (1 - ragged / 3 + ragged * 0.66 * chance())) / 2,
                (Math.cos(a) * out * wide) / 2,
                (detail > 1 ? lerp(0.45, 1.15, i / RINGS) : lerp(0.32, 0.62, i / RINGS)) * (0.88 + 0.24 * chance()),
              ];
            });
          }),
          color,
        );
      if (detail > 1) return;
      const count = Math.min(900, Math.round((full * 4.2 * wide * high) / size ** 2));
      for (let i = 0; i < count; i++) {
        const rise = 1 - (2 * (i + 0.5)) / count,
          a = i * TURN,
          ring = Math.sqrt(1 - rise * rise),
          out = [Math.sin(a) * ring, rise, Math.cos(a) * ring],
          depth = lerp(0.6, 1.02, chance() ** 0.8) * lerp(bulge(a), 1, Math.abs(rise)),
          spot = [(out[0] * depth * wide) / 2, (out[1] * depth * high) / 2, (out[2] * depth * wide) / 2],
          turn = a + (chance() - 0.5) * 2.4,
          fall = -droops * (0.4 + chance()) + 0.3 * rise,
          along = [Math.sin(turn) * Math.cos(fall), Math.sin(fall), Math.cos(turn) * Math.cos(fall)],
          half = size * (0.24 + 0.1 * chance()),
          across = [Math.cos(turn) * half, (chance() - 0.5) * half, -Math.sin(turn) * half],
          reach = size * (0.75 + 0.5 * chance()),
          tone = dim(color, lerp(0.6, 1.2, (rise + 1) / 2) * (0.8 + 0.4 * chance())),
          corners = [
            spot,
            spot.map((value, k) => value + along[k] * reach * 0.45 + across[k]),
            spot.map((value, k) => value + along[k] * reach - (k === 1 ? reach * 0.12 : 0)),
            spot.map((value, k) => value + along[k] * reach * 0.45 - across[k]),
          ],
          // lit as the mass is, or every leaf would flicker by itself
          facing = [out[0] * 0.8, out[1] * 0.6 + 0.4, out[2] * 0.8];
        for (const [p, q, r] of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) for (const k of [p, q, r]) builder.raw(...corners[k], ...facing, ...tone); // prettier-ignore
      }
    });
    return { heart: standAt(own, [0, 0, 0], wide, wide) };
  },
);

/** A dry palm frond on the ground, its rib along its front. Joint: `heart`, its middle. */
export const palmFrond = definePart(
  'palmFrond',
  {
    long: [2.4, 0.2, 8, 'm'],
    wide: [0.8, 0.05, 4, 'm'], // from tip to tip of its leaflets, where they are longest
    leaf: [0x8a7a4c],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    within(into, 'cloth', own, builder => fallenPalmFrond(builder, own.long, own.wide / 2, C(own.leaf, own.vary, mulberry32(own.seed))));
    return { heart: standAt(own, [0, 0, 0], own.wide, own.long) };
  },
);
