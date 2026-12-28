/**
 * A soldier's or a traveller's pack: a soft sack that sags to its foot, drawn in under a flap that is buckled down before it, with straps to go over the
 * shoulders behind and a pouch at each side it is told. A bedroll, a pan or a spade goes on its `top`, or at its `sides`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { marchPack } from 'roamwright/geometry/props/pack-parts.js';
 *
 * const leather = new GeometryBuilder();
 * const { top } = marchPack(leather, { wide: 0.4, high: 0.42, pouches: 'right' });
 * ```
 *
 * It stands on its foot, its flap to +z, its shoulder straps to -z.
 *
 * @level part
 * @need a pack on someone's back or on the ground by a fire
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

// Up the pack: `[share of its height, share of its half breadth, share of its half depth]`.
const SAGS = [[0, 0.78, 0.7], [0.05, 0.95, 0.92], [0.28, 1, 1], [0.6, 0.93, 0.93], [0.84, 0.86, 0.84], [0.95, 0.74, 0.7], [1, 0.4, 0.34]], // prettier-ignore
  POUCHES = { none: [], left: [1], right: [-1], both: [-1, 1] };

/**
 * A soft body of rings with rounded corners, closed over and under.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {number[]} foot The middle of its foot, `[x, y, z]`.
 * @param {number[]} size `[wide, high, deep]`, metres.
 * @param {{ rows?: number[][], around: number, chance: () => number, crease: number, color: number[] }} made `rows` up the body: `[share of its height, share of its half
 *   breadth, share of its half depth]`; corners to a ring, its own chance, how deep its folds are, a share of its breadth, and its colour.
 */
export function softBody(builder, [x, y, z], [wide, high, deep], { rows = SAGS, around, chance, crease, color }) {
  const corners = [],
    triangles = [],
    ring = around + 1,
    phase = chance() * TAU,
    round = v => Math.sign(v) * Math.abs(v) ** 0.72;
  for (const [i, [share, broad, thick]] of rows.entries()) {
    const [below, above] = [rows[Math.max(0, i - 1)], rows[Math.min(rows.length - 1, i + 1)]],
      slope = -((above[1] - below[1]) * wide) / 2 / ((above[0] - below[0] || 1) * high);
    for (let k = 0; k <= around; k++) {
      const angle = (k / around) * TAU,
        [side, front] = [Math.sin(angle), Math.cos(angle)],
        fold = 1 + crease * Math.sin(angle * 5 + phase + share * 4) * (0.4 + share),
        long = Math.hypot(side, front, slope);
      corners.push([
        x + (round(side) * wide * broad * fold) / 2,
        y + share * high,
        z + (round(front) * deep * thick * fold) / 2,
        side / long, slope / long, front / long, 0.88 + 0.12 * fold + 0.06 * share,
      ]); // prettier-ignore
      if (i && k) {
        const at = i * ring + k;
        triangles.push(at - ring - 1, at - ring, at, at - ring - 1, at, at - 1);
      }
    }
  }
  for (const [row, up] of [[0, -1], [rows.length - 1, 1]]) {
    const middle = corners.length;
    corners.push([x, y + rows[row][0] * high + up * high * 0.02, z, 0, up, 0, 0.95]);
    for (let k = 0; k < around; k++) {
      const [a, b] = [row * ring + k, row * ring + k + 1];
      triangles.push(...(up > 0 ? [a, b, middle] : [b, a, middle]));
    }
  } // prettier-ignore
  writeShared(builder, corners, triangles, color);
}

/** The pack. Joints: `top`, on its flap; `sides`, at the middle of each; `strap`, the loop over it that it hangs by. */
export const marchPack = definePart(
  'marchPack',
  {
    wide: [0.4, 0.1, 1.2, 'm'],
    high: [0.44, 0.1, 1.4, 'm'],
    deep: [0.26, 0.05, 0.9, 'm'],
    flap: [0.42, 0.1, 0.9], // how far down before it the flap comes, a share of its height
    pouches: ['none'], // 'left', 'right' or 'both': the wearer's
    straps: [0.03, 0, 0.2, 'm'], // how broad they are, 0 for none
    leather: [0x6b5a42],
    lid: [null], // the flap's colour; null, a darker one of the pack's own
    strap: [0x33271c],
    buckle: [0x7d7252],
  },
  (into, own) => {
    const { wide, high, deep, flap, straps, detail, seed } = own,
      chance = mulberry32(seed),
      around = detail ? 8 : 16,
      hide = C(own.leather),
      lid = own.lid === null ? hide.map(value => value * 0.68) : C(own.lid),
      made = { around, chance, crease: detail ? 0 : 0.022 };
    within(into, 'cloth', own, builder => {
      softBody(builder, [0, 0, 0], [wide, high, deep], { ...made, color: hide });
      // the flap: a shell over its top, longer before than behind
      const rows = detail ? 4 : 7,
        cuts = detail ? 4 : 8,
        corners = [],
        triangles = [];
      for (let i = 0; i <= rows; i++) {
        // from low before, over the top, to the seam behind
        const way = lerp(-1, 1, i / rows),
          y = high * (1.035 - (way < 0 ? flap * way * way : 0.16 * way ** 4)),
          z = -deep * (way < 0 ? 0.53 : 0.45) * Math.sign(way) * Math.min(1, Math.abs(way) * 1.5) ** 0.8,
          steep = Math.min(1, Math.abs(way) * 1.4);
        for (let k = 0; k <= cuts; k++) {
          const u = lerp(-1, 1, k / cuts),
            falls = 0.05 * high * u ** 4 * (1 + chance() * 0.3);
          corners.push([(u * wide * 0.93) / 2, y - falls, z * (1 - 0.14 * u ** 4), u * 0.25, 1 - steep * 0.85, -Math.sign(way) * steep, 0.95 + 0.1 * chance()]); // prettier-ignore
          if (i && k) {
            const at = i * (cuts + 1) + k;
            triangles.push(at - cuts - 2, at - cuts - 1, at, at - cuts - 2, at, at - 1);
          }
        }
      }
      writeShared(builder, corners, triangles, lid);
      for (const side of POUCHES[own.pouches] ?? [])
        softBody(builder, [side * wide * 0.52, high * 0.12, 0.02], [wide * 0.3, high * 0.42, deep * 0.6], { ...made, color: hide });
      if (!straps) return;
      const dark = C(own.strap),
        band = (points, across) => {
          for (let i = 1; i < points.length; i++)
            timber(builder, points[i - 1], points[i], { wide: straps, thick: straps * 0.22, across, ease: 0, step: Infinity }, dark);
        };
      for (const side of [-1, 1]) {
        const x = side * wide * 0.24;
        // two that hold the flap down, each with its buckle
        band([[x, high * (1.03 - flap * 0.7), deep * 0.545], [x, high * (0.9 - flap), deep * 0.53], [x, high * 0.2, deep * 0.52]], [1, 0, 0]); // prettier-ignore
        const y = high * (0.94 - flap);
        timber(builder, [x, y - straps * 0.5, deep * 0.55], [x, y + straps * 0.5, deep * 0.55], { wide: straps * 1.4, thick: straps * 0.3, across: [1, 0, 0], ease: 0, step: Infinity }, C(own.buckle)); // prettier-ignore
        // and two for the shoulders, that stand out behind it
        band([[x * 0.8, high * 0.96, -deep * 0.4], [x, high * 0.86, -deep * 0.72], [x * 1.1, high * 0.5, -deep * 0.8], [x * 1.25, high * 0.16, -deep * 0.62], [x * 1.3, high * 0.07, -deep * 0.42]], [1, 0, 0]); // prettier-ignore
      }
    });
    return {
      top: standAt(own, [0, high * 1.035, 0], wide * 0.9, deep),
      sides: [-1, 1].map(side => standAt(own, [side * wide * 0.5, high * 0.45, 0])),
      strap: standAt(own, [0, high * 1.05, -deep * 0.4]),
    };
  },
);
