/**
 * A flake broken off something hard and brittle, as a tool, a weapon or a find: its broken faces, its fresh edges and its point.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { flake } from 'roamwright/geometry/props/flake-part.js';
 *
 * const { tip } = flake(new GeometryBuilder(), { long: 0.2, stone: 0x2c2f38, seed: 4 });
 * ```
 *
 * @level part
 * @need a flint flake, a shard of glass or obsidian, a splinter of a broken blade
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { builderOf, within } from './craft.js';

/**
 * A long flake broken off something hard and brittle: flint, glass, obsidian, a metal that shatters. Every break is a flat face of its own,
 * some of them lighter where they are fresh. It lies along the way it points. Joint: `tip`.
 */
export const flake = definePart(
  'flake',
  {
    long: [0.13, 0.01, 3, 'm'],
    wide: [0.032, 0.003, 1, 'm'],
    thick: [0.02, 0.002, 0.6, 'm'],
    faces: [5, 3, 9], // round it
    breaks: [5, 2, 14], // along it
    rough: [0.3, 0, 0.8], // how far its edges stray from a smooth leaf
    stone: [0x3f3b38],
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, wide, thick, faces, rough, detail, seed } = own,
      breaks = detail === 2 ? 2 : own.breaks,
      chance = mulberry32(seed),
      stray = () => (chance() - 0.5) * 2 * rough,
      starts = Array.from({ length: faces }, (_, i) => ((i + stray() * 0.5) / faces) * TAU),
      rings = Array.from({ length: breaks + 1 }, (_, k) => {
        const t = k / breaks,
          leaf = 0.34 + 0.66 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.8 * t) ** 0.8),
          full = k === breaks ? 0.1 : leaf,
          skew = k === breaks ? 0 : stray() * 0.14;
        return starts.map(a => {
          const r = full * (1 + stray() * 0.6);
          return [
            Math.sin(a) * thick * 0.5 * r,
            Math.cos(a) * wide * 0.5 * r + skew * wide,
            long * Math.min(1, Math.max(0, t + (stray() * 0.35 + (k ? 0 : 0.12 * Math.cos(a))) / breaks)),
          ];
        });
      }),
      stone = paint(builderOf(into, own.stuff), own.stone);
    within(into, own.stuff, own, builder => {
      const face = (a, b, c, tone) => {
          const [u, v] = [b, c].map(corner => corner.map((value, i) => value - a[i])),
            n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            size = Math.hypot(...n);
          if (size < 1e-12) return;
          for (const corner of [a, b, c]) builder.raw(...corner, ...n.map(value => value / size), ...stone.map(value => value * tone));
        },
        first = builder.count / 3,
        shade = () => 0.84 + 0.36 * chance();
      for (let k = 0; k < breaks; k++)
        for (let i = 0; i < faces; i++) {
          const next = (i + 1) % faces,
            [a, b, c, d] = [rings[k][i], rings[k][next], rings[k + 1][next], rings[k + 1][i]];
          face(a, d, c, shade());
          face(a, c, b, shade());
        }
      for (let i = 1; i + 1 < faces; i++) {
        face(rings[0][0], rings[0][i], rings[0][i + 1], 0.8);
        face(rings[breaks][0], rings[breaks][i + 1], rings[breaks][i], 1.1);
      }
      builder.triangles(
        first,
        Array.from({ length: builder.count / 3 - first }, (_, k) => k),
      );
    });
    return { tip: jointAt(own, long) };
  },
);
