/**
 * What is cooked and served: a fish, a roast fowl, cut meat. Each lies on whatever it is put on, a dish, a grill or a board.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fish, roastFowl } from 'roamwright/geometry/props/meal-parts.js';
 *
 * const into = new GeometryBuilder();
 * fish(into, { long: 0.3, skin: 0x8a9298 });
 * roastFowl(into, {});
 * ```
 *
 * @level part
 * @need a fish, a roast bird or slices of meat for a table or a market's board
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { bentRod, turned } from './turned.js';
import { flatPiece } from './timber.js';

// A body laid along x from its rings `[along, half high, half deep, middle's height, tone]`, round.
function along(builder, rings, sides, color) {
  const corners = [],
    triangles = [];
  rings.forEach(([x, high, deep, y, tone = 1], i) => {
    const before = rings[Math.max(0, i - 1)],
      after = rings[Math.min(rings.length - 1, i + 1)],
      run = after[0] - before[0] || 1,
      narrows = (before[1] - after[1]) / run;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2,
        up = Math.cos(angle),
        out = Math.sin(angle),
        long = Math.hypot(narrows, up, out);
      corners.push([x, y + up * high, out * deep, narrows / long, up / long, out / long, tone * (0.86 + 0.14 * up)]);
    }
    if (!i) return;
    for (let k = 0; k < sides; k++) {
      const [a, b] = [(i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides)];
      triangles.push(a, b, b + sides, a, b + sides, a + sides);
    }
  });
  writeShared(builder, corners, triangles, color);
}

/** A whole fish on its side, its head to +x: fresh, or baked, its flesh showing where it is opened. Joint: `top`. */
export const fish = definePart(
  'fish',
  {
    long: [0.3, 0.03, 3, 'm'],
    broad: [0.3, 0.08, 1, 'times'], // from back to belly, beside its length
    thick: [0.15, 0.03, 0.6, 'times'],
    opened: [0, 0, 1], // how much of its side is cut open
    skin: [0x7d858a],
    flesh: [0xaa3c2b],
    eye: [0x16130f],
    fin: [null], // null, a darker skin
  },
  (into, own) => {
    const { long, thick, opened, skin, flesh, fin, detail } = own,
      half = (long * own.broad) / 2,
      flat = (long * thick) / 2,
      color = C(skin),
      edge = fin === null ? color.map(value => value * 0.6) : C(fin);
    within(into, 'cloth', own, builder => {
      const outline = [
        [-0.36, 0.12],
        [-0.2, 0.5],
        [0.04, 0.95],
        [0.2, 1],
        [0.36, 0.74],
        [0.47, 0.34],
        [0.5, 0.02],
      ];
      along(builder, outline.map(([share, wide], i) => [share * long, flat * wide ** 0.7, half * wide, flat, i > 4 ? 0.8 : 1]), detail ? 6 : 12, color); // prettier-ignore
      // the tail and the fins lie flat
      const [low, high] = [flat * 0.8, flat * 1.2],
        fan = points => flatPiece(builder, points.map(([x, z]) => [x * long, z * half]), { low, high, ease: 0 }, edge); // prettier-ignore
      fan([[-0.34, 0.16], [-0.5, 0.95], [-0.45, 0], [-0.5, -0.95], [-0.34, -0.16]].reverse()); // prettier-ignore
      if (detail) return;
      fan([[-0.14, -0.5], [0.02, -1.35], [0.2, -0.9]].reverse()); // prettier-ignore
      fan([[-0.02, 0.9], [-0.06, 1.3], [-0.16, 0.58]].reverse()); // prettier-ignore
      const before = builder.M;
      builder.M = standAt({ at: before }, [long * 0.4, flat * 1.55, -half * 0.12]).at;
      turned(builder, [[long * 0.016, 0], [long * 0.012, long * 0.006], [0, long * 0.008]], { sides: 7 }, C(own.eye)); // prettier-ignore
      builder.M = before;
      if (opened)
        along(
          builder,
          [-1, -0.6, 0, 0.6, 1].map(share => {
            const wide = Math.sqrt(1 - 0.96 * share * share);
            return [long * (0.06 + 0.2 * opened * share), flat * 0.35 * wide, half * 0.55 * wide, flat * 1.72];
          }),
          8,
          C(flesh),
        );
    });
    return { top: standAt(own, [0, flat * 2, 0], long * 0.5, half) };
  },
);

/** A bird plucked and roasted, on its back, its legs drawn up, its breast to the top and its legs to +x. Joint: `top`. */
export const roastFowl = definePart(
  'roastFowl',
  {
    long: [0.2, 0.04, 1.2, 'm'],
    skin: [0x7c4623],
    bone: [0xd9c9a4],
  },
  (into, own) => {
    const { long, skin, bone, detail } = own,
      color = C(skin),
      sides = detail ? 6 : 12;
    within(into, 'cloth', own, builder => {
      const body = [
        [-0.42, 0.05, 0.05],
        [-0.36, 0.16, 0.17],
        [-0.16, 0.26, 0.28],
        [0.08, 0.26, 0.27],
        [0.28, 0.18, 0.19],
        [0.38, 0.05, 0.06],
      ];
      along(builder, body.map(([x, high, deep], i) => [x * long, high * long, deep * long, long * 0.27, i % 5 ? 1 : 0.8]), sides, color); // prettier-ignore
      if (detail > 1) return;
      const limb = (points, thick, tint) =>
        bentRod(builder, points.map(point => point.map(value => value * long)), { thick: thick * long, sides: detail ? 4 : 7 }, tint); // prettier-ignore
      for (const side of [-1, 1]) {
        limb([[0.08, 0.26, side * 0.2], [0.16, 0.4, side * 0.23], [0.24, 0.42, side * 0.2]], 0.17, color); // prettier-ignore
        limb([[0.2, 0.42, side * 0.21], [0.34, 0.36, side * 0.15], [0.46, 0.33, side * 0.11]], 0.1, color); // prettier-ignore
        limb([[0.44, 0.335, side * 0.115], [0.56, 0.31, side * 0.09]], 0.045, C(bone)); // prettier-ignore
        limb([[-0.22, 0.3, side * 0.24], [-0.02, 0.2, side * 0.32], [-0.2, 0.17, side * 0.33]], 0.09, color); // prettier-ignore
      }
    });
    return { top: standAt(own, [0, long * 0.53, 0], long * 0.6, long * 0.4) };
  },
);

/** Meat cut in strips or slices, each leaning on the last, in a row along x. Joint: `top`. */
export const slicedMeat = definePart(
  'slicedMeat',
  {
    wide: [0.22, 0.02, 3, 'm'], // the whole row
    deep: [0.11, 0.02, 1, 'm'], // the length of a slice
    high: [0.026, 0.004, 0.3, 'm'],
    count: [6, 1, 60],
    skin: [0x52281c],
    flesh: [0x8a4a34],
  },
  (into, own) => {
    const { wide, deep, high, count, skin, flesh, seed, detail } = own,
      chance = mulberry32(seed),
      each = wide / count;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) * each - wide / 2,
          askew = (chance() - 0.5) * 0.5,
          [c, s] = [Math.cos(askew), Math.sin(askew)],
          long = (deep / 2) * (0.85 + 0.15 * chance()),
          half = each * 0.56,
          tone = 0.85 + 0.3 * chance(),
          lift = high * 0.12 * (i % 2),
          outline = [[-half, long * 0.8], [-half * 0.4, long], [half * 0.7, long * 0.94], [half, long * 0.2], [half * 0.8, -long * 0.9], [-half * 0.3, -long], [-half, -long * 0.6]]; // prettier-ignore
        const laid = outline.map(([a, b]) => [x + a * c + b * s, b * c - a * s]);
        flatPiece(
          builder,
          laid,
          { low: lift, high: lift + high * 0.8, ease: 0 },
          C(skin).map(value => value * tone),
        );
        if (!detail)
          flatPiece(
            builder,
            laid.map(([a, b]) => [x + (a - x) * 0.74, b * 0.82]),
            { low: lift + high * 0.78, high: lift + high * 0.88, ease: 0 },
            C(flesh).map(value => value * tone),
          );
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);
