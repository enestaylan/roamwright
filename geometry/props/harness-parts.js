/**
 * The pieces of a plate harness as they lie on a table or hang on a stand once they are taken off: a helm with a skirt of plates over the nape, mail before the eyes and
 * hinged cheeks; a guard for a shin or a forearm; a gauntlet; and the quilted cloth worn under it all, folded. A breastplate is `cuirass` (arms-parts.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { gauntlet, limbGuard, quiltedCloth, visoredHelm } from 'roamwright/geometry/props/harness-parts.js';
 *
 * const into = new GeometryBuilder();
 * visoredHelm(into, { color: 0xe1a151, edge: 0xffda87 });
 * limbGuard(into, { at: standing(0.4, 0, 0), long: 0.435, wide: 0.17, knee: 0.045 });
 * gauntlet(into, { at: standing(0.7, 0, 0) });
 * quiltedCloth(into, { at: standing(1.2, 0, 0), layers: 3 });
 * ```
 *
 * @level part
 * @need a helm with a mail visor, greaves, vambraces, gauntlets, a quilted gambeson folded on a stool
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

const STEEL = { color: [0x77736a], edge: [0x9a968a], lining: [0x43271d], of: ['iron'] };

/**
 * A helm standing on its rim, looking to +z: a skull, plates that overlap down the nape, mail before the eyes and two cheeks with breaths cut in them. Joint: `top`.
 */
export const visoredHelm = definePart(
  'visoredHelm',
  {
    wide: [0.354, 0.05, 6, 'm'], // across its band
    plates: [4, 0, 12], // over the nape
    mail: [13, 0, 60], // links across the eyes; 0 leaves them open
    breaths: [4, 0, 12], // slots in each cheek
    dark: [0x201813], // what is seen within
    link: [0x827e73],
    ...STEEL,
  },
  (into, own) => {
    const { wide, plates, mail, breaths, of, detail } = own,
      size = wide / 0.354,
      [plate, edge, dark, link] = [own.color, own.edge, own.dark, own.link].map(hex => C(hex)),
      back = C(own.lining),
      { dome16, cyl16, cyl6, sph } = defaultUnitShapes(),
      steps = detail ? 8 : 16,
      at = (x, y, z, sx, sy, sz) => TRS(x * size, y * size, z * size, sx * size, sy * size, sz * size),
      grown = point => point.map(value => value * size);
    within(into, of, own, builder => {
      for (let i = 0; i < plates; i++)
        sampleSurface(
          builder,
          steps,
          detail ? 2 : 4,
          (u, v) => {
            const a = (u - 0.5) * Math.PI,
              r = 0.16 + i * 0.012 + 0.016 * v;
            return grown([Math.sin(a) * r, 0.19 - i * 0.04 - 0.069 * v, -(r + 0.04 * i + 0.045 * v) * Math.cos(a)]);
          },
          (u, v) => (v > 0.75 ? edge : plate),
          { back },
        );
      builder.add(dome16, plate, at(0, 0.242, 0, 0.337, 0.324, 0.37));
      builder.add(cyl16, edge, at(0, 0.218, 0, 0.354, 0.034, 0.389));
      builder.add(cyl16, dark, at(0, 0.013, 0, 0.299, 0.207, 0.342));
      for (let j = 0; j < mail && detail < 2; j++) {
        const a = (j - (mail - 1) / 2) * (1.91 / mail);
        builder.add(cyl6, link, at(0.15 * Math.sin(a), 0.154, 0.172 * Math.cos(a), 0.006, 0.065, 0.006));
      }
      for (const side of [-1, 1]) {
        builder.add(sph, edge, at(side * 0.173, 0.227, 0.02, 0.039, 0.052, 0.05));
        sampleSurface(
          builder,
          steps,
          detail ? 6 : 12,
          (u, v) => {
            const a = 0.055 + u * (1.59 - 0.13 * v);
            return grown([
              side * (0.16 + v * 0.039) * Math.sin(a),
              0.007 + (0.155 + 0.062 * u * u) * (1 - v),
              (0.209 - 0.023 * v) * Math.cos(a),
            ]);
          },
          (u, v) => (u < 0.065 || v < 0.09 || v > 0.91 ? edge : plate),
          { flip: side < 0, back },
        );
        for (let i = 1; i <= breaths && !detail; i++) {
          const a = 0.14 + (i * 0.684) / breaths,
            [s, c] = [side * Math.sin(a), Math.cos(a)];
          stick(builder, grown([0.19 * s, 0.048, 0.196 * c]), grown([0.174 * s, 0.126, 0.212 * c]), 0.007 * size, dark);
        }
      }
      stick(builder, grown([0, 0.24, 0.196]), grown([0, 0.09, 0.219]), 0.019 * size, edge);
    });
    return { top: standAt(own, [0, 0.404 * size, 0], 0, 0) };
  },
);

/** The half shell that goes over a shin or a forearm, lying open side down along z, its broad end at the back. Joint: `top`. */
export const limbGuard = definePart(
  'limbGuard',
  {
    long: [0.435, 0.02, 6, 'm'],
    wide: [0.17, 0.01, 3, 'm'], // at its broad end
    narrows: [0.33, 0, 0.9], // how much narrower the other is, a share
    knee: [0, 0, 1, 'm'], // how far a cap stands up over its broad end
    ...STEEL,
  },
  (into, own) => {
    const { long, wide, narrows, knee, of, detail } = own,
      [plate, edge] = [C(own.color), C(own.edge)],
      radius = wide / 2.26;
    within(into, of, own, builder =>
      sampleSurface(
        builder,
        detail ? 7 : 14,
        detail ? 6 : 16,
        (u, v) => {
          const a = (u - 0.5) * Math.PI,
            c = Math.cos(a),
            half = radius * (1 - narrows * v + 0.13 * Math.cos(v * TAU)),
            cap = c * (1 - v) ** 6 * knee;
          return [half * Math.sin(a), 0.003 + half * c + cap, (v - 0.5) * long - cap];
        },
        (u, v) => (v < 0.07 || v > 0.93 || u < 0.08 || u > 0.92 ? edge : plate),
        { back: C(own.lining) },
      ),
    );
    return { top: standAt(own, [0, radius, 0], wide, long) };
  },
);

/** A glove of leather with plated fingers and a cuff, palm down, its fingers to +z. */
export const gauntlet = definePart('gauntlet', { long: [0.38, 0.05, 4, 'm'], leather: [0x43271d], ...STEEL }, (into, own) => {
  const { long, of, detail } = own,
    size = long / 0.38,
    plate = C(own.color),
    grown = point => point.map(value => value * size);
  within(into, 'cloth', own, builder =>
    builder.add(defaultUnitShapes().sph, C(own.leather), TRS(0, 0.039 * size, 0.02 * size, 0.13 * size, 0.078 * size, 0.167 * size)),
  );
  within(into, of, own, builder => {
    for (let j = 0; j < 4; j++) {
      const aside = j - 1.5;
      stick(builder, grown([aside * 0.028, 0.051, 0.055]), grown([aside * 0.03, 0.017, 0.169 - 0.012 * Math.abs(aside)]), 0.014 * size, plate); // prettier-ignore
    }
  });
  const { at } = standAt(own, [0, 0, -0.105 * size]);
  limbGuard(into, { at, bone: own.bone, long: 0.209 * size, wide: 0.154 * size, color: own.color, edge: own.edge, lining: own.lining, of, detail }); // prettier-ignore
  return {};
});

/** Quilted cloth folded square, sewn through in a diamond, bound at its edges and buckled round with two straps. Joint: `top`. */
export const quiltedCloth = definePart(
  'quiltedCloth',
  {
    wide: [0.42, 0.05, 6, 'm'],
    deep: [0.39, 0.05, 6, 'm'],
    layers: [3, 1, 20], // it is folded into
    each: [0.046, 0.005, 0.5, 'm'], // how thick one is
    quilts: [5, 1, 30], // diamonds across it
    straps: [2, 0, 6],
    cloth: [0xdbc592],
    seam: [0xb39e78],
    leather: [0x43271d],
    buckle: [0xc9a868],
  },
  (into, own) => {
    const { wide, deep, layers, each, quilts, straps, detail } = own,
      high = layers * each,
      [cloth, seam, leather, buckle] = [own.cloth, own.seam, own.leather, own.buckle].map(hex => C(hex)),
      loft = each * 0.4;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < layers; i++) {
        const y = (i + 0.5) * each,
          [x, z] = [wide * 0.465, deep * 0.485];
        builder.box(0, i * each, 0, wide * 0.93, each * 0.95, deep * 0.95, cloth.map(value => value * 0.72)); // prettier-ignore
        for (const side of [-1, 1]) {
          stick(builder, [-x, y, side * z], [x, y, side * z], each / 2, seam);
          stick(builder, [side * x, y, -z], [side * x, y, z], each / 2, seam);
        }
      }
      const steps = detail ? 14 : 8 * quilts;
      sampleSurface(
        builder,
        steps,
        steps,
        (u, v) => {
          const puffed = Math.abs(Math.sin(quilts * Math.PI * (u + v)) * Math.sin(quilts * Math.PI * (u - v)));
          return [(u - 0.5) * wide, high + loft * puffed, (v - 0.5) * deep];
        },
        cloth,
      );
      for (let i = 0; i < straps; i++) {
        const x = ((i + 0.5) / straps - 0.5) * wide * 1.43;
        builder.box(x, high + loft, 0, 0.026, 0.006, deep * 1.03, leather);
        builder.box(x, 0.01, deep * 0.546, 0.026, high + loft, 0.009, leather);
        builder.box(x, high * 0.62, deep * 0.554, 0.037, 0.018, 0.007, buckle);
      }
    });
    return { top: standAt(own, [0, high + loft, 0], wide, deep) };
  },
);
