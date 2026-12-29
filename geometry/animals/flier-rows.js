/**
 * What insects on the wing are made of: a row to each kind, and the wings and legs they share. The bodies are one long, head to +z, feet
 * on y = 0. Proportions are estimated from photographs.
 *
 * ```js
 * const colours = coloured(FLIERS.dragonfly, { belly: 0xa02818 }); // a red one
 * const legs = legLook(false, [0.02, 0.02, 0.02], 1, 8);
 * ```
 *
 * @level part
 * @need what a fly, a wasp, a dragonfly, a moth or a butterfly looks like, to alter one
 * @module
 */

import { HIDE } from './hide-tags.js';
import { legsOf } from './arthropod-parts.js';
import { lerp } from '../../math/numbers/scalar.js';
import { eased } from './hide-builder.js';
import { C } from '../builder/primitives.js';

const legsUnder = (height, reach, x = 0.1, z = 0.12) =>
  legsOf(
    [
      [x, height, z + 0.08, 38, reach, 0.4, height * 1.25, 0.74, height * 0.34],
      [x, height * 0.95, z, 88, reach * 0.95, 0.4, height * 1.25, 0.74, height * 0.34],
      [x, height * 0.95, z - 0.08, 140, reach * 1.25, 0.4, height * 1.3, 0.74, height * 0.34],
    ],
    0,
  );

/** Each kind's legs, how its wings beat (`wingsMotion`) and its colours (sRGB hex, which a world may give its own of). */
export const FLIERS = {
  // a stout two-winged fly: great eyes, a bristled chest, clear wings
  fly: {
    legs: legsUnder(0.2, 0.42),
    beat: {
      rate: 190,
      hinges: [[0.11, 0.36, 0.13]],
      swing: 1.15,
      mean: 0.1,
      twist: 0.9,
      blurred: true,
      hip: 0.2,
      closed: { sweep: [1.18], lift: 0.12, roof: 0.12 },
    },
    colours: { chest: 0x3a3c40, belly: 0x25282c, mark: 0x15161a, eye: 0x4a1410, leg: 0x1c1a18, wing: 0xb9bdba },
  },
  // a narrow-waisted wasp in its bands
  wasp: {
    legs: legsUnder(0.18, 0.46, 0.08, 0.1),
    beat: {
      rate: 120,
      hinges: [
        [0.09, 0.3, 0.17],
        [0.09, 0.29, 0.08],
      ],
      swing: 0.95,
      mean: 0.12,
      twist: 0.8,
      blurred: true,
      hip: 0.18,
      closed: { sweep: [1.36, 1.36], lift: 0.1, roof: 0.35 },
    },
    colours: { chest: 0x17130f, belly: 0x1b150f, mark: 0xd9a526, eye: 0x1a0f0a, leg: 0xc08a24, wing: 0xb08e55 },
  },
  // a thick furred moth with feathered feelers
  moth: {
    legs: legsUnder(0.16, 0.36),
    beat: {
      rate: 22,
      hinges: [
        [0.08, 0.27, 0.2],
        [0.08, 0.25, 0.08],
      ],
      swing: 1.05,
      mean: 0.15,
      twist: 0.55,
      lag: 0.35,
      hip: 0.16,
      closed: { sweep: [1.27, 1.0], lift: 0.08, roof: 0.42 },
    },
    colours: { fur: 0x8a7558, belly: 0x9c8767, wing: 0x8d7a5e, band: 0x4d3f2d, hind: 0xa89678, eye: 0x120d0a, leg: 0x6a563c },
  },
  // a slim butterfly with great wings and clubbed feelers
  butterfly: {
    legs: legsUnder(0.12, 0.34, 0.04, 0.14),
    beat: {
      rate: 9,
      hinges: [
        [0.05, 0.2, 0.2],
        [0.05, 0.19, 0.08],
      ],
      swing: 1.15,
      mean: 0.3,
      twist: 0.3,
      lag: 0.25,
      hip: 0.12,
      closed: { sweep: [0, 0], lift: 1.5, roof: 0 },
    },
    colours: { fur: 0x4a4338, belly: 0x6b614f, wing: 0xefece2, band: 0x3a352e, hind: 0xe9e3cf, eye: 0x1c1712, leg: 0x4a4338 },
  },
  // a dragonfly: all eyes before, a deep chest, a long thin hind body, and two pairs of narrow clear wings that beat in turn
  dragonfly: {
    legs: legsUnder(0.13, 0.34, 0.03, 0.05),
    beat: {
      rate: 34,
      hinges: [
        [0.04, 0.215, 0.345],
        [0.04, 0.21, 0.265],
      ],
      swing: 0.62,
      mean: 0.08,
      twist: 0.6,
      lag: 1.5,
      hip: 0.13,
      closed: { sweep: [0.06, -0.06], lift: -0.12, roof: 0.05 },
    },
    colours: { chest: 0x4c6b3a, belly: 0x2c5f86, mark: 0x15161a, eye: 0x2c5a4c, leg: 0x15130f, wing: 0xd2d6cf, spot: 0x3b2a18 },
  },
};

/**
 * A row's colours, linear, with a world's own over them.
 *
 * @param {object} form The row.
 */
export const coloured = (form, colours) => Object.fromEntries(Object.entries({ ...form.colours, ...colours }).map(([k, v]) => [k, C(v)]));

/**
 * One wing and its mirror: a sheet between its fore edge and its hind one, each from the hinge to the tip as [out, ahead] from the
 * hinge.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The body being built.
 * @param {number[]} hinge Where the wing is joined to the body, on the right.
 * @param {number[][]} fore The fore edge, from the hinge to the tip.
 * @param {number[][]} hind The hind one.
 * @param {object} o
 * @param {(u: number, v: number) => number[]} o.color u from hinge to tip, v from the fore edge to the hind one.
 * @param {number} o.across Pieces from the hinge to the tip.
 * @param {number} o.along Pieces from the fore edge to the hind one.
 * @param {number[][]} [o.veins] Where veins run.
 * @param {number[]} [o.stops] Where across it a row of points must lie.
 * @param {number} o.limb The number a shader moves it by.
 * @param {number} o.arch How far the sheet is arched.
 * @param {number} o.again How many times more each wing is drawn, for the blur of its beat.
 */
export function wings(builder, hinge, fore, hind, { across, along, color, veins, stops, limb, arch = 0.03, again = 0 }) {
  const STEPS = 8,
    ends = fore.at(-1).every((v, k) => v === hind.at(-1)[k]),
    curve = (points, other) => {
      // where the two edges meet at the tip the one is led on into the other, so that the tip is round and has no corner
      const line = eased(
        (ends ? [...points, other.at(-2)] : points).map(([x, z]) => [x, z, 0]),
        STEPS,
      ).slice(0, (points.length - 1) * STEPS + 1);
      return u => {
        const k = u * (line.length - 1),
          i = Math.min(line.length - 2, k | 0);
        return [lerp(line[i][0], line[i + 1][0], k - i), lerp(line[i][1], line[i + 1][1], k - i)];
      };
    },
    // how far out point c of a row is: they crowd towards the tip, where the outline turns
    out = c => 1 - (1 - c / along) ** 1.5,
    F = curve(fore, hind),
    H = curve(hind, fore);
  for (const side of [-1, 1])
    for (let ghost = 0; ghost <= again; ghost++)
      builder.grid(
        Array.from({ length: across + 1 }, (_, r) =>
          Array.from({ length: along + 1 }, (_, c) => {
            const u = out(c),
              v = r / across,
              f = F(u),
              h = H(u);
            return [
              side * (hinge[0] + lerp(f[0], h[0], v)),
              hinge[1] + arch * Math.sin(Math.PI * Math.min(1, v * 1.1)) * Math.sin(Math.PI * Math.min(1, u * 1.05)),
              hinge[2] + lerp(f[1], h[1], v),
            ];
          }),
        ),
        {
          flip: side > 0,
          limb: -(limb + ghost * 2),
          color: (r, c) => color(out(c), r / across),
          hide: (r, c) => {
            const u = out(c),
              v = r / across;
            return [u, v + 2 * veins, HIDE.wing, typeof stops === 'function' ? stops(u, v) : stops];
          },
        },
      );
}

/**
 * How the legs of a flier look: `thick` over a fly's.
 *
 * @param {boolean} far In a few triangles.
 * @param {number[]} color Linear colour.
 * @param {number} [hairs] How many stand on a leg.
 * @param {number[]} [hairColor] Their colour.
 * @returns {object} The look.
 */
export const legLook = (far, color, thick, hairs, hairColor) => ({
  radii: [
    [0.02 * thick, 0.03 * thick, 0.018 * thick],
    [0.018 * thick, 0.017 * thick, 0.013 * thick],
    [0.011 * thick, 0.009 * thick, 0.006 * thick],
  ],
  sides: far ? 3 : 6,
  steps: far ? 1 : 2,
  hairs: far ? 0 : hairs,
  hair: 0.045,
  hairColor,
  claws: far ? 0 : 0.014,
  hide: [70, 0.5, HIDE.chitin, 0.5],
  color: () => color,
});
