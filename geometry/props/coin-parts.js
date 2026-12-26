/**
 * Struck coins, one by one or laid in rows over something round: a hoard, a mask of gold, a shirt of discs sewn on, the scales of a costume. They go
 * into any sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw a
 * thousand of them as one. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { coinHeap, layCoin, layCoinRows } from 'roamwright/geometry/props/coin-parts.js';
 *
 * const into = new GeometryBuilder();
 * layCoin(into, { at: [0.4, 0, 0], wide: 0.03 }); // one lying on its face
 * // a sleeve of them down a forearm, bare on the side that lies against the body
 * layCoinRows(into, { stations: [[0, 0.046, 0.047], [-0.14, 0.038, 0.04], [-0.24, 0.028, 0.033]], from: -0.6, to: 3.8, wide: 0.034 });
 * coinHeap(into, { wide: 0.7, deep: 0.45, high: 0.06, count: 90 }); // what fills a chest
 * ```
 *
 * @level part
 * @need coins lying about, a heap of them in a chest or on a floor, or rows of coins, discs or scales over a body, a limb or a helmet
 * @module
 */
import { LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { ringed } from './limb.js';

// Half its breadth and its height, for one a metre across: a rim that stands over the field.
const STRUCK = [
    [0.5, 0],
    [0.5, 0.1],
    [0.45, 0.13],
    [0.39, 0.12],
    [0.35, 0.065],
    [0, 0.1],
  ],
  ROUND = 12,
  ROW = 0.87, // from row to row, of what lies between two in a row: each lies in the gap of two
  LAP = 0.1, // how far one leans over the next, radians
  GOLD = [0xdcb45c, 0xbd8d3d, 0xbd8d3d],
  UP = new Vector3(0, 1, 0),
  shapes = new Map(),
  frame = new Matrix4(),
  turned = new Quaternion(),
  about = new Quaternion(),
  scale = new Vector3(),
  spot = new Vector3(),
  facing = new Vector3();

/**
 * A coin lying on its back, a metre across, its foot at the origin: the same shape for each that asks for it.
 * @param {number} [sides] How round it is.
 * @returns {import('three').BufferGeometry} Not to be changed.
 */
export function coinShape(sides = ROUND) {
  if (!shapes.has(sides)) {
    const outline = STRUCK.map(([radius, high]) => new Vector2(radius, high));
    shapes.set(sides, new LatheGeometry(outline, sides).toNonIndexed());
  }
  return shapes.get(sides);
}

/**
 * Lays one coin.
 * @param {{ add: Function }} sink
 * @param {object} coin
 * @param {number[]} coin.at Where its back lies, `[x, y, z]` metres.
 * @param {number[]} [coin.out=[0, 1, 0]] The way its face looks; of any length.
 * @param {number} [coin.wide=0.03] Metres across.
 * @param {number} [coin.thick=1] How thick, times a struck coin's own.
 * @param {number} [coin.turn=0] Its turn about that way, radians.
 * @param {number[]} [coin.color] Linear.
 * @param {number} [coin.sides] How round it is.
 */
export function layCoin(sink, { at, out = [0, 1, 0], wide = 0.03, thick = 1, turn = 0, color = C(GOLD[0]), sides = ROUND }) {
  turned.setFromUnitVectors(UP, facing.set(...out).normalize());
  if (turn) turned.multiply(about.setFromAxisAngle(UP, turn));
  frame.compose(spot.set(...at), turned, scale.set(wide, wide * thick, wide));
  sink.add(coinShape(sides), color, frame);
}

/**
 * Lays coins about a place as they were dropped, no two at one slant.
 * @param {{ add: Function }} sink A geometry builder or another holder of instances.
 * @param {object} options Metres.
 * @param {number} options.x The middle of where they lie.
 * @param {number} options.z
 * @param {number} [options.reach=0.5] How far from there the outermost lie, along x and along z.
 * @param {number} [options.count=5]
 * @param {(x: number, z: number) => number} options.ground The height of what they lie on.
 * @param {number} [options.wide=0.03]
 * @param {number[]} [options.colors] sRGB hex: one of them to each.
 * @param {number} [options.vary=0.14] How much lighter or darker one is than the next.
 * @param {number} [options.sides] How round they are.
 * @param {number} [options.seed=1]
 */
export function strewCoins(sink, { x, z, reach = 0.5, count = 5, ground, wide = 0.03, colors = GOLD, vary = 0.14, sides, seed = 1 }) {
  const chance = mulberry32(seed),
    off = most => (chance() * 2 - 1) * most;
  for (let i = 0; i < count; i++) {
    const [cx, cz] = [x + off(reach), z + off(reach)],
      color = C(colors[i % colors.length], vary, chance);
    layCoin(sink, { at: [cx, ground(cx, cz) + wide * 0.25, cz], out: [off(0.2), 1, off(0.2)], wide, turn: off(3), sides, color });
  }
}

/**
 * Lays coins in rows round something that runs along y, each row half a coin on from the one before, and each coin leaning as the round narrows
 * there. For what lies along another way, the sink's own frame (`M`) is turned.
 * @param {{ add: Function }} sink
 * @param {object} rows
 * @param {number[][]} rows.stations What they lie on, from one end to the other: `[y, halfWide, halfDeep, x, z]` metres, the middle of the round at
 *   `x`, `z` (0 if not said).
 * @param {number} [rows.wide=0.034] Metres across a coin.
 * @param {number} [rows.pitch] From one to the next, along and round; nine tenths of that, so that each lies over the next a little.
 * @param {number} [rows.from=0] Where round it a row begins, radians from +z towards +x, and where it ends.
 * @param {number} [rows.to] All round, if not said.
 * @param {number} [rows.off=0] How far off the round they lie, metres.
 * @param {number[]} [rows.colors] sRGB, taken by chance.
 * @param {number} [rows.vary=0.14] How far the tone of one may be from another's.
 * @param {number} [rows.thick]
 * @param {number} [rows.sides]
 * @param {(row: number, angle: number) => boolean} [rows.but] Which are left out, by their row and where round it they lie.
 * @param {number} [rows.seed=1]
 * @returns {number} How many it laid.
 */
export function layCoinRows(
  sink,
  {
    stations,
    wide = 0.034,
    pitch = wide * 0.9,
    from = 0,
    to = from + TAU,
    off = 0,
    colors = GOLD,
    vary = 0.14,
    thick,
    sides,
    but,
    seed = 1,
  },
) {
  const chance = mulberry32(seed),
    whole = to - from > TAU - 0.01,
    rows = evenRows(stations, pitch * ROW);
  let laid = 0;
  rows.forEach(([y, halfWide, halfDeep, x, z], row) => {
    const [before, after] = [rows[Math.max(0, row - 1)], rows[Math.min(rows.length - 1, row + 1)]],
      along = after[0] - before[0] || 1,
      way = arcWay(halfWide + off, halfDeep + off, from, to),
      count = Math.max(whole ? 5 : 2, Math.round(way.long / pitch));
    for (let i = 0; i < count; i++) {
      const angle = way.at((i + 0.5 * (row % 2)) / (whole ? count : count - 0.5));
      if (but?.(row, angle)) continue;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)],
        [nx, nz] = [sin / halfWide, cos / halfDeep],
        slope = ((after[1] - before[1]) * sin + after[3] - before[3]) * nx + ((after[2] - before[2]) * cos + after[4] - before[4]) * nz,
        out = facing.set(nx, -slope / along, nz).normalize();
      // each lies with one edge on the coin before it and one on the row before, as scales do
      layCoin(sink, {
        at: [x + (halfWide + off) * sin, y, z + (halfDeep + off) * cos],
        out: [out.x + LAP * cos, out.y + LAP * Math.sign(along), out.z - LAP * sin],
        ...{ wide, thick, sides, turn: chance() * TAU },
        color: C(colors[Math.floor(chance() * colors.length)], vary, chance),
      });
      laid++;
    }
  });
  return laid;
}

// Rows an even step apart, whatever the stations are.
function evenRows(stations, step) {
  const full = stations.map(station => [0, 1, 2, 3, 4].map(i => station[i] ?? 0)),
    gone = [0];
  for (let k = 1; k < full.length; k++) gone.push(gone[k - 1] + Math.hypot(...[0, 3, 4].map(i => full[k][i] - full[k - 1][i])));
  const count = Math.max(1, Math.round(gone.at(-1) / step));
  let k = 1;
  return Array.from({ length: count + 1 }, (_, row) => {
    const at = (row / count) * gone.at(-1);
    while (k < full.length - 1 && gone[k] < at) k++;
    return full[k].map((value, i) => lerp(full[k - 1][i], value, (at - gone[k - 1]) / (gone[k] - gone[k - 1] || 1)));
  });
}

// The way round a flat round from one angle to another: how long it is, and the angle at a share of it.
function arcWay(wide, deep, from, to, steps = 48) {
  const gone = [0],
    angle = i => from + (i / steps) * (to - from);
  for (let i = 1; i <= steps; i++)
    gone.push(
      gone[i - 1] + Math.hypot(wide * (Math.sin(angle(i)) - Math.sin(angle(i - 1))), deep * (Math.cos(angle(i)) - Math.cos(angle(i - 1)))),
    );
  const long = gone[steps];
  return {
    long,
    at(share) {
      const want = Math.min(share, 1) * long;
      let i = 1;
      while (i < steps && gone[i] < want) i++;
      return angle(i - 1 + (want - gone[i - 1]) / (gone[i] - gone[i - 1] || 1));
    },
  };
}

/**
 * Lays the cloth or the skin that rows of coins are sewn or pressed on, a little within them, so that nobody sees through between two of them.
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} backing
 * @param {number[][]} backing.stations As {@link layCoinRows} takes them, from the lowest up or from the highest down.
 * @param {number[]} backing.color Linear.
 * @param {number} [backing.sides=16]
 */
export function layBacking(builder, { stations, color, sides = 16 }) {
  const upward = stations.at(-1)[0] > stations[0][0] ? stations : [...stations].reverse();
  ringed(
    builder,
    upward.map(([y, halfWide, halfDeep, x = 0, z = 0]) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (i / sides) * TAU;
        return [x + halfWide * Math.sin(angle), y, z + halfDeep * Math.cos(angle)];
      }),
    ),
    color,
  );
}

/** Coins heaped by themselves: a low mound of them, those on top lying as they slid. Joint: `top`. */
export const coinHeap = definePart(
  'coinHeap',
  {
    wide: [null, 0.02, 40, 'm'], // as its joint says, or 0.6
    deep: [null, 0.02, 40, 'm'],
    high: [0.08, 0.002, 10, 'm'],
    full: [2.4, 0.5, 12], // how it falls to its edge: 1 is a cone, more is level on top
    count: [80, 0, 4000], // of those that are seen by themselves
    coin: [0.028, 0.004, 1, 'm'], // across one
    colors: [GOLD],
    vary: [0.14, 0, 1],
    of: ['polished'],
  },
  (into, own) => {
    const { fits, high, full, count, coin, colors, vary, detail, seed } = own,
      wide = own.wide ?? fits?.wide ?? 0.6,
      deep = own.deep ?? fits?.deep ?? wide,
      chance = mulberry32(seed),
      rises = (x, z) => high * (1 - Math.min(1, Math.hypot((2 * x) / wide, (2 * z) / deep)) ** full),
      ground = C(colors[colors.length - 1]).map(value => value * 0.55); // between them it is dark
    within(into, own.of, own, builder => {
      sampleSurface(
        builder,
        detail ? 10 : 20,
        detail ? 3 : 6,
        (u, v) => {
          const [angle, out] = [-u * TAU, Math.max(0.004, 1 - v)],
            [x, z] = [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2];
          return [x, rises(x, z), z];
        },
        ground,
      );
      for (let i = 0; i < Math.round(count / (1 + detail)); i++) {
        const [angle, out] = [i * 2.4 + chance(), Math.sqrt((i + chance()) / count) * 0.94],
          [x, z] = [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2],
          slope = [rises(x - 0.01, z) - rises(x + 0.01, z), 0.02, rises(x, z - 0.01) - rises(x, z + 0.01)];
        layCoin(builder, {
          at: [x, rises(x, z) + coin * 0.03 * chance(), z],
          out: [slope[0] + (chance() - 0.5) * 0.02, 0.02, slope[2] + (chance() - 0.5) * 0.02],
          ...{ wide: coin * (0.92 + 0.16 * chance()), sides: detail ? 8 : ROUND, turn: chance() * TAU },
          color: C(colors[Math.floor(chance() * colors.length)], vary, chance),
        });
      }
    });
    return { top: standAt(own, [0, high, 0], wide * 0.5, deep * 0.5) };
  },
);

/** One coin lying on its back, its foot at the joint, for one that is paid, spun or dug up. Joint: `top`. */
export const struckCoin = definePart(
  'struckCoin',
  {
    wide: [0.03, 0.004, 4, 'm'],
    thick: [1, 0.2, 6, 'times'], // times a struck coin's own
    color: [GOLD[0]],
    stamp: [null], // the colour of a small round struck into its face, aside from the middle: the crescent that is left is its mark
    stands: [false], // on its edge, its middle at the joint and its face to +x
    of: ['polished'],
  },
  (into, own) => {
    const { wide, thick, color, stamp, stands, of, detail } = own,
      sides = [32, 16, 8][detail],
      high = STRUCK.reduce((most, [, up]) => Math.max(most, up), 0) * wide * thick;
    within(into, of, own, builder => {
      if (!stands) {
        layCoin(builder, { at: [0, 0, 0], out: [0, 1, 0], wide, thick, color: C(color), sides });
        if (stamp !== null)
          layCoin(builder, { at: [wide * 0.12, high * 0.62, 0], out: [0, 1, 0], wide: wide * 0.56, thick, color: C(stamp), sides });
        return;
      }
      // two of half its thickness back to back, for it is seen from both sides
      for (const side of [-1, 1]) {
        const face = { out: [side, 0, 0], thick: thick / 2, sides };
        layCoin(builder, { ...face, at: [0, 0, 0], wide, color: C(color) });
        if (stamp !== null) layCoin(builder, { ...face, at: [side * high * 0.31, 0, wide * 0.12], wide: wide * 0.56, color: C(stamp) });
      }
    });
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);
