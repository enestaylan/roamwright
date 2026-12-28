/**
 * Cloth round something: a dead man in his shroud, a bundle tied at its neck, a bedroll in its straps, and a cover thrown over whatever
 * stands under it: a tarpaulin over goods, a pall over a bier.
 *
 * ```js
 * import { boundCloth, cover } from 'roamwright/geometry/props/bound-cloth.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * boundCloth(into, { shape: 'shroud', long: 1.8 });
 * const { lid } = buildThing(into, 'chest');
 * cover(into, { at: lid.top.at, fits: lid.top, hangs: 0.4, cloth: 0x2b2a33 });
 * ```
 *
 * @level part
 * @need a shrouded body, a bundle, a bedroll, a cloth over something
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { ringed, unround } from './limb.js';
import { ropeAlong } from './rope-parts.js';
import { weld } from './shared-corners.js';
import { bentRod } from './turned.js';

const LINEN = 0xa89a7e,
  HEMP = 0x6f5c40;

// What is wrapped, by its length from one end (0) to the other (1): `[along, how broad, how high]`, shares of the whole's breadth and height.
const SHAPES = {
  // feet to -x, head to +x: heels, shins, hips, folded arms, shoulders, neck, head
  shroud: [[0, 0.2, 0.42], [0.025, 0.42, 0.86], [0.06, 0.46, 0.74], [0.16, 0.5, 0.5], [0.3, 0.62, 0.58], [0.45, 0.8, 0.74], [0.6, 0.9, 0.96], [0.74, 1, 0.92], [0.82, 0.86, 0.72], [0.87, 0.5, 0.62], [0.93, 0.48, 0.82], [0.985, 0.34, 0.6], [1, 0.12, 0.26]], // prettier-ignore
  bundle: [[0, 0.3, 0.3], [0.06, 0.72, 0.74], [0.3, 1, 1], [0.6, 0.94, 0.94], [0.76, 0.6, 0.62], [0.84, 0.24, 0.26], [0.9, 0.32, 0.36], [1, 0.62, 0.6]], // prettier-ignore
  roll: [[0, 0.9, 0.9], [0.02, 1, 1], [0.24, 0.96, 0.96], [0.27, 0.88, 0.88], [0.3, 0.96, 0.96], [0.5, 1, 1], [0.7, 0.96, 0.96], [0.73, 0.88, 0.88], [0.76, 0.96, 0.96], [0.98, 1, 1], [1, 0.9, 0.9]], // prettier-ignore
};
// Where the cords go round, by its length, and how many turns.
const CORDS = { shroud: [0.1, 0.31, 0.53, 0.7, 0.875], bundle: [0.845], roll: [0.27, 0.73] };

const share = (rows, at, column) => {
  const i = Math.max(
      1,
      rows.findIndex(([along]) => along >= at),
    ),
    [from, to] = [rows[i - 1], rows[i]];
  return lerp(from[column], to[column], sstep(0, 1, (at - from[0]) / (to[0] - from[0])));
};

/**
 * Something wrapped in cloth and tied, lying along x on what is under it. Joint: `top`, the highest of its middle. A bundle's neck and a
 * shroud's head are at +x.
 */
export const boundCloth = definePart(
  'boundCloth',
  {
    shape: ['shroud'], // or 'bundle', 'roll'
    long: [1.75, 0.05, 30, 'm'],
    wide: [null, 0.03, 20, 'm'], // three tenths of a shroud's length, seven of a bundle's, a third of a roll's, if not said
    high: [null, 0.02, 20, 'm'], // by its breadth, if not said
    cords: [true],
    folds: [0.5, 0, 1.5], // how deep the creases in it are
    cloth: [LINEN],
    cord: [HEMP],
    stained: [null], // the colour of a stain that comes through it, if any
    stuffed: [null], // the colour of the straw or grass it is stuffed with, which sticks out at both ends, if any
    stalks: [18, 1, 200], // of it, at each end
  },
  (into, own) => {
    const { shape, long, cords, folds, cloth, cord, stained, stuffed, stalks, detail, seed } = own,
      rows = SHAPES[shape];
    if (!rows) throw new Error(`Cloth is bound as one of ${Object.keys(SHAPES).join(', ')}, not as "${shape}"`);
    const wide = own.wide ?? long * { shroud: 0.29, bundle: 0.7, roll: 0.32 }[shape],
      high = own.high ?? wide * { shroud: 0.52, bundle: 0.8, roll: 0.96 }[shape],
      chance = mulberry32(seed),
      bulge = unround(chance, 0.05 + 0.05 * folds, 2),
      waves = Array.from({ length: 4 }, () => chance() * TAU),
      flat = shape === 'roll' ? 0.06 : 0.16, // how much of its underside lies pressed flat
      tied = cords ? CORDS[shape] : [],
      drawnIn = along => tied.reduce((in_, at) => Math.max(in_, Math.exp(-(((along - at) * long) ** 2) / 0.0016)), 0),
      sides = [22, 12, 8][detail],
      steps = [clamp(Math.round(long * 22), 16, 44), 12, 7][detail],
      alongs = [
        ...new Set([
          ...rows.map(([along]) => along),
          ...(detail > 1 ? [] : tied),
          ...Array.from({ length: steps + 1 }, (_, i) => i / steps),
        ]),
      ].sort((a, b) => a - b),
      point = (along, a, out = 0) => {
        const grip = drawnIn(along),
          // creases run off slantwise from every cord, and die away between them
          crease =
            folds *
            0.05 *
            (Math.sin(a * 7 + waves[0] + along * 26) * (0.35 + 0.65 * grip) +
              0.7 * Math.sin(a * 3 - along * 34 + waves[1]) * (1 - grip * 0.6)),
          r = bulge(a + along * 1.5) * (1 + crease) * (1 - 0.07 * grip),
          [w, h] = [share(rows, along, 1) * wide, share(rows, along, 2) * high],
          up = Math.max(flat * 2 - 1, Math.cos(a));
        return [
          (along - 0.5) * long,
          Math.max(0, ((up + 1 - flat * 2) / (2 - flat * 2)) * h * r + out * Math.cos(a)),
          (Math.sin(a) * w * r) / 2 + out * Math.sin(a),
        ];
      };
    within(into, 'cloth', own, builder => {
      const color = C(cloth),
        stain = stained === null ? null : C(stained),
        spots = Array.from({ length: stain ? 3 : 0 }, () => [0.3 + chance() * 0.5, chance() * 2 - 1, 0.05 + 0.08 * chance()]);
      weld(builder, sheet =>
        sampleSurface(
          sheet,
          alongs.length - 1,
          sides,
          (u, v) => point(alongs[Math.round(u * (alongs.length - 1))], (1 - v) * TAU + Math.PI),
          (u, v) => {
            const [along, a] = [u, (1 - v) * TAU + Math.PI],
              tone = 0.94 + 0.09 * Math.sin(a * 7 + waves[0] + along * 26) * folds + 0.1 * Math.cos(a) - 0.12 * drawnIn(along),
              wet = spots.reduce(
                (most, [at, side, size]) => Math.max(most, 1 - Math.hypot(along - at, (Math.sin(a) - side) * 0.3) / size),
                0,
              ),
              dyed = wet > 0 ? color.map((value, k) => lerp(value, stain[k], Math.min(1, wet * 1.8))) : color;
            return dim(dyed, tone);
          },
          { flip: true, blend: true },
        ),
      );
      // the two ends: a roll shows its turns, the others are gathered to a point
      for (const [along, outward] of [
        [0, -1],
        [1, 1],
      ]) {
        const rim = Array.from({ length: sides }, (_, i) => point(along, (outward * i * TAU) / sides)),
          y = rim.reduce((sum, spot) => sum + spot[1], 0) / sides,
          rings = shape === 'roll' && !detail ? 5 : 1;
        ringed(
          builder,
          Array.from({ length: rings + 1 }, (_, r) =>
            rim.map(spot => [
              spot[0] + (rings > 1 && r % 2 ? -outward * 0.012 : 0) + (shape === 'bundle' && outward > 0 ? (-r / rings) * wide * 0.16 : 0),
              lerp(spot[1], y, r / rings),
              lerp(spot[2], 0, r / rings),
              rings > 1 ? (r % 2 ? 0.55 : 0.95) : lerp(0.9, 0.7, r / rings),
            ]),
          ),
          color,
        );
      }
      if (detail > 1) return;
      const thick = clamp(wide * 0.03, 0.008, 0.05);
      for (const at of tied)
        for (const beside of shape === 'shroud' ? [0] : [-0.6, 0.6])
          ropeAlong(
            builder,
            Array.from({ length: (detail ? 9 : 17) + 1 }, (_, i, { length } = { length: detail ? 9 : 17 }) =>
              point(at + (beside * thick) / long, -(i / length) * TAU, thick * 0.2),
            ),
            { thick, detail: Math.min(2, detail + 1) },
            dim(C(cord), 0.85 + 0.3 * chance()),
          );
      if (stuffed === null) return;
      const straw = C(stuffed);
      for (const end of [0, 1])
        for (let i = 0; i < stalks / (detail + 1); i++) {
          const [a, deep, out] = [chance() * TAU, Math.sqrt(chance()) * 0.9, long * (0.08 + 0.1 * chance())],
            [rimX, rimY, rimZ] = point(end, a),
            middle = (share(rows, end, 2) * high) / 2,
            from = [rimX - (end * 2 - 1) * 0.02, lerp(middle, rimY, deep), rimZ * deep],
            sags = (chance() - 0.75) * out,
            to = [rimX + (end * 2 - 1) * out, Math.max(0.004, from[1] + sags), from[2] * (1 + 0.8 * chance())],
            halfway = from.map((value, k) => (value + to[k]) / 2 + (k === 1 ? out * 0.15 : 0));
          bentRod(builder, [from, halfway, to], { thick: wide * 0.035, sides: 3, across: [0, 0, 1] }, dim(straw, 0.75 + 0.45 * chance()));
        }
    });
    return { top: standAt(own, [0, share(rows, 0.5, 2) * high, 0], long * 0.5, wide * 0.6) };
  },
);

/**
 * A cloth thrown over what its joint is the top of, down its sides in folds: it hangs as far as it is told, or to the ground. Over a joint that
 * says no size it takes its own. Joint: `top`.
 */
export const cover = definePart(
  'cover',
  {
    wide: [null, 0.05, 60, 'm'], // of what is under it, along x
    deep: [null, 0.05, 60, 'm'],
    hangs: [0.4, 0, 20, 'm'], // how far down its sides it reaches
    splay: [0.12, 0, 3], // how far out its hem stands, a share of that
    lumps: [0, 0, 5, 'm'], // how uneven what lies under it is
    folds: [0.6, 0, 1.5],
    uneven: [0.18, 0, 0.8], // how much farther down it hangs in one place than in another, a share
    over: [0, 0, 20, 'm'], // how far its top is over its joint, where nothing stands there that it lies on
    ropes: [0, 0, 12], // lashed across it, so many
    cloth: [0x7a705a],
    trim: [null], // the colour of its hem, if another
    cord: [HEMP],
  },
  (into, own) => {
    const { fits, hangs, splay, lumps, folds, uneven, over, ropes, cloth, trim, cord, detail, seed } = own,
      wide = (own.wide ?? fits?.wide ?? 1) / 2 + 0.012,
      deep = (own.deep ?? fits?.deep ?? 0.7) / 2 + 0.012,
      chance = mulberry32(seed),
      [waveA, waveB, waveC, waveD] = Array.from({ length: 4 }, () => chance() * TAU),
      round = wide * 4 + deep * 4,
      many = Math.max(8, Math.round(round / 0.3)), // folds round it
      up = (x, z) =>
        0.012 +
        lumps *
          (0.5 + 0.5 * Math.sin((x / wide) * 2.7 + waveA) * Math.cos((z / deep) * 2.3 + waveB) + 0.25 * Math.sin((x / wide) * 6 + waveC)),
      top = 0.42, // how much of the way from its middle to its hem is on top
      columns = clamp(many * [4, 2, 1][detail], 12, 200),
      rows = [11, 6, 4][detail],
      at = (u, v) => {
        // round a square with softened corners
        const a = u * TAU,
          [cos, sin] = [Math.cos(a), Math.sin(a)],
          soft = 1 / (Math.abs(cos) ** 8 + Math.abs(sin) ** 8) ** 0.125,
          [x, z] = [cos * soft * wide, -sin * soft * deep];
        if (v <= top) {
          const k = v / top;
          return [x * k, over + up(x * k, z * k) * (1 - 0.9 * k ** 6) + 0.006 * (1 - k ** 6), z * k];
        }
        const down = (v - top) / (1 - top),
          drop = hangs * down * (1 - uneven * (0.5 + 0.5 * Math.sin(a * 2 + waveD) * Math.sin(a * 5 + waveA))),
          // at the corners the cloth has nowhere to go but out
          corner = (Math.abs(cos * sin) * 2) ** 6,
          wave = Math.sin(u * many * TAU + waveB) * folds * 0.035 * down,
          out = drop * (splay + corner * 0.35) + Math.max(-0.008 * down, wave) + 0.004;
        return [x + cos * out, over + up(x, z) * 0.1 - drop, z - sin * out];
      };
    within(into, 'cloth', own, builder => {
      const color = C(cloth),
        hem = trim === null ? color : C(trim);
      weld(
        builder,
        sheet =>
        sampleSurface(sheet, columns, rows, at, (u, v) => {
          const down = Math.max(0, (v - top) / (1 - top));
          return dim(v > 1 - 1.01 / rows ? hem : color, 1 - 0.16 * down + 0.13 * folds * down * Math.sin(u * many * TAU + waveB));
        }, { back: hangs > 0 && detail < 2 }), // prettier-ignore
      );
      if (detail < 2)
        for (let i = 0; i < ropes; i++) {
          const x = ((i + 0.5) / ropes - 0.5) * 2 * wide * 0.86;
          ropeAlong(
            builder,
            Array.from({ length: 13 }, (_, k) => {
              const t = (k / 12) * 2 - 1,
                down = Math.max(0, (Math.abs(t) - 0.7) / 0.3),
                z = clamp(t / 0.7, -1, 1) * deep;
              return down
                ? [x, over + up(x, z) * 0.1 - hangs * 0.8 * down, z + Math.sign(z) * (hangs * down * splay + 0.03)]
                : [x, over + up(x, z) * (1 - 0.9 * (Math.abs(z) / deep) ** 6) + 0.024, z];
            }),
            { thick: 0.018, detail: 1 },
            C(cord),
          );
        }
    });
    return {
      top: standAt(own, [0, over + 0.02 + lumps * 0.5, 0], wide * 1.8, deep * 1.8),
      // of its hem, their fronts away from it: to lash it down by
      corners: [1, 3, 5, 7].map(eighth => {
        const [x, y, z] = at(eighth / 8, 1);
        return standAt(own, [x, y, z], undefined, undefined, { turn: Math.atan2(x, z) });
      }),
    };
  },
);
