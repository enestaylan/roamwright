/**
 * Small things that change hands in a film: a clay bomb with its wax plug, two of them lashed over their spikes, a whistle cut from a bone, an eel
 * that hangs from a fist, a child in the crook of an arm and one in its wrappings. Each has its middle or the place it is held by at its joint.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boneWhistle, clayBomb } from 'roamwright/geometry/props/carried-parts.js';
 *
 * const held = new GeometryBuilder();
 * clayBomb(held, { wide: 0.11, clay: 0x4d3a30 });
 * boneWhistle(held, { long: 0.14, holes: 3 });
 * ```
 *
 * @level part
 * @need a grenade of clay, a bone whistle, an eel or a small child in somebody's arms
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { within } from './craft.js';
import { limb, unround } from './limb.js';
import { bentRod, turned } from './turned.js';

const SHAPES = plainUnitShapes(),
  AROUND = [20, 12, 8];

// A round pot of burnt clay between two heights, its side as a hand left it.
function clayBall(builder, [x, y, z], [wide, high], { detail, chance }, color) {
  const steps = [12, 8, 5][detail],
    sides = AROUND[detail],
    swell = unround(chance, 0.025),
    rings = Array.from({ length: steps + 1 }, (_, i) => {
      const angle = (i / steps - 0.5) * Math.PI;
      return Array.from({ length: sides }, (_, k) => {
        const turn = (k / sides) * TAU,
          out = (Math.max(1e-4, Math.cos(angle)) * wide * swell(turn)) / 2;
        return [x + Math.sin(turn) * out, y + (Math.sin(angle) * high) / 2, z + Math.cos(turn) * out];
      });
    }),
    // the light of a true round, so that no ring of it shows
    corners = rings.flat();
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k,
        b = i * sides + ((k + 1) % sides);
      for (const at of [a, b, b + sides, a, b + sides, a + sides]) {
        const [px, py, pz] = corners[at],
          n = [(px - x) / wide ** 2, (py - y) / high ** 2, (pz - z) / wide ** 2],
          long = Math.hypot(...n) || 1,
          tone = 0.93 + 0.1 * Math.sin(py * 90 + px * 60);
        builder.raw(px, py, pz, n[0] / long, n[1] / long, n[2] / long, color[0] * tone, color[1] * tone, color[2] * tone);
      }
    }
}

// A strap laid flat round it, a hair over the clay: `lean` turns its round about z, from level to upright.
function strapRound(builder, [x, y, z], [wide, high], { broad, lean, detail }, color) {
  const count = AROUND[detail],
    [c, s] = [Math.cos(lean), Math.sin(lean)],
    points = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * TAU,
        flat = Math.sin(angle);
      return [x + (flat * c * wide * 1.02) / 2, y + (flat * s * high * 1.02) / 2, z + (Math.cos(angle) * wide * 1.02) / 2];
    });
  bentRod(builder, points, { thick: 0.0035, wide: broad, across: [-s, c, 0], sides: 4, closed: true }, color);
}

const BOMB = {
  clay: [0x6c513e],
  strap: [0x3a2a1e],
  wax: [0x8a281e],
};

/** A round pot of clay as large as a fist, bound with crossed straps, its mouth stopped with wax. Its middle is at the joint. Joint: `plug`. */
export const clayBomb = definePart(
  'clayBomb',
  {
    wide: [0.088, 0.02, 1, 'm'],
    high: [null, 0.02, 1, 'm'], // as high as it is wide and a little over, if not said
    broad: [0.014, 0, 0.2, 'm'], // of its straps; 0 for none
    ...BOMB,
  },
  (into, own) => {
    const { wide, broad, detail, seed } = own,
      high = own.high ?? wide * 1.05,
      chance = mulberry32(seed),
      plug = wide * 0.14;
    within(into, 'clay', own, builder => {
      clayBall(builder, [0, 0, 0], [wide, high], { detail, chance }, C(own.clay, 0.06, chance));
      turned(
        builder,
        [
          [plug * 1.35, high * 0.47],
          [plug * 1.3, high * 0.515],
          [plug * 1.05, high * 0.53],
        ],
        { sides: AROUND[detail] / 2 },
        C(own.clay).map(v => v * 0.8),
      );
      turned(
        builder,
        [
          [plug, high * 0.5],
          [plug * 1.08, high * 0.545],
          [plug * 0.86, high * 0.6],
          [plug * 0.3, high * 0.625],
          [0, high * 0.627],
        ],
        { sides: AROUND[detail] / 2 },
        C(own.wax),
      );
    });
    if (broad)
      within(into, 'cloth', own, builder => {
        for (const lean of [0, Math.PI / 2 - 0.34, Math.PI / 2 + 0.34])
          strapRound(builder, [0, 0, 0], [wide, high], { broad, lean, detail }, C(own.strap, 0.08, chance));
      });
    return { plug: { at: own.at, bone: own.bone } };
  },
);

/** Two such pots lashed side by side over the two spikes that carry their blast into what they are set against, to +z. Its middle is at the joint. */
export const breachingCharge = definePart(
  'breachingCharge',
  {
    wide: [0.088, 0.02, 1, 'm'], // of each pot
    spike: [0.19, 0.02, 1, 'm'], // how long each spike is
    ...BOMB,
  },
  (into, own) => {
    const { wide, spike, detail, seed } = own,
      chance = mulberry32(seed),
      apart = wide * 0.93,
      high = wide * 1.05,
      up = wide * 0.23,
      low = -wide * 0.6;
    within(into, 'clay', own, builder => {
      for (const side of [-1, 1]) {
        const x = (side * apart) / 2;
        clayBall(builder, [x, up, 0], [wide, high], { detail, chance }, C(own.clay, 0.08, chance));
        inFrame(
          builder,
          { at: TRS(x, up, 0).clone() },
          () =>
          turned(builder, [[wide * 0.14, high * 0.47], [wide * 0.15, high * 0.55], [wide * 0.1, high * 0.61], [0, high * 0.62]], { sides: 10 }, C(own.wax)), // prettier-ignore
        );
        // the spike lies under its pot: a cone of clay
        limb(builder, [[x, low + 0.012, -0.025], [x, low, spike * 0.45], [x, low, spike - 0.025]], { thick: wide * 0.4, tip: 0, sides: AROUND[detail] / 2, chance }, C(own.clay, 0.08, chance)); // prettier-ignore
      }
    });
    within(into, 'cloth', own, builder => {
      // a band round both pots, and one that holds the spikes up to them
      const round = (reach, y, z, count = AROUND[detail] + 4) =>
        Array.from({ length: count }, (_, i) => {
          const angle = (i / count) * TAU,
            ahead = Math.cos(angle);
          return [Math.sin(angle) * reach + Math.sign(Math.sin(angle)) * 0.004, y, z + ahead * wide * 0.52];
        });
      bentRod(builder, round(apart / 2 + wide / 2, up, 0), { thick: 0.004, wide: wide * 0.22, across: [0, 1, 0], sides: 4, closed: true }, C(own.strap, 0.08, chance)); // prettier-ignore
      for (const z of [0.004, 0.034]) {
        const over = Array.from({ length: 14 }, (_, i) => {
          const angle = (i / 14) * TAU;
          return [Math.sin(angle) * (apart / 2 + wide * 0.24), (up + low) / 2 + Math.cos(angle) * ((up - low) / 2 + wide * 0.22), z];
        });
        bentRod(builder, over, { thick: 0.004, wide: 0.011, across: [0, 0, 1], sides: 4, closed: true }, C(own.strap, 0.08, chance));
      }
    });
    return {};
  },
);

/** A whistle cut from a wing bone, its mouth up, held a third of the way down: its joint is there. */
export const boneWhistle = definePart(
  'boneWhistle',
  {
    long: [0.17, 0.02, 1, 'm'],
    thick: [0.026, 0.004, 0.3, 'm'],
    holes: [4, 0, 12],
    held: [0.5, 0, 1], // how far down it the joint is, a share of its length
    bone: [0xc4b69a],
    bore: [0x4a3f33],
  },
  (into, own) => {
    const { long, thick, holes, held, detail, seed } = own,
      chance = mulberry32(seed),
      top = long * held,
      [bone, bore] = [C(own.bone, 0.05, chance), C(own.bore)],
      half = thick / 2,
      // a bone is broader at its ends than between them
      girth = share => half * (0.86 + 0.14 * (2 * share - 1) ** 2 + 0.05 * Math.sin(share * 9)),
      line = [0, 0.04, 0.2, 0.4, 0.6, 0.8, 0.96, 1].map(share => [
        girth(share) * (share === 0 || share === 1 ? 0.9 : 1),
        top - long * (1 - share),
      ]);
    within(into, 'wood', own, builder => {
      turned(builder, [[0, line[0][1]], ...line, [half * 0.6, top], [half * 0.55, top - half]], { sides: AROUND[detail], flat: 0.9 }, bone);
      turned(builder, [[half * 0.56, top - half * 0.4], [0, top - half * 0.4]], { sides: AROUND[detail] / 2, flat: 0.9 }, bore); // prettier-ignore
      for (let i = 0; i < holes; i++) {
        const share = i ? 0.18 + (0.42 * (i - 1)) / Math.max(1, holes - 2) : 0.8; // the lip near its mouth, the rest under the fingers
        builder.add(
          SHAPES.sph,
          bore,
          TRS(0, top - long * (1 - share), girth(share) * 0.84, thick * 0.3, thick * (i ? 0.32 : 0.44), thick * 0.1),
        );
      }
    });
    return {};
  },
);

/** An eel held a third of the way down its length, its head to -z, its body bent along +z and drooping by its own weight. */
export const eel = definePart(
  'eel',
  {
    long: [0.42, 0.05, 4, 'm'],
    thick: [0.036, 0.004, 0.5, 'm'], // through its neck
    sway: [0.05, 0, 2, 'm'], // how far it bends to a side
    back: [0x272d22],
    belly: [0x6a6a50],
    eye: [0x0c0d0a],
  },
  (into, own) => {
    const { long, thick, sway, detail } = own,
      start = -long * 0.35,
      at = share => [Math.sin(share * 5) * sway * sstep(0, 0.2, share), -share * share * long * 0.22, start + share * long],
      steps = [26, 14, 8][detail],
      shareOf = i => (i / steps) ** 1.4, // closer together about the head
      points = Array.from({ length: steps + 1 }, (_, i) => at(shareOf(i))),
      // a blunt head, a neck a little thinner, a long body that draws out to nothing
      girth = share =>
        thick *
        0.5 *
        Math.min(1, Math.sqrt(share / 0.03 + 0.05)) *
        (1 + 0.16 * Math.exp(-(((share - 0.05) / 0.035) ** 2))) *
        (1 - 0.94 * share ** 2.2),
      [back, belly] = [C(own.back), C(own.belly)];
    within(into, 'cloth', own, builder => {
      sweepTube(builder, points, {
        sides: [12, 8, 6][detail],
        color: back,
        spline: {
          radii: points.map((_, i) => girth(shareOf(i))),
          rings: 1,
          color2: belly,
          mix: (_, angle) => sstep(0.35, 0.95, -Math.sin(angle)),
        },
      });
      // the one long fin, down its back, round its tail and forward under it
      for (const [side, from] of [
        [1, 0.3],
        [-1, 0.45],
      ])
        // prettier-ignore
        for (let i = 0; i < steps; i++) {
          const [a, b] = [shareOf(i), shareOf(i + 1)];
          if (a < from) continue;
          const rise = share => girth(share) + thick * 0.34 * sstep(from, from + 0.12, share) * (1 - 0.6 * share),
            [p, q] = [at(a), at(b)],
            corner = ([x, y, z], up) => [x, y + side * up, z],
            face = [corner(p, girth(a) * 0.8), corner(q, girth(b) * 0.8), corner(q, rise(b)), corner(p, rise(a))];
          for (const way of [1, -1])
            for (const k of way > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])
              builder.raw(...face[k], way, 0, 0, back[0] * 0.8, back[1] * 0.8, back[2] * 0.8);
        }
      const eyes = at(0.035);
      for (const side of [-1, 1])
        builder.add(SHAPES.sph, C(own.eye), TRS(eyes[0] + side * girth(0.035) * 0.82, eyes[1] + girth(0.035) * 0.45, eyes[2], thick * 0.13, thick * 0.13, thick * 0.13)); // prettier-ignore
    });
    return {};
  },
);

/** A child of two or three in the crook of an arm, upright, its face to +z: 0.72 m from its crown to its feet, its joint under it, on the arm. */
export const carriedChild = definePart('carriedChild', { shift: [0xb8a888], skin: [0xa87a58], hair: [0x2a1e16] }, (into, own) => {
  const [shift, skin, hair] = [C(own.shift), C(own.skin), C(own.hair)];
  within(into, 'cloth', own, builder => {
    const round = (color, ...place) => builder.add(SHAPES.sph, color, TRS(...place));
    round(shift, 0, 0.108, 0, 0.209, 0.377, 0.166);
    round(skin, 0, 0.294, 0.008, 0.077, 0.112, 0.076);
    round(skin, 0, 0.363, 0.02, 0.147, 0.166, 0.148);
    round(skin, 0, 0.35, 0.095, 0.022, 0.024, 0.02); // the nose
    round(hair, 0, 0.403, 0.002, 0.152, 0.098, 0.142);
    for (const side of [-1, 1]) {
      round(skin, side * 0.047, -0.139, 0.042, 0.073, 0.228, 0.077, -0.24);
      round(skin, side * 0.048, -0.25, 0.075, 0.071, 0.066, 0.118);
      round(shift, side * 0.095, 0.177, 0.02, 0.064, 0.164, 0.07, -0.22, 0, side * 0.24);
      round(skin, side * 0.117, 0.108, 0.055, 0.048, 0.065, 0.077);
      round(skin, side * 0.074, 0.358, 0.012, 0.018, 0.034, 0.024); // the ears
      round(hair, side * 0.027, 0.372, 0.088, 0.015, 0.011, 0.012);
    }
  });
  return {};
});

/** A newborn wrapped to its cheeks, lying along z with its face up and its head to +z: `wrap` is what it is wrapped in, cloth or its own fur. */
export const swaddledChild = definePart(
  'swaddledChild',
  { long: [0.36, 0.1, 1, 'm'], wrap: [0xd4d8e2], skin: [0xe6dcd2], turns: [5, 0, 12] },
  (into, own) => {
    const { long, turns, detail } = own,
      scale = long / 0.36,
      place = (x, y, z, w, h, d, ...turn) => TRS(x * scale, y * scale, z * scale, w * scale, h * scale, d * scale, ...turn),
      [wrap, skin] = [C(own.wrap), C(own.skin)],
      // half a breadth of what it lies in, from its feet to its head
      girth = share => scale * (0.04 + 0.046 * sstep(0, 0.45, share) - 0.02 * sstep(0.72, 1, share)),
      line = Array.from({ length: 11 }, (_, i) => [0, 0.003 * scale, (-0.165 + 0.29 * (i / 10)) * scale]);
    within(into, 'cloth', own, builder => {
      sweepTube(builder, line, {
        sides: AROUND[detail],
        color: wrap,
        spline: { radii: line.map((_, i) => girth(i / 10)), rings: 1, flat: 1.18, tint: u => 0.95 + 0.06 * Math.sin(u * 23) },
      });
      for (let i = 0; i < turns; i++) {
        const share = 0.16 + (0.62 * i) / Math.max(1, turns - 1),
          z = (-0.165 + 0.29 * share) * scale,
          round = Array.from({ length: AROUND[detail] }, (_, k) => {
            const angle = (k / AROUND[detail]) * TAU;
            return [Math.sin(angle) * girth(share) * 1.2, 0.003 * scale + Math.cos(angle) * girth(share) * 1.02, z + Math.sin(angle * 2 + i) * 0.004 * scale]; // prettier-ignore
          });
        bentRod(builder, round, { thick: 0.004 * scale, wide: 0.034 * scale, across: [0, 0, 1], sides: 4, closed: true }, wrap.map(v => v * (0.9 + 0.07 * (i % 2)))); // prettier-ignore
      }
      builder.add(SHAPES.sph, wrap, place(0, 0.022, 0.108, 0.128, 0.116, 0.14)); // the shoulder meets the cheek
      builder.add(SHAPES.sph, wrap, place(0.004, 0.028, 0.162, 0.13, 0.118, 0.122)); // and is drawn over the crown
      builder.add(SHAPES.sph, skin, place(0.01, 0.043, 0.155, 0.104, 0.11, 0.104));
      builder.add(SHAPES.sph, skin, place(0.01, 0.098, 0.146, 0.014, 0.014, 0.016)); // a nose, two shut eyes, a mouth
      for (const side of [-1, 1]) builder.add(SHAPES.sph, skin.map(v => v * 0.62), place(0.01 + side * 0.021, 0.091, 0.162, 0.02, 0.006, 0.005, 0, 0, side * -0.4)); // prettier-ignore
      builder.add(
        SHAPES.sph,
        skin.map((v, i) => v * [0.8, 0.52, 0.5][i]),
        place(0.01, 0.092, 0.128, 0.018, 0.008, 0.006),
      );
    });
    return {};
  },
);
