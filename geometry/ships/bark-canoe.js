/**
 * A canoe of bark sewn over ribs, as it lies ashore or floats: a skin in strips with its seams, gunwales lashed along both sides, a keel inside, close
 * ribs and thwarts, and both its ends turned up. One that has been stove in is torn through its belly.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { barkCanoe } from 'roamwright/geometry/ships/bark-canoe.js';
 *
 * barkCanoe(new GeometryBuilder(), { long: 4.4, wide: 0.96, torn: [0.42] }); // along z, a hole in it
 * ```
 *
 * @level part
 * @need a bark canoe, a skin boat or a light boat of hide over ribs, whole or stove in
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from '../props/craft.js';
import { limb } from '../props/limb.js';

const INSIDE = 0.62; // how dark her inside is beside her skin

/** She lies along z, the lowest of her belly on the ground. Joints: `thwarts`, the middle of each; `solids`, what stops a visitor. */
export const barkCanoe = definePart(
  'barkCanoe',
  {
    long: [4.4, 0.8, 30, 'm'],
    wide: [0.96, 0.2, 6, 'm'],
    deep: [0.42, 0.08, 3, 'm'], // amidships, from her rail to her belly
    ends: [0.23, 0, 3, 'm'], // how much higher her ends are turned up
    full: [2.4, 1, 8], // how far her breadth is carried towards her ends
    strips: [10, 4, 40], // of bark, from rail to rail
    ribs: [9, 0, 60],
    thwarts: [2, 0, 12],
    torn: [[]], // where along her she is torn through, shares of her length from her bow
    tear: [0.09, 0.01, 0.4], // how far a hole reaches along her to each side, a share of her length
    bark: [0xb58b61],
    wood: [0x75513a],
    vary: [0.16, 0, 1],
  },
  (into, own) => {
    const { long, wide, deep, ends, full, strips, ribs, thwarts, torn, tear, vary, detail } = own,
      chance = mulberry32(own.seed),
      bark = C(own.bark),
      wood = C(own.wood),
      // across from rail to rail, along from her bow
      hull = (u, v) => {
        const a = u * 2 - 1,
          b = v * 2 - 1;
        return [
          (wide / 2) * a * (1 - Math.abs(b) ** full),
          deep * (0.87 * a * a + 0.13 * Math.abs(a)) + (deep * 0.12 + ends) * b * b * Math.abs(b),
          (b * long) / 2,
        ];
      },
      rows = detail ? 7 : 14,
      line = (from, many) => Array.from({ length: many + 1 }, (_, i) => from(i / many)),
      stick = (points, thick) =>
        within(into, 'wood', own, builder => limb(builder, points, { thick, tip: 1, sides: detail ? 3 : 5, chance }, wood));
    within(into, 'wood', own, builder => {
      for (let i = 0; i < strips; i++) {
        const tone = bark.map(value => value * (1 + (chance() - 0.5) * 2 * vary)),
          back = tone.map(value => value * INSIDE),
          low = 1 - Math.abs((2 * (i + 0.5)) / strips - 1); // 1 at her belly, 0 at her rails
        // what is left of the strip between her holes, whose edges are ragged from strip to strip
        let from = 0;
        for (const hole of [...torn].sort((a, b) => a - b)) {
          const half = low < 0.3 ? 0 : tear * (0.5 + low) * (0.65 + 0.7 * chance());
          if (half) sheet(builder, i, from, hole - half, tone, back);
          if (half) from = hole + half;
        }
        sheet(builder, i, from, 1, tone, back);
      }
    });
    function sheet(builder, i, from, to, tone, back) {
      if (to - from < 0.01) return;
      const lap = 0.12; // each strip a little over the next, so that a seam shows
      sampleSurface(
        builder,
        1,
        Math.max(1, Math.round(rows * (to - from))),
        (u, v) => {
          const [x, y, z] = hull((i + u * (1 + lap)) / (strips + lap), from + v * (to - from));
          return [x, y - 0.004 * u, z];
        },
        tone,
        { back },
      );
    }
    for (const side of [0, 1]) stick(line(v => hull(side, v), rows), 0.035); // prettier-ignore
    const whole = v => torn.every(hole => Math.abs(hole - v) > tear * 0.9),
      over = (u, v) => hull(u, v).map((value, k) => value + (k === 1 ? 0.014 : 0));
    for (let i = 0; i < rows; i++) if (whole((i + 0.5) / rows)) stick([over(0.5, i / rows), over(0.5, (i + 1) / rows)], 0.05);
    for (let i = 0; i < ribs; i++) {
      const v = (i + 1) / (ribs + 1);
      if (whole(v)) stick(line(u => over(u, v), detail ? 4 : 8), 0.022); // prettier-ignore
    }
    const seats = Array.from({ length: thwarts }, (_, i) => (thwarts > 1 ? 0.2 + (0.62 * i) / (thwarts - 1) : 0.5));
    for (const v of seats) stick([hull(0.04, v), hull(0.96, v)], 0.049);
    return {
      thwarts: seats.map(v => standAt(own, [0, hull(0.04, v)[1], hull(0.5, v)[2]], hull(1, v)[0] * 1.8, 0.05)),
      solids: [standAt(own, [0, 0, 0], wide * 0.92, long * 0.94)],
    };
  },
);
