/**
 * Green indoors: the arching leaves of a plant in a pot, and stems that hang over an edge with their leaves on them.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { archingLeaves, hangingStems } from 'roamwright/geometry/props/house-plant.js';
 *
 * const green = new GeometryBuilder();
 * archingLeaves(green, { high: 1.6, leaves: 26 }); // a tall one with broad leaves on stalks
 * archingLeaves(green, { high: 0.5, leaves: 30, stalk: 0, broad: 0.08 }); // blades from the ground, as a spider plant has
 * hangingStems(green, { wide: 2, long: 1.4 }); // ivy over a rail
 * ```
 *
 * @level part
 * @need a plant in a pot, ivy that hangs from a balcony or a shelf
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';

const NEXT = Math.PI * (3 - Math.sqrt(5)), // from one leaf to the next round the plant
  BLADE = [
    [0, 0.12],
    [0.3, 0.86],
    [0.62, 1],
    [0.86, 0.6],
    [1, 0],
  ]; // a leaf's outline: how far along it, and its breadth there // prettier-ignore

// A leaf along a line of points, broad to both sides of it, seen from above and below.
function blade(builder, points, across, broad, tone) {
  const rows = points.map((point, i) => [-1, 1].map(side => point.map((value, k) => value + side * across[k] * broad * BLADE[i][1])));
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[a, b], [d, c]] = [rows[i], rows[i + 1]],
      along = points[i + 1].map((value, k) => value - points[i][k]),
      up = [along[2] * across[1] - along[1] * across[2], along[0] * across[2] - along[2] * across[0], along[1] * across[0] - along[0] * across[1]], // prettier-ignore
      size = (Math.hypot(...up) || 1) * (up[1] < 0 ? -1 : 1),
      normal = up.map(value => value / size),
      shade = dim(tone, 0.72 + 0.34 * (i / rows.length));
    // lit from above on both sides, as thin leaves let the light through
    for (const corner of [a, b, c, a, c, d, a, c, b, a, d, c]) builder.raw(...corner, ...normal, ...shade);
  }
}

/** Leaves that rise from one foot and bow outwards, on stalks or without. Joint: `heart`, the middle of them. */
export const archingLeaves = definePart(
  'archingLeaves',
  {
    high: [1.2, 0.05, 8, 'm'],
    wide: [null, 0.05, 8, 'm'], // eight tenths of its height, if not said
    leaves: [22, 1, 200],
    stalk: [0.55, 0, 0.9, 'times'], // how much of its reach a leaf's stalk is; none, and they are blades from the ground
    broad: [0.36, 0.02, 1, 'times'], // half a leaf's breadth against its length
    leaf: [[0x3f6a34, 0x4c7a3a, 0x37602f]], // a colour, or a list of them
    stem: [0x5c6b38],
    foot: [0.05, 0, 1, 'm'], // how far from the middle they come out of the earth
  },
  (into, own) => {
    const { high, leaves, stalk, broad, leaf, stem, foot, detail, seed } = own,
      wide = own.wide ?? high * 0.8,
      chance = mulberry32(seed),
      tones = [leaf].flat(),
      count = detail ? Math.ceil(leaves / 2) : leaves;
    within(into, 'leaf', own, builder => {
      for (let i = 0; i < count; i++) {
        const old = (i + 0.5) / count, // the first ones are the oldest: they stand lowest and farthest out
          angle = i * NEXT + chance() * 0.5,
          [sin, cos] = [Math.sin(angle), Math.cos(angle)],
          reach = (wide / 2) * (1.05 - 0.72 * old) * (0.85 + 0.3 * chance()),
          rise = high * (0.42 + 0.58 * old) * (0.88 + 0.12 * chance()),
          // up first, then out, and at last down again
          at = share => {
            const out = foot + (reach - foot) * share ** 1.5,
              up = rise * (Math.sin(share * 2.05) / Math.sin(1.57)) * (stalk ? 1 : 0.96);
            return [sin * out, up, cos * out];
          },
          from = stalk,
          points = BLADE.map(([along]) => at(from + (1 - from) * along)),
          long = points.slice(1).reduce((sum, point, k) => sum + Math.hypot(...point.map((value, axis) => value - points[k][axis])), 0);
        if (stalk) limb(builder, [0, stalk * 0.5, stalk].map(at), { thick: 0.006 + high * 0.007, tip: 0.6, sides: 3, chance }, C(stem));
        blade(builder, points, [cos, 0, -sin], long * broad, C(pickR(chance, tones), 0.12, chance));
      }
    });
    return { heart: standAt(own, [0, high * 0.6, 0], wide, wide) };
  },
);

/** Stems side by side that hang from an edge, their leaves close along them; they hang down from the joint, before it. Joint: `heart`, the middle of the edge. */
export const hangingStems = definePart(
  'hangingStems',
  {
    wide: [1.2, 0, 60, 'm'], // along the edge
    long: [1, 0.05, 20, 'm'], // the longest
    stems: [null, 1, 600], // nine to a metre, if not said
    leaf: [[0x35552c, 0x456a35, 0x2d4a28]],
    leafLong: [0.07, 0.01, 0.6, 'm'],
    close: [0.045, 0.01, 1, 'm'], // from one to the next
    out: [0.06, 0, 1, 'm'], // how far before the edge they hang
    stem: [0x4a3f2a],
  },
  (into, own) => {
    const { wide, long, leaf, leafLong, close, out, stem, detail, seed } = own,
      chance = mulberry32(seed),
      tones = [leaf].flat(),
      stems = own.stems ?? Math.max(1, Math.round(wide * 9));
    within(into, 'leaf', own, builder => {
      for (let i = 0; i < stems; i++) {
        const x = ((i + 0.5) / stems - 0.5) * wide,
          length = long * (0.3 + 0.7 * chance() ** 1.4),
          sway = (chance() - 0.5) * 0.16,
          phase = chance() * TAU,
          front = out * (0.6 + 0.8 * chance()),
          at = down => [x + sway * down + 0.02 * Math.sin(phase + down * 7), 0.03 - down, front * Math.min(1, down * 8 + 0.2)],
          step = close * (detail ? 2.2 : 1);
        limb(builder, [0, 0.35, 0.7, 1].map(share => at(share * length)), { thick: 0.004, tip: 0.4, sides: 3, chance }, C(stem)); // prettier-ignore
        for (let down = 0; down < length; down += step * (0.7 + 0.6 * chance())) {
          const [ax, ay, az] = at(down),
            angle = (chance() - 0.5) * 2.6,
            reach = leafLong * (detail ? 1.5 : 1) * (0.65 + 0.6 * chance()) * (1 - 0.4 * (down / length)),
            [sin, cos] = [Math.sin(angle), Math.cos(angle)],
            points = BLADE.map(([along]) => [ax + sin * reach * along, ay - reach * along * (0.5 + 0.4 * along), az + cos * reach * along * 0.7]); // prettier-ignore
          blade(builder, points, [cos, 0, -sin], reach * 0.42, C(pickR(chance, tones), 0.16, chance));
        }
      }
    });
    return { heart: standAt(own, [0, 0, 0], wide, out) };
  },
);
