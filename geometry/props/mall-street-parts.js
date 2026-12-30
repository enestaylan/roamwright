/**
 * What stands along the street of a shopping centre, under glass or in its court: a pair of leaning lamps with lit tips, the cast post of an old street lamp, a winding channel of water with green islands between raised
 * kerbs, a lit box with a maker's name.
 *
 * ```js
 * import { waterRun } from 'roamwright/geometry/props/mall-street-parts.js';
 *
 * const { islands } = waterRun(into, { line: [[-12, 0], [-4, 1], [4, -1], [12, 0]], wide: 2.6, islands: 3 });
 * // on each island a plant of one's own
 * ```
 *
 * @level part
 * @need a water channel in a mall or a garden, modern leaning lamps, a cast-iron lamp post, a lit sign with a brand
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { bentRod, turned } from './turned.js';

/** Two poles that lean apart from one foot, the upper end of each shining. Joints: `tips`, the middle of what shines, and `flame`, where its light is. */
export const forkedLamp = definePart(
  'forkedLamp',
  {
    high: [5, 1, 15, 'm'], // of the longer one
    short: [0.84, 0.3, 1, 'times'], // the other beside it
    lean: [0.16, 0, 0.8, 'rad'], // of each, away from the other
    thick: [0.17, 0.03, 0.6, 'm'],
    tip: [0.95, 0, 5, 'm'], // how much of it shines
    foot: [0.5, 0.1, 2, 'm'],
    color: [0x4a5056],
    lit: [true],
    diffuser: [0xf4f3ee],
    power: [0.42, 0, 3],
  },
  (into, own) => {
    const { high, short, lean, thick, tip, foot, color, lit, diffuser, power, detail } = own,
      sides = [14, 8, 5][detail],
      poles = [
        [1, high],
        [-1, high * short],
      ].map(([s, long]) => ({ long, at: along => [s * (thick * 0.55 + Math.sin(lean) * along), Math.cos(lean) * along, s * 0.03] }));
    within(into, 'iron', own, builder => {
      metalBench(builder, own, color).casing([-foot / 2, 0, -foot * 0.36], [foot / 2, 0.14, foot * 0.36], { ease: 0.03 });
      for (const { long, at } of poles) bentRod(builder, [at(0.05), at(long - tip)], { thick, sides, across: [0, 0, 1] }, C(color));
    });
    const shine = C(diffuser).map(value => value * (lit ? power : 1));
    within(into, lit ? 'glow' : 'polished', own, builder => {
      for (const { long, at } of poles)
        bentRod(builder, [at(long - tip), at(long)], { thick: thick * 0.94, sides, across: [0, 0, 1] }, shine);
    });
    const middles = poles.map(({ long, at }) => at(long - tip / 2)),
      between = middles[0].map((value, axis) => (value + middles[1][axis]) / 2);
    return { tips: middles.map(place => standAt(own, place)), flame: standAt(own, between) };
  },
);

// From the ground to the plate its lantern stands on, as shares of half its foot and of its height.
const CAST = [
  [1, 0],
  [1, 0.03],
  [0.86, 0.05],
  [0.86, 0.15],
  [0.62, 0.18],
  [0.52, 0.2],
  [0.36, 0.24],
  [0.32, 0.27],
  [0.42, 0.285],
  [0.3, 0.3],
  [0.25, 0.84],
  [0.38, 0.86],
  [0.28, 0.88],
  [0.24, 0.95],
  [0.56, 0.985],
  [0.56, 1],
];

/** The post of a street lamp of cast iron: a foot with a base, a slender shaft with rings, a plate. Joint: `top`. */
export const castPost = definePart(
  'castPost',
  {
    high: [3, 0.6, 12, 'm'],
    wide: [0.38, 0.05, 2, 'm'], // of its foot
    ladder: [0.5, 0, 3, 'm'], // the bar near its top; 0 for none
    of: ['iron'],
    color: [0x1f2422],
  },
  (into, own) => {
    const { high, wide, ladder, of, color, detail } = own;
    within(into, of, own, builder => {
      turned(builder, CAST.filter((_, i) => detail < 2 || i % 3 === 0 || i === CAST.length - 1).map(([r, y]) => [(r * wide) / 2, y * high]), { sides: [16, 10, 6][detail] }, C(color)); // prettier-ignore
      if (ladder && detail < 2) bentRod(builder, [[-ladder / 2, high * 0.9, 0], [ladder / 2, high * 0.9, 0]], { thick: 0.03, across: [0, 0, 1] }, C(color)); // prettier-ignore
    });
    return { top: standAt(own, [0, high, 0], wide * 0.56) };
  },
);

// The corners of a flat piece in the order in which it is seen from where its normal points.
function facing(points, [nx, ny, nz]) {
  const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = points,
    [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
  return (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0 ? points.toReversed() : points;
}

// A line bent softly through its points, with the way it goes at each.
function softLine(points, pieces) {
  const at = i => points[Math.min(points.length - 1, Math.max(0, i))],
    line = [];
  for (let i = 0; i + 1 < points.length; i++)
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces,
        [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      line.push([0, 1].map(axis => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3))); // prettier-ignore
    }
  line.push(points.at(-1));
  return line.map((point, i) => {
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      [x, z] = [after[0] - before[0], after[1] - before[1]],
      long = Math.hypot(x, z) || 1;
    return { x: point[0], z: point[1], ax: x / long, az: z / long };
  });
}

/**
 * Water that winds between two raised kerbs along a line, with islands of turf in it. The floor goes on beside it. Joints: `islands`, the middle of the green of each, with its breadth, `plants`, where
 * something may grow on them, and `bars`, what one goes round.
 */
export const waterRun = definePart(
  'waterRun',
  {
    line: [
      [
        [-6, 0],
        [-2, 0.5],
        [2, -0.5],
        [6, 0],
      ],
    ], // `[x, z]` metres, of its middle // prettier-ignore
    wide: [2.4, 0.4, 20, 'm'],
    sway: [0.22, 0, 0.6, 'times'], // how much it grows broader and narrower along its way
    kerb: [0.24, 0.04, 1.5, 'm'], // how broad its kerbs are
    high: [0.34, 0.05, 1.5, 'm'],
    full: [0.55, 0, 1], // how high the water stands in them
    islands: [2, 0, 40],
    island: [2.4, 0.4, 20, 'm'], // how long one is
    color: [0xb0a48e], // of the kerbs
    water: [0x2a3a30],
    turf: [0x46602c],
    tufts: [5, 0, 40], // places for something to grow, on each island
  },
  (into, own) => {
    const { line: told, wide, sway, kerb, high, full, islands, island, color, water, turf, tufts, seed, detail } = own,
      line = softLine(told, [7, 4, 2][detail]),
      halfAt = i => (wide / 2) * (1 + sway * Math.sin(i * 0.55 + 1)),
      beside = ({ x, z, ax, az }, off) => [x - az * off, z + ax * off],
      put = (stuff, shade, write) =>
        within(into, stuff, own, builder => {
          const [corners, triangles] = [[], []];
          write((points, normal, tone) => addSheet(corners, triangles, facing(points, normal), normal, tone));
          writeShared(builder, corners, triangles, C(shade));
        }),
      raised = (y, [x, z]) => [x, y, z];
    // a wall along both sides, its top rounded over in three
    put('stone', color, sheet => {
      for (let i = 0; i + 1 < line.length; i++)
        for (const side of [-1, 1]) {
          const [a, b] = [line[i], line[i + 1]],
            [p, q] = [halfAt(i), halfAt(i + 1)],
            profile = [[kerb, 0], [kerb, high * 0.88], [kerb * 0.84, high], [kerb * 0.16, high], [0, high * 0.88], [0, 0]], // prettier-ignore
            out = [-a.az * side, a.ax * side];
          for (let k = 0; k + 1 < profile.length; k++) {
            const [[u0, y0], [u1, y1]] = [profile[k], profile[k + 1]],
              [nu, ny] = [y1 - y0, u0 - u1],
              long = Math.hypot(nu, ny) || 1,
              normal = [(out[0] * nu) / long, ny / long, (out[1] * nu) / long],
              points = [raised(y0, beside(a, side * (p + u0))), raised(y0, beside(b, side * (q + u0))), raised(y1, beside(b, side * (q + u1))), raised(y1, beside(a, side * (p + u1)))]; // prettier-ignore
            sheet(points, normal, 0.95 + 0.05 * ((i * 7 + k) % 3));
          }
        }
      // and one across each end
      for (const [i, way] of [
        [0, -1],
        [line.length - 1, 1],
      ]) {
        // prettier-ignore
        const here = line[i],
          reach = halfAt(i) + kerb,
          corner = (off, on, y) => raised(y, beside({ ...here, x: here.x + here.ax * way * on, z: here.z + here.az * way * on }, off)),
          box = [corner(-reach, 0, 0), corner(reach, 0, 0), corner(reach, kerb, 0), corner(-reach, kerb, 0)],
          top = box.map(([x, , z]) => [x, high, z]),
          face = (one, two, n) => sheet([box[one], box[two], top[two], top[one]], n);
        sheet(top, [0, 1, 0]);
        face(2, 3, [here.ax * way, 0, here.az * way]);
        face(0, 1, [-here.ax * way, 0, -here.az * way]);
      }
    });
    const level = high * full;
    put('polished', water, sheet => {
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b, p, q] = [line[i], line[i + 1], halfAt(i), halfAt(i + 1)];
        for (let k = 0; k < 4; k++) {
          const [u, v] = [k / 2 - 1, (k + 1) / 2 - 1],
            ripple = (n, m) => [0.05 * Math.sin(n * 2.3 + m * 5), 1, 0.05 * Math.cos(n * 1.7 + m * 3)];
          sheet([raised(level, beside(a, u * p)), raised(level, beside(a, v * p)), raised(level, beside(b, v * q)), raised(level, beside(b, u * q))], ripple(i, k), 0.9 + 0.2 * (((i * 5 + k * 3) % 7) / 7)); // prettier-ignore
        }
      }
    });
    const greens = Array.from({ length: islands }, (_, i) => {
      const step = Math.round(((i + 0.5) / islands) * (line.length - 1)),
        here = line[step],
        half = halfAt(step) * 0.58,
        around = [18, 12, 8][detail],
        ring = (more, y) =>
          Array.from({ length: around }, (_each, k) => {
            const angle = (k / around) * Math.PI * 2,
              // a rounded oblong, no ellipse
              square = value => Math.sign(value) * Math.pow(Math.abs(value), 0.62),
              [u, v] = [square(Math.cos(angle)) * (island / 2 + more), square(Math.sin(angle)) * (half + more)];
            return [here.x + here.ax * u - here.az * v, y, here.z + here.az * u + here.ax * v];
          }),
        rings = [ring(0.1, 0), ring(0.1, high * 0.86), ring(0.02, high * 0.92), ring(0, high * 0.9)],
        middle = [here.x, high * 0.98, here.z];
      const band = (sheet, low, top, looks) =>
        low.forEach((point, k) => {
          const n = (k + 1) % around,
            [dx, dz] = [point[0] - middle[0], point[2] - middle[2]],
            far = Math.hypot(dx, dz);
          sheet([point, top[k], top[n], low[n]], looks ?? [dx / far, 0, dz / far]);
        });
      put('stone', color, sheet => {
        band(sheet, rings[0], rings[1]);
        band(sheet, rings[1], rings[2], [0, 1, 0]);
      });
      put('leaf', turf, sheet => {
        const inner = ring(-half * 0.45, high * 0.97);
        band(sheet, rings[3], inner, [0, 1, 0]);
        inner.forEach((point, k) => sheet([point, middle, middle, inner[(k + 1) % around]], [0, 1, 0], 0.96));
      });
      return { middle: standAt(own, middle, half * 2, island), here, half };
    });
    const chance = mulberry32(seed),
      plants = greens.flatMap(({ here, half }) =>
        Array.from({ length: tufts }, (_, i) => {
          const u = ((i + 0.5) / tufts - 0.5) * island * 0.86,
            v = (chance() - 0.5) * half * 1.1;
          return standAt(own, [here.x + here.ax * u - here.az * v, high * 0.94, here.z + here.az * u + here.ax * v], undefined, undefined, { turn: chance() * 6 });
        }),
      ); // prettier-ignore
    const bars = [];
    for (let i = 0; i + 1 < line.length; i += 2) {
      const [a, b] = [line[i], line[Math.min(line.length - 1, i + 2)]],
        turn = Math.atan2(-(b.z - a.z), b.x - a.x);
      bars.push(standAt(own, [(a.x + b.x) / 2, 0, (a.z + b.z) / 2], Math.hypot(b.x - a.x, b.z - a.z), (halfAt(i) + kerb) * 2, { turn, high })); // prettier-ignore
    }
    return { islands: greens.map(({ middle }) => middle), plants, bars };
  },
);

/** A flat box whose face shines, on a wall or over a way. Its foot is at the joint, its back to the wall. Joint: `face`, the foot of the words on it. */
export const litBox = definePart(
  'litBox',
  {
    wide: [1.6, 0.03, 30, 'm'],
    high: [0.7, 0.05, 10, 'm'],
    deep: [0.14, 0.01, 1, 'm'],
    rim: [0.025, 0, 0.5, 'm'],
    color: [0x1d1f21],
    lit: [0xf3f1ea],
    power: [0.32, 0, 3],
  },
  (into, own) => {
    const { wide, high, deep, rim, color, lit, power } = own;
    within(into, 'iron', own, builder => metalBench(builder, own, color).casing([-wide / 2, 0, 0], [wide / 2, high, deep]));
    within(into, 'glow', own, builder => {
      const [corners, triangles] = [[], []],
        [x, z] = [wide / 2 - rim, deep + 0.004];
      addSheet(corners, triangles, [[-x, rim, z], [x, rim, z], [x, high - rim, z], [-x, high - rim, z]], [0, 0, 1]); // prettier-ignore
      writeShared(builder, corners, triangles, C(lit).map(value => value * power)); // prettier-ignore
    });
    return { face: standAt(own, [0, high * 0.3, deep + 0.006], wide - rim * 6, undefined, { high: high * 0.44 }) };
  },
);
