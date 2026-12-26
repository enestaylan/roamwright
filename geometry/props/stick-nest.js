/**
 * A nest of sticks on the ground or a height, of any size: a mound, stems woven round it from its foot to its rim, and a hollow of trodden earth
 * within the rim. What lies in it, eggs, bones, a hoard, is set at its joint `hollow`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { stickNest } from 'roamwright/geometry/props/stick-nest.js';
 *
 * const { hollow } = stickNest(new GeometryBuilder(), { wide: 2.8, high: 0.8 }); // a stork's; hollow.at, and how wide it is
 * ```
 *
 * @level part
 * @need the nest of a large bird, a dragon or a swamp beast, on the ground, a tower or a crag
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb, ringed } from './limb.js';

/** The nest, its foot on its joint. Joints: `hollow`, the floor within its rim, and `rim`, over which one looks in. */
export const stickNest = definePart(
  'stickNest',
  {
    wide: [2.8, 0.05, 80, 'm'], // over all, at its foot
    high: [0.8, 0.02, 30, 'm'], // to its rim
    deep: [0.24, 0, 0.9], // how far its hollow lies under the rim, a share of its height
    mouth: [0.62, 0.2, 1], // how wide the rim is beside the foot
    sticks: [230, 0, 6000],
    thick: [0.06, 0.001, 1, 'm'],
    unruly: [0.35, 0, 1], // how far their ends stand out of the weave
    wood: [[0x886337, 0x886337, 0xb89951]], // by turns
    earth: [0x867151],
    trodden: [0x745339], // the earth of its hollow
    mottled: [0.2, 0, 0.6],
  },
  (into, own) => {
    const { wide, high, deep, mouth, thick, unruly, wood, earth, trodden, mottled, detail, seed } = own,
      chance = mulberry32(seed),
      sides = [22, 14, 8][detail],
      foot = wide / 2,
      rim = foot * mouth,
      floor = high * (1 - deep),
      out = up => lerp(foot, rim, Math.min(1, up) ** 0.8), // of the mound, by the share of its height
      uneven = Array.from({ length: sides }, () => 0.94 + 0.12 * chance()),
      ring = (radius, y, tone = 1) =>
        Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * TAU;
          return [Math.sin(a) * radius * uneven[i], y, Math.cos(a) * radius * uneven[i], tone * (0.92 + 0.16 * chance())];
        }),
      count = Math.round(own.sticks / (1 + detail));
    within(into, 'cloth', own, builder => {
      ringed(builder, [ring(foot * 0.94, -0.08 * high), ring(out(0.3) * 0.94, high * 0.3), ring(out(0.7) * 0.93, high * 0.7), ring(rim * 0.95, high * 0.96), ring(rim * 0.8, high * 0.93, 0.8)], C(earth)); // prettier-ignore
      ringed(builder, [ring(rim * 0.82, high * 0.94, 0.75), ring(rim * 0.62, floor + high * 0.04, 0.9), ring(0, floor)], C(trodden));
    });
    within(into, 'wood', own, builder => {
      for (let i = 0; i < count; i++) {
        const up = chance() ** 0.8, // more of them towards the rim
          a = i * 2.4 + chance() * 0.32,
          long = foot * lerp(0.45, 1, chance()),
          turn = long / Math.max(out(up), 0.01) / 2,
          stray = () => 1 + (chance() - 0.25) * unruly * 0.4,
          bend = [-1, 0, 1].map(k => {
            const at = a + k * turn,
              r = out(up) * (k ? stray() : 1.02);
            return [
              Math.sin(at) * r,
              Math.max(0.02 * high, high * (up + k * 0.07 * (i % 2 ? 1 : -1) + (chance() - 0.5) * 0.1 * unruly)),
              Math.cos(at) * r,
            ];
          });
        limb(builder, bend, { thick: thick * lerp(0.45, 1.3, chance()), tip: 0.45, sides: detail ? 3 : 5, chance }, C(wood[i % wood.length], mottled, chance)); // prettier-ignore
      }
    });
    return { hollow: standAt(own, [0, floor, 0], rim * 1.2, rim * 1.2), rim: standAt(own, [0, high, 0], rim * 2, rim * 2) };
  },
);
