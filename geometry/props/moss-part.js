/**
 * Moss where it is wet: low soft cushions of it, over a piece of ground or round the rim of a pool.
 *
 * ```js
 * import { mossCushions } from 'roamwright/geometry/props/moss-part.js';
 *
 * mossCushions(into, { wide: 3, ring: true, count: 9, moss: [0x55603a, 0x4a5a33] }); // round a pool three metres wide
 * ```
 *
 * @level part
 * @need cushions of moss round a pool, a spring or a flagstone
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

const PILLOW = { sides: [18, 12, 8], rows: [5, 4, 3], sunk: 0.05 }; // of one cushion: its corners by how near it is seen, and metres its edge is in the ground

/**
 * Cushions of moss: low domes, soft and lumpy, each ending in a ragged edge in the ground, together in a mat or, `ring`, round the rim of something (a pool, a
 * spring, a flagstone).
 */
export const mossCushions = definePart(
  'mossCushions',
  {
    wide: [1, 0.05, 60, 'm'], // the ground they lie on
    deep: [null, 0.05, 60, 'm'], // as wide, if not said
    count: [4, 1, 60],
    ring: [false], // round its rim, not over the whole of it
    least: [0.4, 0.05, 10, 'm'], // how wide the smallest is, and the largest
    most: [0.9, 0.05, 10, 'm'],
    tall: [0.24, 0.02, 1], // how high each stands, a share of its breadth
    ragged: [0.2, 0, 0.6], // how far its edge runs in and out, a share of its reach
    moss: [0x55603a], // one colour, or several of which each cushion has one
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in; `true`, as its site knows it. Level if not said
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, count, ring, least, most, tall, ragged, detail, stuff } = own,
      deep = own.deep ?? wide,
      groundAt = own.groundAt === true ? into.groundAt : own.groundAt,
      frame = own.at ?? new Matrix4(),
      foot = new Vector3(),
      lies = (x, z) => {
        if (!groundAt) return 0;
        foot.set(x, 0, z).applyMatrix4(frame);
        return groundAt(foot.x, foot.z) - foot.y;
      },
      colours = [own.moss].flat(),
      chance = mulberry32(own.seed);
    within(into, stuff, own, builder => {
      for (let i = 0; i < count; i++) {
        const size = lerp(least, most, chance()),
          angle = ((i + chance() * 0.7) / count) * TAU,
          out = ring ? 0.94 + chance() * 0.16 : Math.sqrt((i + chance() * 0.6) / count) * 0.62,
          [cx, cz] = [Math.sin(angle) * out * (wide / 2), Math.cos(angle) * out * (deep / 2)],
          long = 0.75 + chance() * 0.5,
          turn = chance() * TAU,
          waves = [2, 3, 5, 9].map((times, n) => ({ times, by: chance() * TAU, far: ragged / (n + 1.6) })),
          lumps = chance() * TAU,
          tone = C(colours[i % colours.length], 0.1, chance);
        sampleSurface(
          builder,
          PILLOW.sides[detail],
          PILLOW.rows[detail],
          (u, v) => {
            const way = u * TAU,
              far = (1 + waves.reduce((sum, { times, by, far: swing }) => sum + swing * Math.sin(times * way + by), 0)) * v * (size / 2),
              [px, pz] = [Math.sin(way) * far * long, (Math.cos(way) * far) / long],
              [x, z] = [cx + px * Math.cos(turn) + pz * Math.sin(turn), cz - px * Math.sin(turn) + pz * Math.cos(turn)],
              lump = 1 + 0.16 * Math.sin((px / size) * 13 + lumps) * Math.cos((pz / size) * 11 + lumps * 2);
            return [x, lies(x, z) + tall * size * lump * Math.sqrt(Math.max(0, 1 - v ** 2.4)) - PILLOW.sunk * v ** 3, z];
          },
          // darker and wetter towards the foot
          (u, v) => dim(tone, (1.12 - 0.5 * v ** 2) * (0.92 + 0.16 * chance())),
          { blend: true },
        );
      }
    });
    return { top: standAt(own, [0, tall * most, 0], wide * 0.5, deep * 0.5) };
  },
);
