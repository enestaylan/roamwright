/**
 * Where something has gone through a wall: a hole with the broken ends of its courses, the dark behind it, and its bricks on the ground before it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { holeThrough } from 'roamwright/geometry/props/wall-hole.js';
 *
 * holeThrough(new GeometryBuilder(), { wide: 2.4, high: 2, brick: [0.5, 0.25, 0.3], stone: 0xb9ad98, fallen: 30 }); // a wall of blocks
 * ```
 *
 * @level part
 * @need a hole broken through a wall, with its bricks lying before it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

/**
 * A hole that something has gone through a wall of bricks or blocks: the dark behind it, the broken ends of its courses round it, and what has
 * fallen out before it. It lies on the wall's face, which looks to +z. Joint: `through`, the middle of the hole.
 */
export const holeThrough = definePart(
  'holeThrough',
  {
    wide: [2, 0.1, 30, 'm'],
    high: [2.1, 0.1, 30, 'm'],
    up: [1.08, -5, 40, 'm'], // how high its middle is
    ragged: [0.12, 0, 0.5],
    brick: [[0.24, 0.075, 0.12]], // long, high and deep, metres
    out: [0.05, 0, 2, 'm'], // how far its broken edge stands out of the wall
    fallen: [80, 0, 800],
    reach: [1.8, 0.1, 40, 'm'], // how far those lie from its foot
    heap: [0.35, 0, 5, 'm'], // and how high under the hole
    stone: [[0xa4573d, 0x9b5039, 0xb8a78c]],
    dark: [0x100d0a],
  },
  (into, own) => {
    const { wide, high, up, ragged, brick, out, fallen, reach, heap, stone, dark, detail, seed } = own,
      [long, tall, deep] = brick,
      chance = mulberry32(seed),
      tones = [stone].flat(),
      tint = () => C(tones[Math.floor(chance() * tones.length)], 0.16, chance),
      block = (builder, [x, y, z], [cx, cy, cz], share = 1) =>
        timber(
          builder,
          [x - (cx * long * share) / 2, y - (cy * long * share) / 2, z - (cz * long * share) / 2],
          [x + (cx * long * share) / 2, y + (cy * long * share) / 2, z + (cz * long * share) / 2],
          {
            wide: deep,
            thick: tall,
            across: [-cz, 0, cx],
            ease: detail ? 0 : tall * 0.1,
            step: Infinity,
            seed: 1 + Math.floor(chance() * 1e6),
          },
          tint(),
        ),
      half = y => (wide / 2) * Math.sqrt(Math.max(0, 1 - ((2 * y) / high) ** 2)); // of the hole, so far over its middle
    within(into, 'stone', own, builder => {
      const [points, swells] = [detail ? 12 : 26, [chance() * TAU, chance() * TAU]],
        edge = Array.from({ length: points }, (_, i) => {
          const a = (i / points) * TAU,
            strays = 1 + ragged * (0.6 * Math.sin(3 * a + swells[0]) + 0.4 * Math.sin(7 * a + swells[1]));
          return [Math.cos(a) * (wide / 2) * strays, Math.max(0, up + Math.sin(a) * (high / 2) * strays), 0.004, 0, 0, 1, 1];
        });
      writeShared(builder, [[0, up, 0.004, 0, 0, 1, 1], ...edge], edge.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % points)]), C(dark)); // prettier-ignore
      // the courses round it, each broken off at a length of its own, those overhead in a rough arch
      const rows = Math.ceil(high / tall / 2);
      for (let row = -rows; row <= rows; row++) {
        const y = row * tall;
        if (up + y < tall * 0.6) continue;
        for (const side of [-1, 1]) {
          const from = Math.max(half(y), Math.abs(y) > high * 0.46 ? 0 : 0.02) * (1 + (chance() - 0.5) * 2 * ragged);
          for (let k = 0; k < (Math.abs(y) > high * 0.4 ? 4 : 2); k++) {
            const share = k ? 1 : 0.45 + 0.55 * chance(),
              x = side * (from + long * (k + share / 2 - 0.35));
            block(
              builder,
              [x, up + y, out * (0.15 + 0.85 * chance()) - deep / 2],
              [Math.cos((chance() - 0.5) * 0.2), (chance() - 0.5) * 0.12, 0],
              share,
            );
          }
        }
      }
      for (let i = 0; i < fallen; i++) {
        const turn = (chance() - 0.5) * Math.PI,
          far = Math.sqrt(chance()),
          x = Math.sin(turn) * far * reach,
          z = 0.1 + Math.cos(turn) * far * reach * 0.8,
          lies = chance() * TAU,
          bed = heap * (1 - far) ** 1.4,
          tips = (chance() - 0.5) * (0.25 + (1.1 * bed) / Math.max(0.01, heap));
        block(builder, [x, tall / 2 + bed * chance() + Math.abs(tips) * long * 0.55, z], [Math.cos(lies) * Math.cos(tips), Math.sin(tips), Math.sin(lies) * Math.cos(tips)], chance() < 0.3 ? 0.55 : 1); // prettier-ignore
      }
    });
    return { through: standAt(own, [0, up, 0], wide, undefined, { high }) };
  },
);
