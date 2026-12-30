/**
 * What else is on a shelf's pots and baskets: a body woven of cane, a handle and a cork; and a pot in pieces. The bodies of pots and casks are in
 * `vessel-parts.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { sherds, wickerBody } from 'roamwright/geometry/props/ware-parts.js';
 *
 * const into = new GeometryBuilder();
 * wickerBody(into, { wide: 0.5, high: 0.4 });
 * sherds(into, { at: standing(1.4, 0, 0), wide: 0.5, flung: 1.6, color: 0xa8623c });
 * ```
 *
 * @level part
 * @need a basket's cane, a handle, a cork, what floats in a bowl, or the sherds of a broken jar
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, underOf, within } from './craft.js';
import { bentRod, hollow, plainer, radiusAt, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';
import { writeShared } from './shared-corners.js';
import { vesselJoints } from './vessel-parts.js';

const CLAY = 0x9a6a47, // the color of a handle, where none is said
  INSIDE = 0.5; // how bright the back of a strand is

/**
 * A wall woven of cane: each strand goes in front of one upright and behind the next, and the strand over it the other way about.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} profile As `turned` takes it: the outside of the basket.
 * @param {object} shape
 * @param {number} [shape.strand=0.022] How high a strand is, metres.
 * @param {number} [shape.uprights=18] How many uprights it is woven round.
 * @param {number} [shape.seed=1] Which cane.
 * @param {number[]} color Linear colour.
 */
export function woven(builder, profile, { strand = 0.022, uprights = 18, seed = 1 }, color) {
  const low = profile[0][1],
    high = profile.at(-1)[1],
    rows = Math.max(2, Math.round((high - low) / strand)),
    tall = (high - low) / rows,
    corners = [],
    triangles = [],
    // round one strand: how far out of its middle, how high, how bright
    round = [
      [0, -0.52, 0.45],
      [0.5, 0, 1],
      [0, 0.52, 0.45],
      [-0.5, 0, INSIDE],
    ];
  for (let row = 0; row < rows; row++) {
    const y = low + (row + 0.5) * tall,
      radius = radiusAt(profile, y),
      wave = Math.sin(seed * 3.7 + row * 17.3) * 5341.7,
      own = 0.84 + 0.3 * (wave - Math.floor(wave)),
      first = corners.length;
    for (let i = 0; i < uprights; i++) {
      const angle = (i / uprights) * TAU,
        front = (i + row) % 2 ? 1 : -1,
        sin = Math.sin(angle),
        cos = Math.cos(angle);
      for (const [out, up, bright] of round) {
        const r = radius + front * strand * 0.22 + out * strand * 0.5,
          long = Math.hypot(out, up);
        corners.push([
          sin * r,
          y + up * tall,
          cos * r,
          (sin * out) / long,
          up / long,
          (cos * out) / long,
          bright * own * (front > 0 ? 1.08 : 0.8),
        ]);
      }
    }
    for (let i = 0; i < uprights; i++)
      for (let k = 0; k < 4; k++) {
        const a = first + i * 4 + k,
          b = first + ((i + 1) % uprights) * 4 + k,
          up = (k + 1) % 4;
        triangles.push(a, b, b - k + up, a, b - k + up, a - k + up);
      }
  }
  writeShared(builder, corners, triangles, color);
}

/** A body woven of cane round uprights, with a rolled rim. Joints: `rim`, `inside`, `wall` (with `radiusAt(height)`). */
export const wickerBody = definePart(
  'wickerBody',
  {
    wide: [0.42, 0.05, 3, 'm'], // at the rim
    high: [0.24, 0.02, 3, 'm'],
    foot: [0.76, 0.3, 1.4, 'times'], // how wide its foot is beside its rim
    belly: [0.06, 0, 0.5, 'times'], // how far it swells between
    strand: [0.022, 0.004, 0.2, 'm'],
    cane: [0x9a7446],
    wear: [0.3, 0, 1],
  },
  (into, own) => {
    const { wide, high, foot, belly, strand, cane, detail, seed } = own,
      half = wide / 2,
      profile = [0, 0.25, 0.5, 0.75, 1].map(share => [
        half * (foot + (1 - foot) * share + belly * Math.sin(Math.PI * share)),
        share * high,
        0.82 + 0.2 * share,
      ]),
      uprights = Math.max(10, 2 * Math.round((Math.PI * half) / 0.055) + 1);
    within(into, 'cloth', own, builder => {
      const color = C(cane);
      if (detail) turned(builder, hollow([[0, 0], ...profile], strand * 0.6, detail), { sides: sidesFor(half, detail) }, color);
      else {
        woven(builder, profile, { strand, uprights, seed }, color);
        turned(
          builder,
          [
            [profile[0][0], strand * 0.3, 0.6],
            [0, strand * 0.5, 0.75],
          ],
          { sides: 14 },
          color,
        );
        const round = Array.from({ length: uprights }, (_, i) => {
          const angle = (i / uprights) * Math.PI * 2;
          return [Math.sin(angle) * half, high, Math.cos(angle) * half];
        });
        bentRod(builder, round, { thick: strand * 1.25, across: [0, 1, 0], twist: 0.45, closed: true }, color);
      }
    });
    return vesselJoints(own, profile, strand);
  },
);

/** Handles on a vessel's side, each a loop from low on the wall to high on it. They stand on its `wall`. Joint: `grips`. */
export const loopHandle = definePart(
  'loopHandle',
  {
    count: [1, 1, 8],
    turn: [Math.PI / 2, -7, 7, 'radians'], // where the first of them is, from the front
    from: [0.3, 0, 1], // how high up the vessel it begins, and ends
    to: [0.85, 0, 1],
    out: [0.045, 0.002, 1, 'm'], // how far it stands off the wall
    thick: [0.012, 0.001, 0.2, 'm'],
    broad: [1.6, 0.3, 5, 'times'], // how much broader than thick
    of: ['clay'],
    color: [CLAY],
  },
  (into, own) => {
    const { fits, count, turn, from, to, out, thick, broad, of, color, detail } = own,
      high = fits?.high ?? 0.3,
      radius = fits?.radiusAt ?? (() => 0.1),
      steps = detail ? 3 : 8,
      grips = [];
    if (detail < 2)
      within(into, of, own, builder => {
        for (let i = 0; i < count; i++) {
          const angle = turn + (i / count) * Math.PI * 2,
            sin = Math.sin(angle),
            cos = Math.cos(angle),
            points = Array.from({ length: steps + 1 }, (_, k) => {
              const share = k / steps,
                y = high * (from + (to - from) * share),
                r = radius(y) - thick * 0.3 + (out + thick * 0.3) * Math.sin(Math.PI * share ** 0.8) ** 0.7;
              return [sin * r, y, cos * r];
            }),
            middle = points[(steps + 1) >> 1];
          bentRod(builder, points, { thick, wide: thick * broad, across: [cos, 0, -sin], sides: detail ? 4 : 6, sunk: true }, C(color));
          grips.push(standAt(own, middle, undefined, undefined, { turn: angle }));
        }
      });
    return { grips };
  },
);

/** The long flat handle of a pan or a ladle, out from the side and a little up, with a hole to hang it by. It stands on a `wall`. Joint: `grip`. */
export const panHandle = definePart(
  'panHandle',
  {
    long: [0.2, 0.03, 2, 'm'],
    from: [0.7, 0, 1], // how high up the vessel it is riveted on
    rise: [0.25, -1.4, 1.4, 'radians'],
    turn: [0, -7, 7, 'radians'], // where it is, from the front
    broad: [0.022, 0.004, 0.3, 'm'],
    of: ['iron'],
    color: [0x3a3734],
  },
  (into, own) => {
    const { fits, long, from, rise, turn, broad, of, color, detail } = own,
      y = (fits?.high ?? 0.05) * from,
      r = fits?.radiusAt?.(y) ?? 0.1,
      [sin, cos] = [Math.sin(turn), Math.cos(turn)],
      at = share => {
        const out = r - broad * 0.2 + long * share * Math.cos(rise);
        return [sin * out, y + long * share * Math.sin(rise) - 0.1 * long * share * share, cos * out];
      },
      half = broad / 2,
      loop = Array.from({ length: detail ? 6 : 10 }, (_, i, all = detail ? 6 : 10) => {
        const angle = (i / all) * Math.PI * 2,
          [x0, y0, z0] = at(1),
          out = half * (1 + Math.cos(angle + Math.PI)),
          aside = half * Math.sin(angle);
        return [x0 + sin * out + cos * aside, y0, z0 + cos * out - sin * aside];
      });
    if (detail < 2)
      within(into, of, own, builder => {
        const steps = detail ? 2 : 5,
          points = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
        bentRod(builder, points, { thick: broad * 0.3, wide: broad, across: [cos, 0, -sin], sides: detail ? 4 : 6 }, C(color));
        bentRod(builder, loop, { thick: broad * 0.28, across: [0, 1, 0], sides: 4, closed: true }, C(color));
      });
    return { grip: standAt(own, at(0.6), undefined, undefined, { turn }) };
  },
);

/** Leaves or petals afloat on what a vessel holds, or strewn on any top. It stands on a `surface` or a `top`. */
export const afloat = definePart(
  'afloat',
  {
    wide: [null, 0.02, 40, 'm'], // the round they lie in; as wide as what they lie on, if not said
    count: [7, 1, 400],
    long: [0.05, 0.004, 1, 'm'], // each
    broad: [0.5, 0.1, 1, 'times'],
    color: [0x4f6f3c],
  },
  (into, own) => {
    const { fits, count, long, broad, color, seed, detail } = own,
      reach = Math.max(0, (own.wide ?? fits?.wide ?? 0.4) / 2 - long / 2),
      chance = mulberry32(seed),
      green = C(color),
      steps = detail ? 2 : 4;
    if (detail < 2)
      within(into, 'cloth', own, builder => {
        for (let i = 0; i < count; i++) {
          const way = i * 2.39996 + chance() * 0.5, // each a golden angle on from the last, so that none lie in rows
            far = reach * Math.sqrt((i + 0.5) / count),
            turn = chance() * Math.PI * 2,
            size = long * (0.7 + 0.3 * chance()),
            [ahead, aside] = [Math.cos(turn), Math.sin(turn)],
            tone = 0.8 + 0.4 * chance(),
            corners = [],
            triangles = [];
          for (let k = 0; k <= steps; k++) {
            const share = k / steps,
              half = (size * broad * Math.sin(Math.PI * share) ** 0.8) / 2,
              along = (share - 0.5) * size;
            for (const across of [-half, 0, half])
              corners.push([
                Math.sin(way) * far + along * aside + across * ahead,
                0.0015 + (across ? 0.0035 * broad : 0) + 0.004 * (2 * share - 1) ** 2,
                Math.cos(way) * far + along * ahead - across * aside,
                -Math.sign(across) * ahead * 0.3,
                1,
                Math.sign(across) * aside * 0.3,
                tone * (across ? 1 : 0.8),
              ]);
            if (k)
              for (const n of [0, 1]) {
                const last = (k - 1) * 3 + n;
                triangles.push(last, last + 3, last + 4, last, last + 4, last + 1);
              }
          }
          writeShared(builder, corners, triangles, green);
        }
      });
    return {};
  },
);

/** What shuts a mouth: a cork, a wooden bung, a lid with a knob. It stands on a `rim`. Joint: `top`. */
export const stopper = definePart(
  'stopper',
  {
    wide: [null, 0.004, 3, 'm'],
    high: [0.02, 0.001, 0.5, 'm'],
    sunk: [0.4, 0, 1], // how much of it is in the mouth
    knob: [0, 0, 1, 'm'], // the breadth of a knob on it
    of: ['wood'],
    color: [0xa88a5c],
  },
  (into, own) => {
    const { fits, high, sunk, knob, of, color, detail } = own,
      half = (own.wide ?? (fits?.wide ?? 0.03) * 0.94) / 2,
      top = high * (1 - sunk),
      rows = [
        [half * 0.92, -high * sunk],
        [half, top * 0.7],
        [half * 0.86, top],
      ],
      grip = knob
        ? [
            [knob * 0.3, top + knob * 0.1],
            [knob * 0.5, top + knob * 0.5],
            [knob * 0.3, top + knob * 0.85],
            [0, top + knob * 0.9],
          ]
        : [[0, top]];
    within(into, of, own, builder => turned(builder, [...plainer(rows, detail), ...grip], { sides: sidesFor(half, detail) }, C(color)));
    return { top: standAt(own, [0, top + knob * 0.9, 0], half * 2, half * 2) };
  },
);

/**
 * A pot broken where it stood: its foot with a jagged edge, on its side or upright, the curved sherds of its wall flung round it, and what it held
 * soaked into the ground. Joint: `foot`, within what is left of it.
 */
export const sherds = definePart(
  'sherds',
  {
    wide: [0.44, 0.05, 6, 'm'], // the pot as it was
    left: [0.45, 0, 1], // how much of its height still stands, 0 for none
    count: [9, 0, 200],
    flung: [1.5, 0.1, 20, 'm'], // how broad they lie
    stain: [1.1, 0, 20, 'm'], // how broad what it held has run, 0 for a dry one
    color: [0x9a6a47],
    spilled: [0x3a2c20],
    vary: [0.16, 0, 1],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
  },
  (into, own) => {
    const { wide, left, count, flung, stain, vary, detail } = own,
      chance = mulberry32(own.seed),
      clay = C(own.color),
      half = wide / 2,
      under = underOf(own, into),
      tone = () => dim(clay, 1 + (chance() - 0.5) * 2 * vary),
      // a piece of a round wall, `span` of its girth and so high, its outer face up; the inner is darker
      piece = (builder, at, span, high, around, up) => {
        const before = builder.M,
          skew = (chance() - 0.5) * 0.6,
          color = tone();
        builder.M = before ? before.clone().multiply(at) : at;
        sampleSurface(
          builder,
          around,
          up,
          (u, v) => {
            const angle = (u - 0.5 + (v - 0.5) * skew) * span * (0.55 + 0.45 * Math.sin((v * 0.8 + 0.1) * Math.PI));
            return [Math.sin(angle) * half, (Math.cos(angle) - Math.cos(span / 2)) * half, (v - 0.5) * high];
          },
          () => color,
          { back: dim(color, INSIDE) },
        );
        builder.M = before;
      };
    within(into, 'clay', own, builder => {
      if (stain) {
        const sides = detail ? 9 : 16,
          soaked = C(own.spilled),
          onEarth = (x, z) => [x, 0.004 + under(x, z), z],
          edge = k => {
            const angle = (k / sides) * TAU,
              reach = (stain / 2) * (0.72 + 0.28 * Math.sin(angle * 2 + own.seed) * Math.cos(angle * 3 + own.seed * 1.7));
            return onEarth(Math.sin(angle) * reach, Math.cos(angle) * reach * 0.8);
          };
        for (let k = 0; k < sides; k++)
          for (const point of [onEarth(0, 0), edge(k), edge(k + 1)]) builder.raw(...point, 0, 1, 0, ...soaked);
      }
      if (left) {
        // what still stands is ragged along its break
        const sides = detail ? 9 : 15,
          high = wide * 1.25 * left,
          rim = Array.from({ length: sides }, () => 0.6 + 0.4 * chance()),
          color = tone();
        sampleSurface(
          builder,
          sides,
          detail ? 2 : 4,
          (u, v) => {
            const up = (1 - v) * rim[Math.round(u * sides) % sides],
              reach = half * (0.62 + 0.38 * Math.sin(Math.min(1, up * left * 1.7) * (TAU / 4)));
            return [Math.sin(u * TAU) * reach, up * high, Math.cos(u * TAU) * reach];
          },
          (u, v) => dim(color, 0.8 + 0.25 * (1 - v)),
          { back: dim(color, INSIDE) },
        );
        turned(builder, [[half * 0.62, 0.006], [0, 0.007]], { sides }, dim(color, INSIDE)); // prettier-ignore
      }
      for (let i = 0; i < count; i++) {
        const angle = chance() * TAU,
          away = half * (left ? 1 : 0) + Math.sqrt(chance()) * (flung / 2 - half),
          size = 0.5 + 0.7 * chance(),
          over = chance() < 0.35 ? Math.PI : 0, // some lie with the hollow up
          span = 0.7 * size,
          [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away],
          lies = 0.008 + under(x, z) + (over ? (1 - Math.cos(span / 2)) * half : 0);
        piece(builder, TRS(x, lies, z, 1, 1, 1, chance() * TAU, over).clone(), span, wide * 0.5 * size, detail ? 2 : 4, detail ? 1 : 3);
      }
    });
    return { foot: standAt(own, [0, 0.008, 0], wide * 0.6, wide * 0.6) };
  },
);
