/**
 * Ways that feet and hooves have made: a broad strip of trodden earth, paler or redder than the land beside it, whose edges are ragged and
 * whose middle lies a little higher. It lies on level ground, or floats on a flood; the clods and rags that come away from its sides are a part of
 * their own, so that a scene may let them drift.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { beatenWay, wayRags } from 'roamwright/geometry/props/beaten-way.js';
 *
 * const told = { long: 118, wide: 5.4, spreads: 0.02, wanders: 0.8, earth: 0x8f6150 };
 * beatenWay(new GeometryBuilder(), told);
 * wayRags(new GeometryBuilder(), { ...told, side: -1 });
 * ```
 *
 * @level part
 * @need a trodden road, a drove or a causeway of mud over a plain or a flood, with ragged edges
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { ringed } from './limb.js';
import { writeShared } from './shared-corners.js';

const UP = [0, 1, 0];
const LIES = {
  long: [30, 1, 2000, 'm'], // from its joint, along +z
  wide: [5, 0.3, 200, 'm'],
  spreads: [0, 0, 1], // how much wider it is for each metre along it
  wanders: [0, 0, 200, 'm'], // how far its middle strays to either side
  every: [126, 1, 5000, 'm'], // how long one such bend and its answer are
  starts: [0, -5000, 5000, 'm'], // where along that bend it begins
  nearer: [1.5, 1, 4], // how much of its making is spent on the end one stands at: 1 evenly
};
// Its middle and half its breadth, so far along it.
const lineOf = ({ wide, spreads, wanders, every, starts }) => [
  z => wanders * Math.sin(((z + starts) / every) * TAU),
  z => (wide + spreads * z) / 2,
];

/** The way itself. Joints: `ends`, the middle of both. */
export const beatenWay = definePart(
  'beatenWay',
  {
    ...LIES,
    high: [0.03, 0, 3, 'm'], // how much higher its middle lies than its edges
    rough: [0.035, 0, 1, 'm'], // how uneven it is
    ragged: [0.2, 0, 1], // how far its edges come and go, a share of its breadth
    rows: [90, 2, 600],
    across: [9, 2, 60],
    earth: [0x8a7253],
    mottled: [0.17, 0, 0.6],
    darker: [0.22, 0, 1], // how much darker it is at its edges
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, nearer, high, rough, ragged, rows, across, mottled, darker, wide } = own,
      chance = mulberry32(own.seed),
      earth = C(own.earth),
      [middle, half] = lineOf(own),
      many = own.detail ? Math.ceil(rows / (1 + own.detail)) : rows,
      corners = [],
      triangles = [];
    for (let i = 0; i <= many; i++)
      for (let j = 0; j <= across; j++) {
        const u = (j / across) * 2 - 1,
          edge = Math.abs(u),
          along = (i / many) ** nearer * long,
          tone = 1 + (chance() - 0.5) * 2 * mottled - darker * edge ** 3;
        corners.push([
          middle(along) + u * half(along) + edge ** 4 * (chance() - 0.5) * 2 * ragged * wide,
          high * (1 - edge) + chance() * rough,
          along + (i && i < many ? (chance() - 0.5) * Math.min(0.3, long / many) : 0),
          ...UP,
          tone,
        ]);
        if (i && j) {
          const d = corners.length - 1,
            b = d - across - 1;
          triangles.push(b - 1, d - 1, d, b - 1, d, b);
        }
      }
    within(into, own.stuff, own, builder => writeShared(builder, corners, triangles, earth));
    return { ends: [0, long].map(z => standAt(own, [middle(z), high, z], 2 * half(z), 1)) };
  },
);

/** What has come away from one of its sides: flat clods and rags of its earth, more of them near its beginning. No joints. */
export const wayRags = definePart(
  'wayRags',
  {
    ...LIES,
    side: [1, -1, 1], // 1 towards +x, -1 the other
    count: [90, 1, 4000],
    least: [0.3, 0.02, 20, 'm'],
    most: [1.1, 0.02, 40, 'm'],
    thick: [0.04, 0.002, 2, 'm'],
    strays: [0.7, 0, 50, 'm'], // how far out from its edge they lie
    earth: [0x855a4a],
    mottled: [0.1, 0, 0.6],
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, nearer, side, count, least, most, thick, strays, mottled } = own,
      chance = mulberry32(own.seed),
      earth = C(own.earth),
      [middle, half] = lineOf(own),
      corners = own.detail ? 5 : 7;
    within(into, own.stuff, own, builder => {
      for (let i = 0; i < count; i++) {
        const z = ((i + chance() * 0.8) / count) ** nearer * long,
          x = middle(z) + side * (half(z) + (chance() - 0.1) * strays),
          size = lerp(least, most, chance()) / 2,
          turn = chance() * TAU,
          tone = 1 + (chance() - 0.5) * 2 * mottled,
          edge = Array.from({ length: corners }, () => size * (0.7 + 0.45 * chance())),
          ring = (y, share, bright) =>
            edge.map((far, k) => {
              const angle = turn + (k / corners) * TAU;
              return [x + Math.sin(angle) * far * share, y, z + Math.cos(angle) * far * share * 1.3, bright * tone];
            });
        ringed(builder, [ring(-thick / 2, 1, 0.6), ring(thick / 4, 1, 0.95), ring(thick / 2, 0, 1)], earth);
      }
    });
    return {};
  },
);
