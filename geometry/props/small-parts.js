/**
 * The small things that lie on tables and by the hearth: bread, cheese and fruit, a candle, firewood. Each lies or stands at its joint, its front
 * to +z. Books and papers are in `book-parts.js`.
 *
 * @level part
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { flatPiece, timber } from './timber.js';
import { turned } from './turned.js';

/** Bread, long or round, its crust cut across before it was baked. Joint: `top`. */
export const loaf = definePart(
  'loaf',
  {
    wide: [0.26, 0.03, 1, 'm'],
    deep: [0.13, 0.03, 1, 'm'],
    thick: [0.085, 0.01, 0.5, 'm'],
    cuts: [3, 0, 9],
    crust: [0x8a5426],
    crumb: [0xa8743c],
  },
  (into, own) => {
    const { wide, deep, thick, cuts, crust, crumb, detail, seed } = own,
      half = wide / 2;
    within(into, 'cloth', own, builder => {
      turned(
        builder,
        [
          [0, 0, 0.6],
          [half * 0.8, 0, 0.6],
          [half * 0.97, thick * 0.2, 0.85],
          [half, thick * 0.42],
          [half * 0.88, thick * 0.74, 1.1],
          [half * 0.55, thick * 0.95, 1.2],
          [0, thick, 1.15],
        ],
        { sides: detail ? 8 : 16, flat: deep / wide, drawn: (angle, y) => 1 + 0.03 * Math.sin(angle * 3 + seed + y * 30) },
        C(crust),
      );
      for (let i = 0; i < (detail ? 0 : cuts); i++) {
        const x = wide * 0.62 * ((i + 0.5) / cuts - 0.5),
          y = thick * (0.985 - 0.2 * ((2 * x) / wide) ** 2);
        timber(
          builder,
          [x - 0.012, y - 0.004, -deep * 0.27],
          [x + 0.012, y - 0.004, deep * 0.27],
          { wide: 0.013, thick: 0.01, ease: 0.003, step: 0.05, end: 0.9 },
          C(crumb),
        );
      }
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** A round cheese with a wedge cut from it, or whole. Joint: `top`. */
export const cheese = definePart(
  'cheese',
  {
    wide: [0.26, 0.04, 1, 'm'],
    thick: [0.09, 0.01, 0.5, 'm'],
    cut: [0.9, 0, 5, 'radians'], // how much of it is gone
    rind: [0xa9803c],
    paste: [0xe0c27a],
  },
  (into, own) => {
    const { wide, thick, cut, rind, paste, detail } = own,
      half = wide / 2,
      parts = detail ? 5 : 8,
      whole = Math.PI * 2 - cut;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < parts; i++) {
        const angles = [0, 0.33, 0.67, 1].map(share => cut / 2 + 0.5 + ((i + share) / parts) * whole),
          rim = angles.map(angle => [Math.sin(angle) * half, Math.cos(angle) * half]);
        flatPiece(builder, [[0, 0], ...rim], { low: 0, high: thick, ease: 0 }, C(rind));
      }
      // the paste shows on both sides of the cut
      if (cut)
        for (const s of [-1, 1]) {
          const angle = 0.5 + (s * cut) / 2,
            out = [Math.sin(angle), Math.cos(angle)],
            lift = 0.0015 * -s;
          timber(
            builder,
            [-lift * out[1], thick / 2, lift * out[0]],
            [out[0] * half * 0.975 - lift * out[1], thick / 2, out[1] * half * 0.975 + lift * out[0]],
            { wide: thick * 0.94, thick: 0.002, across: [0, 1, 0], ease: 0, step: 1 },
            C(paste),
          );
        }
    });
    return { top: standAt(own, [0, thick, 0], wide, wide) };
  },
);

/** A wax candle, burnt a little hollow, with drips down its side. Joint: `flame`, where its light stands. */
export const candle = definePart(
  'candle',
  {
    high: [0.14, 0.01, 1.5, 'm'],
    thick: [0.024, 0.005, 0.3, 'm'],
    drips: [3, 0, 12],
    wax: [0xd9cba0],
    wick: [0x1a1410],
  },
  (into, own) => {
    const { high, thick, drips, wax, wick, seed, detail } = own,
      half = thick / 2,
      chance = mulberry32(seed);
    within(into, 'cloth', own, builder => {
      const color = C(wax);
      turned(
        builder,
        [
          [half * 1.12, 0, 0.9],
          [half, high * 0.1],
          [half, high * 0.94],
          [half * 0.8, high, 1.1],
          [half * 0.3, high - half * 0.4, 1.15],
          [0, high - half * 0.4, 1.15],
        ],
        { sides: detail ? 6 : 10 },
        color,
      );
      if (detail) return;
      for (let i = 0; i < drips; i++) {
        const angle = chance() * Math.PI * 2,
          x = Math.sin(angle) * half,
          z = Math.cos(angle) * half;
        timber(
          builder,
          [x, high * (0.86 - 0.5 * chance()), z],
          [x * 0.94, high * 0.99, z * 0.94],
          { wide: thick * 0.22, thick: thick * 0.22, ease: 0, step: 1 },
          color,
        );
      }
      timber(builder, [0, high - half * 0.5, 0], [0.001, high + 0.012, 0], { wide: 0.0025, thick: 0.0025, ease: 0, step: 1 }, C(wick));
    });
    return { flame: standAt(own, [0, high + 0.014, 0]) };
  },
);

/** Cut lengths of wood lying along x, one course on another. Joint: `top`. */
export const firewood = definePart(
  'firewood',
  {
    wide: [null, 0.1, 12, 'm'], // the length of the logs
    deep: [null, 0.05, 12, 'm'], // how far the lowest course goes, from front to back
    count: [7, 1, 200],
    thick: [0.1, 0.02, 0.8, 'm'],
    bark: [0x4a3626],
    cut: [0x9a7a50], // the sawn ends
  },
  (into, own) => {
    const { fits, count, thick, bark, cut, seed, detail } = own,
      wide = own.wide ?? (fits?.wide ? fits.wide * 0.94 : 0.5),
      deep = own.deep ?? (fits?.deep ? fits.deep * 0.94 : 0.4),
      chance = mulberry32(seed),
      across = Math.max(1, Math.floor(deep / thick));
    let laid = 0,
      course = 0;
    within(into, 'wood', own, builder => {
      const before = builder.M;
      while (laid < count) {
        // each course lies in the hollows of the one under it
        const room = Math.max(1, across - (course % 2)),
          here = Math.min(room, count - laid);
        for (let i = 0; i < here; i++, laid++) {
          const half = (thick / 2) * (0.86 + 0.14 * chance()),
            long = wide * (0.9 + 0.1 * chance()),
            lie = new Matrix4()
              .makeRotationY((chance() - 0.5) * 0.12)
              .multiply(new Matrix4().makeRotationZ(-Math.PI / 2))
              .setPosition(0, thick * (0.5 + course * 0.87), (i - (room - 1) / 2) * thick);
          builder.M = before ? before.clone().multiply(lie) : lie;
          const tone = 0.8 + 0.35 * chance(),
            sides = detail ? 5 : 9;
          turned(builder, [[half, -long / 2, 1], [half * 0.97, long / 2, 1.05]], { sides }, C(bark).map(value => value * tone)); // prettier-ignore
          for (const end of [-1, 1]) {
            const face = [[half * 0.98, (end * long) / 2, 0.8], [0, end * (long / 2 + 0.002), 1.1]]; // prettier-ignore
            turned(
              builder,
              end > 0 ? face : face.reverse(),
              { sides },
              C(cut).map(value => value * tone),
            );
          }
        }
        course++;
      }
      builder.M = before;
    });
    return { top: standAt(own, [0, thick * (1 + (course - 1) * 0.87), 0], wide, deep) };
  },
);
