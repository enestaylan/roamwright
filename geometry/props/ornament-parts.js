/**
 * What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest; metal bands round
 * its posts; a small wheel of metal, a token, a badge or a brooch; a round relief for the wall of a hall; and a pair of spread wings for a helm, a staff's head or a skull.
 *
 * ```js
 * sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
 * wheelToken(into, { wide: 0.11, spokes: 6 }); // it lies flat
 * roundRelief(into, { wide: 2.5, blocks: 44 }); // against a wall, and looks to +z
 * ```
 *
 * @level part
 * @need an ornament to crown a back, a gate or a chest with, or bands of metal round its posts; a badge, a token or a brooch like a wheel; a great round relief on a wall; wings on a helm or a standard
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { within } from './craft.js';
import { turnedAt } from './turned.js';

/** Half a sun rising from a rail as broad as what it stands on, every other ray long. */
export const sunburst = definePart(
  'sunburst',
  {
    wide: [null, 0.1, 12, 'm'], // its rail
    thick: [0.12, 0.01, 2, 'm'],
    reach: [0.33, 0.05, 6, 'm'], // from its middle to the ends of the long rays
    rays: [13, 3, 61],
    color: [0xc99c50],
    heart: [null], // the disc its rays come from, where that is of another stuff
    of: ['polished'], // the stuff, whose builder it goes into
  },
  (into, own) => {
    const { fits, thick, reach, rays, color, heart, of } = own,
      wide = own.wide ?? (fits?.wide ?? 0.9) + 0.02,
      rail = thick * 0.6,
      middle = rail + reach * 0.1;
    within(into, of, own, builder => {
      const gilt = C(color),
        { sph: ball } = defaultUnitShapes();
      builder.box(0, 0, 0, wide, rail, thick, gilt);
      for (let i = 0; i < rays; i++) {
        const a = (i * TAU) / 2 / (rays - 1),
          from = reach * 0.3;
        builder.box(
          ...[Math.cos(a) * from, middle + Math.sin(a) * from, 0],
          ...[reach * 0.09, reach * (i % 2 ? 0.4 : 0.7), thick / 3, gilt],
          ...[0, 0, a - TAU / 4],
        );
      }
      if (heart !== null) builder.add(ball, C(heart), TRS(0, middle, thick * 0.25, reach * 0.86, reach * 0.86, thick * 0.9));
      builder.add(ball, gilt, TRS(0, middle, thick * 0.65, reach * 0.5, reach * 0.5, thick * 0.65));
    });
    return {};
  },
);

/**
 * Bands of metal round a square post: a row on a joint that stands along one, as `legs.posts` or `back.posts`, with `wide: null, deep: null`,
 * for a whole's breadth is not its posts'.
 */
export const postBands = definePart(
  'postBands',
  {
    wide: [null, 0.01, 4, 'm'], // the post's own thickness; `deep` likewise
    deep: [null, 0.01, 4, 'm'],
    tall: [null, 0.02, 20, 'm'], // how long the post is
    bands: [[0.05, 0.5, 0.95]], // how high up it each lies, as shares
    band: [0.05, 0.002, 1, 'm'], // how high each is
    over: [0.012, 0.001, 0.3, 'm'], // how far it stands out
    color: [0xc99c50],
    of: ['polished'],
  },
  (into, own) => {
    const { fits, bands, band, over, color, of } = own,
      wide = (own.wide ?? fits?.wide ?? 0.1) + over * 2,
      deep = (own.deep ?? fits?.deep ?? 0.1) + over * 2,
      tall = own.tall ?? fits?.high ?? 1;
    within(into, of, own, builder => {
      for (const share of bands) builder.box(0, Math.min(tall - band, Math.max(0, share * tall - band / 2)), 0, wide, band, deep, C(color));
    });
    return {};
  },
);

/** A small wheel of metal with its spokes and a hub of another color, lying flat, its foot on the joint. No joints. */
export const wheelToken = definePart(
  'wheelToken',
  {
    wide: [0.11, 0.01, 4, 'm'],
    thick: [0.014, 0.001, 0.5, 'm'], // of its rim
    spokes: [6, 2, 40],
    hub: [0.2, 0, 0.8, 'times'], // how broad beside the whole
    color: [0xa98a44],
    heart: [0x5a4a2a],
    of: ['iron'],
  },
  (into, own) => {
    const { wide, thick, spokes, hub, color, heart, of, detail } = own,
      out = (wide - thick) / 2,
      sides = detail ? 12 : 28,
      rim = Array.from({ length: sides + 1 }, (_, i) => [Math.sin((i * TAU) / sides) * out, thick / 2, Math.cos((i * TAU) / sides) * out]);
    within(into, of, own, builder => {
      const metal = C(color),
        { cyl16: drum } = defaultUnitShapes();
      sweepTube(builder, rim, { sides: detail ? 4 : 8, color: metal, radius: () => thick / 2 });
      for (let i = 0; i < spokes; i++) {
        const angle = (i * TAU) / spokes;
        builder.box(
          ...[(Math.sin(angle) * out) / 2, thick * 0.2, (Math.cos(angle) * out) / 2, thick * 0.55, thick * 0.6, out, metal, angle],
        );
      }
      if (hub) builder.add(drum, C(heart), TRS(0, 0, 0, wide * hub, thick * 1.2, wide * hub));
    });
    return {};
  },
);

/**
 * A round relief of cast bronze, fired clay or cut stone against a wall: a plate within a rim, a ring of blocks of unlike length as of worn letters, and in its middle a
 * boss with rays about it. Its joint is the foot of its back. No joints.
 */
export const roundRelief = definePart(
  'roundRelief',
  {
    wide: [1.2, 0.1, 20, 'm'],
    thick: [null, 0.005, 2, 'm'], // how far its rim stands out; a sixteenth of its breadth, if not said
    blocks: [36, 0, 200], // round its ring
    ring: [0.72, 0.3, 0.95, 'times'], // where the ring runs, as a share of the way out
    rays: [12, 0, 60], // round its middle
    boss: [0.26, 0.05, 0.8, 'times'], // how broad its middle is beside the whole
    color: [0xa8885a],
    ground: [null], // of the plate, where it is of another colour
    of: ['cloth'], // the stuff, whose builder it goes into
  },
  (into, own) => {
    const { wide, blocks, ring, rays, boss, color, ground, of, detail, seed } = own,
      thick = own.thick ?? wide / 16,
      out = wide / 2,
      chance = mulberry32(seed + 71),
      sides = [64, 32, 18][detail] ?? 18;
    within(into, of, own, builder => {
      const metal = C(color),
        dark = C(ground ?? color).map(value => value * 0.78),
        // from the wall outwards, turned about its own middle
        round = (outline, paint) =>
          turnedAt(builder, new Matrix4().makeRotationX(TAU / 4).setPosition(0, out, 0), outline, { sides }, paint),
        // a stone of the ring or a ray, its long side towards the middle
        cut = (angle, from, to, broad, high) =>
          builder.box(Math.cos(angle) * from, out + Math.sin(angle) * from, high / 2, broad, to - from, high, metal, 0, 0, angle - TAU / 4);
      round([[out * 0.94, 0], [out * 0.94, thick * 0.4], [0, thick * 0.4]], dark); // prettier-ignore
      for (const [at, broad] of [[0.95, 0.05], [ring + 0.13, 0.018], [ring - 0.13, 0.018]]) // prettier-ignore
        round([[(at + broad) * out, 0], [(at + broad) * out, thick * 0.8], [at * out, thick], [(at - broad) * out, thick * 0.8], [(at - broad) * out, 0]], metal); // prettier-ignore
      const half = (blocks ? TAU / blocks : 0) * ring * out * 0.36;
      for (let i = 0; i < (detail > 1 ? 0 : blocks); i++) {
        const [inner, outer] = [0.1 * (0.5 + 0.5 * chance()), 0.1 * (0.5 + 0.5 * chance())];
        cut((i * TAU) / blocks, (ring - inner) * out, (ring + outer) * out, half * (1.1 + 0.7 * chance()), thick * (0.6 + 0.2 * chance()));
      }
      for (let i = 0; i < rays; i++)
        cut(((i + 0.5) * TAU) / rays, boss * out * 0.9, (ring - 0.17) * out * (i % 2 ? 0.86 : 1), out * 0.05, thick * 0.65);
      round([[boss * out, 0], [boss * out, thick * 0.8], [boss * out * 0.86, thick * 1.05], [boss * out * 0.8, thick * 0.8], [0, thick * 1.15]], metal); // prettier-ignore
    });
    return {};
  },
);

/** A pair of wings spread from its joint, one to each side, their feathers trailing to -z and overlapping as a bird's do. */
export const spreadWings = definePart(
  'spreadWings',
  {
    wide: [0.34, 0.03, 20, 'm'], // from tip to tip
    feathers: [7, 2, 30], // to a wing
    apart: [0.08, 0, 1], // how far they leave their middle free, a share of the breadth
    lift: [0.35, -1.4, 1.4, 'radians'], // how steeply they rise
    colors: [[0x5d5145, 0x4a4036]],
    of: ['cloth'],
  },
  (into, own) => {
    const { wide, feathers, apart, lift, colors, of, detail, seed } = own,
      chance = mulberry32(seed),
      half = (wide * (1 - apart)) / 2,
      tones = colors.map(color => C(color)),
      rise = [Math.cos(lift), Math.sin(lift)];
    within(into, of, own, builder => {
      for (const side of [-1, 1]) {
        // out along the arm by `a`, back over the feathers by `b`, a little under the feather before
        const place = (a, b, up) => {
          const bend = a * (1 - 0.18 * (a / half)); // the wing's tip droops
          return [side * ((wide * apart) / 2 + bend * rise[0]), a * rise[1] * (1 - 0.3 * (a / half)) + up, -b];
        };
        for (let i = 0; i < feathers; i++) {
          const share = i / (feathers - 1),
            [root, out] = [half * (0.12 + 0.5 * share), half * (0.34 + 0.66 * share)],
            back = half * (0.62 - 0.5 * share ** 1.6),
            breadth = (half * 0.9) / feathers,
            thin = wide * 0.004,
            tone = tones[i % tones.length].map(value => value * (0.9 + 0.2 * chance())),
            steps = detail ? 2 : 4,
            // the vane: from its root on the arm to its rounded tip, seen from above and from below
            edge = (k, way) => {
              const t = k / steps,
                broad = breadth * (k === steps ? 0.25 : 0.7 + 0.5 * Math.sin(t * 2.6));
              return place(root + (out - root) * t + way * broad * 0.5, back * t ** 1.15 - way * broad * 0.45, -i * thin * 0.35);
            };
          for (let k = 0; k < steps; k++) {
            const ring = [edge(k, 1), edge(k, -1), edge(k + 1, -1), edge(k + 1, 1)];
            for (const [order, normal, dark] of [[[0, 1, 2, 0, 2, 3], 1, 1], [[0, 2, 1, 0, 3, 2], -1, 0.75]]) // prettier-ignore
              for (const n of side > 0 ? order : [...order].reverse())
                builder.raw(ring[n][0], ring[n][1], ring[n][2], -side * rise[1] * normal, rise[0] * normal, 0, tone[0] * dark, tone[1] * dark, tone[2] * dark); // prettier-ignore
          }
        }
        sweepTube(
          builder,
          [0, 0.35, 0.72, 1].map(t => place(half * (0.02 + 0.6 * t), -wide * 0.012 * Math.sin(t * 3), wide * 0.004)),
          {
            // prettier-ignore
            sides: detail ? 4 : 6,
            color: tones[0],
            radius: t => wide * 0.022 * (1 - 0.55 * t),
          },
        );
      }
    });
    return {};
  },
);
