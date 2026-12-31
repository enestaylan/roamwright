/**
 * What stands in a sports hall or a yard to play and train at: a hoop on its arm, a net between posts, bars up a wall, a table to play over, benches and
 * racks of weights, a moving belt to run on.
 *
 * ```js
 * import { ballHoop, courtNet, wallBars } from 'roamwright/geometry/props/sport-parts.js';
 *
 * ballHoop(into, { held: 'wall', reach: 1.6 }); // its joint is the foot of the wall; the ring hangs before it
 * ballHoop(into, { held: 'post', high: 2.6, board: 1.1 }); // in a schoolyard
 * courtNet(into, { wide: 9.5, high: 2.43, deep: 1 }); // volleyball's
 * courtNet(into, { wide: 10, high: 1.1, deep: 1.05, broad: 0.2 }); // stretched across a stream to catch what comes down it
 * wallBars(into, { bays: 6 });
 * ```
 *
 * @level part
 * @need a hoop, a net, wall bars, a table for table tennis, weights or a treadmill
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { WOODEN } from './plank-top.js';
import { RUBBER, metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

const RING_OFF = 0.15, // metres from a hoop's board to its ring
  NET_DEEP = 0.42, // metres a hoop's net hangs
  PLAIN = { ease: 0, step: Infinity };

// Points round a level ring, the first at the back.
const ringOf = (radius, y, z, count) =>
  Array.from({ length: count }, (_, i) => {
    const angle = Math.PI + (i * Math.PI * 2) / count;
    return [Math.sin(angle) * radius, y, z + Math.cos(angle) * radius];
  });

/**
 * A hoop with its board and net. On a wall its joint is the wall's foot, the wall behind it; on a post, the ground under the post. The ring hangs
 * `reach` before that. Joints: `ring`, its middle; `face`, the middle of its board.
 */
export const ballHoop = definePart(
  'ballHoop',
  {
    high: [3.05, 0.5, 20, 'm'], // of the ring
    ring: [0.225, 0.05, 2, 'm'], // its radius
    reach: [1.2, 0.05, 6, 'm'], // from the wall or the post to the board's face
    held: ['wall'], // or 'post'
    bays: [0, 0, 24], // on a wall: crosses in each side frame of its arm, for one that reaches far into a court; 0 for a single stay
    board: [1.8, 0.2, 6, 'm'], // its breadth
    tall: [null, 0.1, 5, 'm'], // null, by the board's breadth
    net: [true],
    of: ['polished'], // its board's stuff: painted; 'clear', glass
    face: [0xf1efe9],
    mark: [0xb8402c], // the lines on the board, and the ring
    metal: [0x5a5f63],
    cord: [0xe9e6dc],
  },
  (into, own) => {
    const { high, ring, reach, held, bays, board, net, of, face, mark, metal, cord, detail } = own,
      tall = own.tall ?? board * 0.583,
      low = high - 0.15,
      middle = low + tall / 2,
      hoop = reach + RING_OFF + ring;
    within(into, of, own, builder => builder.box(0, low, reach - 0.02, board, tall, 0.03, C(face)));
    within(into, 'cloth', own, builder => {
      const square = (wide, up, over, thick) =>
        paintedLine(
          builder,
          [
            [-wide / 2, up],
            [wide / 2, up],
            [wide / 2, up + over],
            [-wide / 2, up + over],
          ],
          { wide: thick, closed: true, over: reach - 0.003 },
          C(mark),
        );
      square(board - 0.05, low + 0.025, tall - 0.05, 0.05);
      square(Math.min(0.59, board * 0.4), high, Math.min(0.45, tall * 0.45), 0.05);
      if (!net || detail > 1) return;
      const count = detail ? 6 : 12,
        [top, foot] = [ringOf(ring, high, hoop, count), ringOf(ring * 0.6, high - NET_DEEP, hoop, count)];
      for (let i = 0; i < count; i++)
        for (const way of [1, count - 1])
          timber(builder, top[i], foot[(i + way) % count], { wide: 0.008, thick: 0.008, across: [0, 0, 1], ...PLAIN }, C(cord));
    });
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, metal),
        back = reach - 0.04,
        arm = 0.05;
      if (held === 'post') {
        tube(
          [
            [0, 0, 0],
            [0, middle + 0.1, 0],
            [0, middle + 0.1, back],
          ],
          { thick: 0.12, bend: 0.35, sunk: true },
        );
        tube(
          [
            [0, middle * 0.72, 0],
            [0, low + 0.08, back],
          ],
          { thick: 0.05, sunk: true },
        );
      } else
        for (const side of [-1, 1]) {
          const x = side * Math.min(0.45, board * 0.3);
          plate([x, low, 0.01], [x, low + tall, 0.01], 0.14, 0.02);
          for (const y of [low + 0.12, low + tall - 0.12])
            tube(
              [
                [x, y, 0],
                [x, y, back],
              ],
              { thick: arm, sunk: true },
            );
          // one stay from its upper corner, or as many as the frame has bays
          const many = Math.max(1, Math.round(bays));
          for (let i = 0; i < many; i++)
            for (const way of bays ? [0, 1] : [0])
              tube(
                [
                  [x, low + (way ? 0.12 : tall - 0.12), (back * i) / many],
                  [x, low + (way ? tall - 0.12 : 0.12), (back * (i + 1)) / many],
                ],
                { thick: arm * (bays ? 0.45 : 0.7), sunk: true },
              );
          for (let i = 1; i < many; i++) tube([[x, low + 0.12, (back * i) / many], [x, low + tall - 0.12, (back * i) / many]], { thick: arm * 0.6, sunk: true }); // prettier-ignore
        }
    });
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, mark);
      tube(ringOf(ring, high, hoop, [20, 12, 8][detail]), { thick: 0.02, closed: true });
      plate([0, high, reach], [0, high, reach + RING_OFF], 0.14, 0.02);
    });
    return { ring: standAt(own, [0, high, hoop]), face: standAt(own, [0, middle, reach], board, undefined, { high: tall }) };
  },
);

/** A net stretched along x between two posts, its upper edge taped. Joints: `posts`, their feet; `middle`, over the middle of its tape. */
export const courtNet = definePart(
  'courtNet',
  {
    wide: [9.5, 0.3, 60, 'm'], // from post to post
    high: [2.43, 0.1, 12, 'm'], // of its upper edge
    deep: [1, 0.05, 12, 'm'], // the net's own height
    mesh: [0.1, 0.01, 1, 'm'],
    sag: [0, 0, 1, 'm'], // how much lower it hangs in the middle, as tennis' does
    tape: [0.06, 0, 0.5, 'm'],
    broad: [0.09, 0, 0.6, 'm'], // through a post; 0 for none, as on a table
    base: [0.3, 0, 2, 'm'], // the plate under a post that stands free; 0 for one let into the floor
    metal: [0x6f7579],
    cord: [0x26282a],
    band: [0xefece4],
  },
  (into, own) => {
    const { wide, high, deep, mesh, sag, tape, broad, base, metal, cord, band, detail } = own,
      each = mesh * [1, 2.5, 6][detail],
      topAt = x => high - sag * (1 - (2 * x) / wide) * (1 + (2 * x) / wide),
      hangs = x => Math.min(deep, topAt(x) - 0.01), // no lower than what it stands on
      half = wide / 2 - broad / 2,
      thick = 0.004 * [1, 1.6, 3][detail],
      flat = { wide: thick, thick, ...PLAIN, end: 1 };
    within(into, 'cloth', own, builder => {
      const [dark, light] = [C(cord), C(band)],
        columns = Math.max(2, Math.round((half * 2) / each)),
        rows = Math.max(1, Math.round(deep / each)),
        spans = sag ? 8 : 1,
        xs = Array.from({ length: spans + 1 }, (_, i) => -half + (2 * half * i) / spans),
        along = (downAt, shape, color) => {
          for (let i = 0; i < spans; i++)
            timber(
              builder,
              [xs[i], topAt(xs[i]) - downAt(xs[i]), 0],
              [xs[i + 1], topAt(xs[i + 1]) - downAt(xs[i + 1]), 0],
              { across: [0, 1, 0], ...shape },
              color,
            );
        };
      for (let i = 0; i <= columns; i++) {
        const x = -half + (2 * half * i) / columns,
          top = topAt(x);
        timber(builder, [x, top - hangs(x), 0], [x, top, 0], flat, dark);
      }
      for (let i = 1; i <= rows; i++) along(x => (hangs(x) * i) / rows, flat, dark);
      if (tape) along(() => tape / 2, { wide: tape, thick: 0.008, ...PLAIN, end: 1 }, light);
    });
    if (broad)
      within(into, 'iron', own, builder => {
        const { tube, plate } = metalBench(builder, own, metal);
        for (const side of [-1, 1]) {
          tube(
            [
              [(side * wide) / 2, 0, 0],
              [(side * wide) / 2, high + 0.06, 0],
            ],
            { thick: broad },
          );
          if (base) plate([(side * wide) / 2, 0, 0], [(side * wide) / 2, 0.02, 0], base, base);
        }
      });
    return { posts: [-1, 1].map(side => standAt(own, [(side * wide) / 2, 0, 0])), middle: standAt(own, [0, high - sag, 0], wide) };
  },
);

/** Bars up a wall between uprights, to climb, hang and stretch at. The wall is behind it. Joint: `top`. */
export const wallBars = definePart(
  'wallBars',
  {
    bays: [3, 1, 40],
    each: [0.9, 0.2, 4, 'm'], // the breadth of one bay
    high: [2.6, 0.3, 12, 'm'],
    every: [0.165, 0.05, 1, 'm'], // from bar to bar
    deep: [0.13, 0.03, 1, 'm'],
    thick: [0.034, 0.01, 0.2, 'm'], // through a bar
    ...WOODEN,
    wood: [0xb98d58],
  },
  (into, own) => {
    const { bays, each, high, every, deep, thick, wood, detail } = own,
      wide = bays * each;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        rungs = Math.floor((high - 0.25) / every);
      for (let i = 0; i <= bays; i++) board([-wide / 2 + i * each, 0, deep / 2], [-wide / 2 + i * each, high, deep / 2], 0.035, deep);
      // the uppermost stands out, so that one hangs clear of the others
      for (let i = 0; i <= rungs; i++) {
        const [y, z] = [0.16 + i * every, i === rungs ? deep + thick : deep - thick * 0.7];
        board([-wide / 2, y, z], [wide / 2, y, z], thick, thick * 0.8, { ease: detail ? 0 : thick * 0.3, step: Infinity });
      }
    });
    return { top: standAt(own, [0, high, deep / 2], wide, deep) };
  },
);

/** A table to play over a low net, on a frame that folds and rolls. Joint: `top`. */
export const playTable = definePart(
  'playTable',
  {
    wide: [2.74, 0.4, 8, 'm'],
    deep: [1.525, 0.3, 5, 'm'],
    high: [0.76, 0.2, 1.5, 'm'],
    net: [0.1525, 0, 1, 'm'], // how high; 0 for none
    top: [0x24507a],
    line: [0xf0eee6],
    metal: [0x2a2c2e],
  },
  (into, own) => {
    const { wide, deep, high, net, top, line, metal, detail } = own;
    within(into, 'polished', own, builder => {
      for (const side of [-1, 1]) builder.box((side * wide) / 4, high - 0.022, 0, wide / 2 - 0.004, 0.022, deep, C(top));
      const white = C(line),
        paint = (points, closed = false) => paintedLine(builder, points, { wide: 0.02, closed, lies: true, over: high + 0.001 }, white),
        [a, b] = [wide / 2 - 0.01, deep / 2 - 0.01];
      paint(
        [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ],
        true,
      );
      paint([
        [-a, 0],
        [a, 0],
      ]);
    });
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, metal);
      for (const side of [-1, 1]) {
        plate(
          [side * (wide / 2 - 0.05), high - 0.05, -deep / 2 + 0.06],
          [side * (wide / 2 - 0.05), high - 0.05, deep / 2 - 0.06],
          0.03,
          0.05,
        );
        for (const z of [-1, 1]) {
          plate(
            [side * 0.12, high - 0.05, z * (deep / 2 - 0.06)],
            [side * (wide / 2 - 0.05), high - 0.05, z * (deep / 2 - 0.06)],
            0.03,
            0.05,
          );
          tube(
            [
              [side * wide * 0.36, high - 0.04, z * deep * 0.36],
              [side * wide * 0.34, 0.003, z * deep * 0.36],
            ],
            { thick: 0.035 },
          );
        }
        tube(
          [
            [side * wide * 0.35, 0.16, -deep * 0.36],
            [side * wide * 0.35, 0.16, deep * 0.36],
          ],
          { thick: 0.025, sunk: true },
        );
      }
    });
    if (net)
      courtNet(into, {
        at: standAt(own, [0, high, 0], 0, 0, { turn: Math.PI / 2 }).at,
        bone: own.bone,
        wide: deep + 0.3,
        high: net,
        deep: net - 0.01,
        mesh: 0.03,
        tape: 0.015,
        broad: 0.012,
        base: 0,
        metal,
        detail: Math.max(1, detail),
      });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** Weights in pairs on the sloping shelves of a rack, the heavier the lower. Its front is +z. Joints: `shelves`. */
export const weightRack = definePart(
  'weightRack',
  {
    wide: [2.1, 0.4, 8, 'm'],
    high: [1.02, 0.2, 2.4, 'm'],
    deep: [0.55, 0.2, 2, 'm'],
    shelves: [3, 1, 8],
    each: [0.21, 0.08, 1, 'm'], // from one weight to the next
    full: [0.94, 0, 1],
    metal: [0x34383b],
    weights: [RUBBER],
    grip: [0xa9adaf],
  },
  (into, own) => {
    const { wide, high, deep, shelves, each, full, metal, weights, grip, detail } = own,
      joints = [];
    within(into, 'iron', own, builder => {
      const { plate, tube, chance } = metalBench(builder, own, metal),
        bench = { heavy: metalBench(builder, own, weights), bar: metalBench(builder, own, grip) };
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.03);
        plate([x, 0.03, -deep / 2], [x, 0.03, deep / 2], 0.06, 0.06);
        plate([x, 0.05, deep * 0.3], [x, high, -deep * 0.42], 0.06, 0.05, { across: [1, 0, 0] });
      }
      for (let shelf = 0; shelf < shelves; shelf++) {
        const share = (shelf + 0.75) / (shelves + 0.35),
          y = 0.05 + share * (high - 0.05),
          z = deep * (0.3 - 0.72 * share) + 0.13,
          size = 0.085 * (1 - (0.34 * shelf) / shelves),
          count = Math.floor((wide - 0.2) / each);
        for (const [dy, dz] of [
          [-0.045, 0.1],
          [0, -0.06],
        ])
          tube(
            [
              [-wide / 2 + 0.03, y + dy, z + dz],
              [wide / 2 - 0.03, y + dy, z + dz],
            ],
            { thick: 0.035, sunk: true },
          );
        joints.push(standAt(own, [0, y, z], wide - 0.1, 0.3));
        for (let i = 0; i < count; i++) {
          if (chance() > full) continue;
          const x = (i - (count - 1) / 2) * each,
            lift = y + size + 0.005,
            // it lies down the slope of its shelf
            end = [0.045, 0.13].map(off => [
              [x, lift + off * 0.28, z + 0.02 - off],
              [x, lift - off * 0.28, z + 0.02 + off],
            ]);
          bench.heavy.tube([end[1][0], end[0][0]], { thick: size * 2 });
          bench.heavy.tube([end[0][1], end[1][1]], { thick: size * 2 });
          if (!detail) bench.bar.tube([end[0][0], end[0][1]], { thick: 0.03, sunk: true });
        }
      }
    });
    return { shelves: joints };
  },
);

/** A padded bench to lie on under a bar of weights in its forks, or without them to sit on. Its head is at -z. Joints: `seat`, `bar`. */
export const pressBench = definePart(
  'pressBench',
  {
    long: [1.25, 0.4, 3, 'm'],
    wide: [0.3, 0.15, 1, 'm'],
    high: [0.44, 0.2, 1, 'm'],
    raised: [0, 0, 1.4, 'radians'], // how far its back stands up
    plates: [2, 0, 6], // on each end of the bar; 0 for a bar alone
    forks: [1.02, 0, 2.4, 'm'], // how high the bar lies; 0 for no bar
    pad: [0x2a2c30],
    metal: [0x3b3f43],
    weights: [RUBBER],
    grip: [0xa9adaf],
  },
  (into, own) => {
    const { long, wide, high, raised, plates, forks, pad, metal, weights, grip, detail } = own,
      hinge = long * 0.12,
      rest = long * 0.62,
      head = [0, high + Math.sin(raised) * rest, hinge - Math.cos(raised) * rest],
      y = forks,
      z = -long / 2 - 0.02;
    within(into, 'cloth', own, builder => {
      const cushion = (from, to) =>
        timber(builder, from, to, { wide, thick: 0.07, ease: detail ? 0 : 0.018, step: Infinity, end: 1, across: [1, 0, 0] }, C(pad));
      cushion([0, high - 0.035, hinge + 0.02], [0, high - 0.035, long / 2]);
      cushion([0, high - 0.035, hinge], [0, head[1] - 0.035, head[2]]);
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      plate([0, high - 0.1, -long / 2], [0, high - 0.1, long / 2 - 0.1], 0.06, 0.06);
      for (const end of [-long / 2 + 0.08, long / 2 - 0.16]) {
        plate([0, 0.03, end], [0, high - 0.1, end], 0.06, 0.06);
        plate([-0.3, 0.025, end], [0.3, 0.025, end], 0.06, 0.05);
      }
      if (raised)
        tube(
          [
            [0, high - 0.1, hinge - rest * 0.7],
            [0, (high + head[1]) / 2 - 0.08, (hinge + head[2]) / 2],
          ],
          { thick: 0.04, sunk: true },
        );
      if (!forks) return;
      for (const side of [-1, 1]) {
        plate([side * 0.5, 0, z], [side * 0.5, y + 0.06, z - 0.03], 0.06, 0.06);
        plate([side * 0.5, 0.025, z - 0.25], [side * 0.5, 0.025, z + 0.3], 0.06, 0.05);
        plate([side * 0.5, y - 0.03, z], [side * 0.5, y - 0.03, z + 0.09], 0.05, 0.02);
        plate([side * 0.5, y - 0.03, z + 0.085], [side * 0.5, y + 0.03, z + 0.085], 0.05, 0.012);
      }
      plate([-0.5, 0.35, z - 0.01], [0.5, 0.35, z - 0.01], 0.05, 0.05);
      const bar = [y, z + 0.045];
      metalBench(builder, own, grip).tube(
        [
          [-1.1, ...bar],
          [1.1, ...bar],
        ],
        { thick: 0.028 },
      );
      const heavy = metalBench(builder, own, weights);
      for (const side of [-1, 1])
        for (let i = 0; i < plates; i++)
          heavy.tube(
            [
              [side * (0.72 + i * 0.05), ...bar],
              [side * (0.76 + i * 0.05), ...bar],
            ],
            { thick: 0.42 - i * 0.07 },
          );
    });
    return { seat: standAt(own, [0, high, long * 0.3], wide, long * 0.3), bar: standAt(own, [0, y, z + 0.045], 2.2) };
  },
);

/** A belt that runs under whoever walks on it, with its rails and its panel. One faces -z on it, the panel at its head there. Joints: `belt`, `panel`. */
export const runningBelt = definePart(
  'runningBelt',
  {
    long: [1.75, 0.5, 5, 'm'],
    wide: [0.82, 0.3, 3, 'm'],
    high: [0.18, 0.05, 1, 'm'], // of the belt over the floor
    rail: [1.35, 0.4, 2.4, 'm'], // how high the panel stands
    metal: [0x4a4f54],
    belt: [0x1d1e20],
    shown: [0x7fb7c8], // what its panel shows; null for one that is off
  },
  (into, own) => {
    const { long, wide, high, rail, metal, belt, shown, detail } = own,
      z = -long / 2 + 0.14;
    within(into, 'cloth', own, builder => builder.box(0, high - 0.03, 0.05, wide - 0.26, 0.034, long - 0.14, C(belt)));
    within(into, 'iron', own, builder => {
      const { plate, tube, casing } = metalBench(builder, own, metal);
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.065);
        plate([x, high / 2 + 0.015, -long / 2 + 0.2], [x, high / 2 + 0.015, long / 2], 0.13, high - 0.03);
        plate([x, high / 2, z], [x, rail - 0.08, z - 0.12], 0.07, 0.1, { across: [1, 0, 0] });
        tube(
          [
            [x, rail - 0.22, z - 0.08],
            [x, rail - 0.3, z + 0.55],
          ],
          { thick: 0.04 },
        );
      }
      casing([-wide / 2, 0, -long / 2], [wide / 2, high + 0.1, -long / 2 + 0.34], { ease: detail ? 0 : 0.03 });
      plate([0, rail - 0.18, z - 0.13], [0, rail + 0.1, z - 0.2], wide * 0.86, 0.05, { across: [1, 0, 0] });
    });
    if (shown !== null)
      within(into, 'glow', own, builder =>
        // a finger off the panel, leaning back as that does
        timber(
          builder,
          [0, rail - 0.1, z - 0.121],
          [0, rail + 0.06, z - 0.161],
          { wide: wide * 0.5, thick: 0.004, across: [1, 0, 0], ...PLAIN, end: 1 },
          C(shown),
        ),
      );
    // where one runs, the face to its panel
    return {
      station: standAt(own, [0, high, 0.1], undefined, undefined, { turn: Math.PI }),
      belt: standAt(own, [0, high, 0.05], wide - 0.26, long - 0.14),
      panel: standAt(own, [0, rail, z - 0.14], wide * 0.8),
    };
  },
);
