/**
 * Cloth that is a thing by itself: a rug, lengths of it folded, clothes let fall or heaped, the cloth of a table, and a sack of grain. Each lies at
 * its joint, its breadth along x.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { heapedCloth } from 'roamwright/geometry/props/cloth-parts.js';
 *
 * heapedCloth(new GeometryBuilder(), { wide: 0.9, deep: 0.6, high: 0.18, cloth: 0x4a5a6b });
 * ```
 *
 * @level part
 * @need a rug, a cloth over a table, clothes let fall, straw or a sack
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { weld, writeShared } from './shared-corners.js';
import { flatPiece, roundOutline, timber } from './timber.js';

/** A woven rug: a field inside bands, with a row of lozenges down its middle if it is told of them, and a fringe at both ends. Joint: `top`. */
export const rug = definePart(
  'rug',
  {
    wide: [2.2, 0.1, 30, 'm'],
    deep: [1.4, 0.1, 30, 'm'],
    round: [false],
    bands: [[0.11, 0.25, 0.31]], // metres in from the edge where the color changes, in turn from the border's to the field's
    fringe: [0.05, 0, 0.5, 'm'],
    lozenges: [0, 0, 40], // how many, along its longer side; by turns of its yarn and of its border's color
    border: [0x4a2a24],
    cloth: [0x7a3f30], // the field
    yarn: [0xb8a684], // the fringe and the lozenges
  },
  (into, own) => {
    const { wide, deep, round, bands, fringe, lozenges, border, cloth, yarn, detail, seed } = own,
      outline = inset => {
        const [across, along] = [wide - inset * 2, deep - inset * 2];
        if (round) return roundOutline(across, along, detail ? 12 : 28);
        return [
          [-across / 2, along / 2],
          [across / 2, along / 2],
          [across / 2, -along / 2],
          [-across / 2, -along / 2],
        ];
      },
      insets = [0, ...bands.filter(inset => inset * 2.2 < Math.min(wide, deep))];
    within(into, 'cloth', own, builder => {
      insets.forEach((inset, i) => {
        const high = 0.008 + i * 0.0012; // each a hair over the last, for the eye alone
        flatPiece(
          builder,
          outline(inset),
          { low: high - 0.007, high, ease: 0, tone: i > 1 ? 1.08 : 1 },
          C(i % 2 || insets.length === 1 ? cloth : border),
        );
      });
      if (lozenges) {
        const inset = insets.at(-1),
          [along, across] = [Math.max(wide, deep), Math.min(wide, deep)].map(length => length - inset * 2),
          each = along / lozenges,
          [half, breadth] = [Math.min(each * 0.46, across * 0.3), Math.min(each * 0.4, across * 0.24)],
          high = 0.008 + insets.length * 0.0012;
        for (let k = 0; k < lozenges; k++) {
          const middle = (k + 0.5) * each - along / 2,
            tips = [[middle + half, 0], [middle, -breadth], [middle - half, 0], [middle, breadth]], // prettier-ignore
            set = share =>
              tips.map(([a, b]) => [middle + (a - middle) * share, b * share]).map(([a, b]) => (wide >= deep ? [a, b] : [-b, a]));
          [1, 0.45].forEach((share, i) =>
            flatPiece(
              builder,
              set(share).reverse(),
              { low: high - 0.007, high: high + i * 0.0012, ease: 0 },
              C((k + i) % 2 ? yarn : border),
            ),
          );
        }
      }
      if (!fringe || round || detail) return;
      const chance = mulberry32(seed),
        tufts = Math.min(60, Math.round(deep / 0.05)),
        thread = C(yarn);
      for (const side of [-1, 1])
        for (let i = 0; i < tufts; i++) {
          const z = deep * ((i + 0.5) / tufts - 0.5),
            to = [side * (wide / 2 + fringe * (0.8 + 0.3 * chance())), 0.0025, z + (chance() - 0.5) * 0.02];
          timber(
            builder,
            [side * (wide / 2 - 0.004), 0.004, z],
            to,
            { wide: 0.014, thick: 0.004, across: [0, 0, 1], ease: 0, step: 1 },
            thread,
          );
        }
    });
    return { top: standAt(own, [0, 0.009, 0], wide, deep) };
  },
);

/**
 * Cloth as it falls: one let drop on a floor, or several heaped side by side, as clothes are in a chest. In a chest it is as large as the
 * place it lies in, and stands a little over its edge. Joint: `top`.
 */
export const heapedCloth = definePart(
  'heapedCloth',
  {
    wide: [null, 0.1, 6, 'm'],
    deep: [null, 0.1, 6, 'm'],
    high: [null, 0.01, 3, 'm'],
    full: [1.6, 0.5, 12], // how steeply it falls at its edge: 1.6 lies spread out, 6 is packed to the sides
    cloth: [0x7c7058],
    clothes: [null], // the colors of several, in place of the one
  },
  (into, own) => {
    const { fits, full, cloth, detail, seed } = own,
      wide = own.wide ?? (fits?.wide ? fits.wide * 0.98 : 0.9),
      deep = own.deep ?? (fits?.deep ? fits.deep * 0.98 : 0.7),
      high = own.high ?? (fits?.high ? fits.high + 0.09 : 0.13),
      colors = (own.clothes ?? [cloth]).map(color => C(color)),
      breadth = colors.length > 1 ? (wide / colors.length) * 1.3 : wide,
      [round, out] = detail ? [12, 8] : [20, 20];
    within(into, 'cloth', own, builder =>
      colors.forEach((color, i) => {
        const which = seed + i * 5,
          middle = colors.length > 1 ? (i / (colors.length - 1) - 0.5) * (wide - breadth) : 0,
          fold = (a, b) =>
            Math.sin(a * 3.1 + which * 1.7 + 1.9 * Math.sin(b * 2.3 + which)) * Math.cos(b * 2.7 - which * 0.9 + 1.4 * Math.sin(a * 1.9));
        weld(builder, sheet =>
          sampleSurface(
            sheet,
            round,
            out,
            (u, v) => {
              // rings round the middle, the edge wandering in and out as a hem does
              const angle = u * TAU,
                hem = 0.8 + 0.13 * Math.sin(angle * 3 + which) + 0.09 * Math.sin(angle * 5 + which * 2.3),
                a = Math.cos(angle) * v * hem,
                b = Math.sin(angle) * v * hem,
                folds = 0.38 * Math.min(1, 0.3 / high), // of a deep heap only the uppermost lies in folds
                rise = high * (1 - v ** full) * (1 - folds + folds * fold(a * 2, b * 2)) + 0.012 * (1 - v) + 0.004;
              return [middle + (a * breadth) / 2, rise, (-b * deep) / 2];
            },
            (u, v) => dim(color, 0.86 + 0.16 * fold(Math.cos(u * TAU) * v * 2, Math.sin(u * TAU) * v * 2)),
          ),
        );
      }),
    );
    return { top: standAt(own, [0, high * 0.7, 0], wide * 0.5, deep * 0.5) };
  },
);

/** A cloth laid over a table's top and hanging over its two ends, or a runner down its middle: it stands on the table's `top`. Joint: `top`. */
export const tableCloth = definePart(
  'tableCloth',
  {
    wide: [null, 0.1, 30, 'm'], // of the part that lies on the top; as wide as that, if not said
    deep: [null, 0.05, 30, 'm'],
    drop: [0.22, 0, 2, 'm'], // how far it hangs at each end
    folds: [3, 0, 40], // in what hangs
    cloth: [0xd9d1c2],
    hem: [null], // its last hand's breadth, null for none
  },
  (into, own) => {
    const { fits, drop, folds, cloth, hem, seed, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.4,
      deep = own.deep ?? (fits?.deep ?? 0.8) * 0.6,
      color = C(cloth),
      edge = hem === null ? color : C(hem),
      high = 0.006,
      phase = mulberry32(seed)() * Math.PI * 2;
    within(into, 'cloth', own, builder => {
      flatPiece(builder, [[-wide / 2, deep / 2], [wide / 2, deep / 2], [wide / 2, -deep / 2], [-wide / 2, -deep / 2]], { low: 0.001, high, ease: 0 }, color); // prettier-ignore
      if (!drop || detail > 1) return;
      const across = detail ? 6 : 24,
        down = detail ? 1 : 4;
      for (const side of [-1, 1]) {
        const corners = [],
          triangles = [];
        for (const face of [1, -1])
          for (let k = 0; k <= down; k++)
            for (let i = 0; i <= across; i++) {
              const [u, v] = [i / across, k / down],
                angle = u * folds * Math.PI * 2 + phase,
                swing = 0.014 * v,
                out = wide / 2 + 0.004 + swing * (1 + Math.sin(angle)) + face * 0.0015,
                slope = (swing * folds * Math.PI * 2 * Math.cos(angle)) / deep,
                long = Math.hypot(1, slope);
              corners.push([
                side * out,
                high - drop * v,
                (u - 0.5) * deep,
                (side * face) / long,
                0,
                (-slope * face) / long,
                (v > 0.8 ? edge : color).map(value => value * (face > 0 ? 0.9 + 0.1 * Math.sin(angle) : 0.55)),
              ]);
            }
        const row = across + 1,
          each = row * (down + 1);
        for (const [from, face] of [
          [0, 1],
          [each, -1],
        ])
          for (let k = 0; k < down; k++)
            for (let i = 0; i < across; i++) {
              const a = from + k * row + i,
                turnsOut = side * face > 0;
              triangles.push(
                ...(turnsOut ? [a, a + 1, a + row + 1, a, a + row + 1, a + row] : [a, a + row + 1, a + 1, a, a + row, a + row + 1]),
              );
            }
        writeShared(builder, corners, triangles, color);
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);
