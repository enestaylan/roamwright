/**
 * What a washroom has: basins in a row under a mirror, on a counter, on columns or on the wall; a closet to sit on or to squat over; cubicles
 * with doors; and the box on the wall that gives soap, towels or warm air. Each has the wall at its back and its front to +z, its middle over
 * its joint, x across.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { basinRow, closet, cubicles } from 'roamwright/geometry/props/restroom-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { places } = cubicles(into, { across: 4, ajar: 0.5 });
 * for (const place of places) closet(into, { at: place.at });
 * basinRow(into, { basins: 1, stand: 'column', mirror: 0 }); // one alone, on its foot
 * ```
 *
 * @level part
 * @need washbasins under a mirror, a toilet, cubicles with doors, a soap or towel box, a hand dryer
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, OVER, standAt, within } from './craft.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { flatPiece } from './timber.js';
import { turnedAt } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const CHINA = 0xe9e8e3,
  SILVER = 0xc9d3d8, // a mirror, where nothing is mirrored
  DARK = 0x23282a,
  OPEN = 1.5, // radians a door that stands open is swung in: all but against the wall beside it
  LEAF = 0.025; // metres: a cubicle's door

// An oval outline, as `flatPiece` takes it: `x` and `z` its half sizes, its back cut straight at `back` shares of its depth.
const oval = (x, z, count, back = 1) =>
  Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2).map(angle => [
    Math.sin(angle) * x,
    Math.max(-z * back, Math.cos(angle) * z),
  ]);

/**
 * Washbasins in a row, each with its tap, with a mirror over them. Joints: `basins` (the floor of each), `places` (where one stands to wash,
 * looking at the wall), `top` (the counter, where there is one).
 */
export const basinRow = definePart(
  'basinRow',
  {
    basins: [3, 1, 40],
    each: [0.8, 0.35, 3, 'm'], // from one to the next
    deep: [0.52, 0.2, 1.5, 'm'],
    high: [0.82, 0.3, 1.3, 'm'], // of the counter, or of what the bowls stand on
    stand: ['counter'], // or 'column', 'wall'
    bowl: [0.42, 0.12, 1.2, 'm'],
    tall: [0.13, 0.03, 0.5, 'm'], // of a bowl
    apron: [0.16, 0, 1.2, 'm'], // how far the counter's front comes down
    tap: [0.24, 0, 1, 'm'], // how high they rise over the counter, 0 for none
    mirror: [0.9, 0, 3, 'm'], // its height, 0 for none
    over: [1.12, 0.4, 2.4, 'm'], // the height of its lower edge
    single: [true], // one mirror for all of them; `false`, one to each
    of: ['stone'], // the counter
    color: [0x55585a],
    china: [CHINA],
    metal: [STEEL],
    silver: [SILVER],
  },
  (into, own) => {
    const { basins, each, deep, high, stand, bowl, tall, apron, tap, mirror, over, single, of, color, china, metal, silver, detail } = own,
      wide = basins * each,
      spots = Array.from({ length: basins }, (_, i) => (i - (basins - 1) / 2) * each),
      round = Math.min(bowl, each * 0.92, (deep - 0.06) * 1.2) / 2,
      z = deep / 2 - round * 0.84 - 0.03, // the middle of the bowls
      side = [
        [0, 0, 0.8],
        [round * 0.5, 0, 0.85],
        [round * 0.82, tall * 0.4],
        [round, tall],
        [round * 0.93, tall],
        [round * 0.72, tall * 0.42, 0.86],
        [round * 0.4, tall * 0.16, 0.76],
        [0, tall * 0.12, 0.7],
      ];
    if (stand === 'counter')
      within(into, of, own, builder => {
        const { casing } = metalBench(builder, own, color);
        casing([-wide / 2, high - 0.035, -deep / 2], [wide / 2, high, deep / 2]);
        if (apron)
          casing([-wide / 2 + 0.01, high - apron, deep / 2 - 0.045], [wide / 2 - 0.01, high - 0.035, deep / 2 - 0.02], { against: OVER });
        for (const s of [-1, 1])
          casing(
            [(s * wide) / 2 - (s > 0 ? 0.05 : 0.01), 0, -deep / 2],
            [(s * wide) / 2 + (s > 0 ? 0.01 : 0.05), high - 0.035, deep / 2 - 0.05],
            { against: OVER },
          );
      });
    within(into, 'polished', own, builder => {
      for (const x of spots) {
        turnedAt(builder, [x, high, z], side, { sides: sidesFor(round, detail), flat: 0.84 }, C(china));
        if (stand === 'column')
          turnedAt(builder, [x, 0, z - round * 0.3], [[0, 0], [0.13, 0], [0.12, 0.03], [0.075, 0.2], [0.075, high * 0.75], [0.11, high]], { sides: sidesFor(0.12, detail) }, C(china)); // prettier-ignore
      }
      const { casing } = metalBench(builder, own, china);
      if (stand !== 'counter')
        for (const x of spots) casing([x - round * 0.6, high + tall * 0.45, -deep / 2], [x + round * 0.6, high + tall, z - round * 0.6]); // the ledge it hangs by
    });
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, metal),
        foot = stand === 'counter' ? high : high + tall,
        behind = stand === 'counter' ? z - round * 0.84 - 0.045 : z - round * 0.75;
      if (tap)
        for (const x of spots) {
          tube([[x, foot, behind], [x, foot + tap, behind], [x, foot + tap, z - round * 0.3], [x, foot + tap - 0.04, z - round * 0.3]], { thick: 0.024, bend: 0.03 }); // prettier-ignore
          if (!detail) tube([[x, foot + tap * 0.55, behind], [x + 0.055, foot + tap * 0.6, behind]], { thick: 0.012 }); // prettier-ignore
        }
      if (stand === 'wall' && detail < 2) for (const x of spots) tube([[x, high + 0.01, z], [x, high - 0.16, z], [x, high - 0.16, -deep / 2]], { thick: 0.035, bend: 0.04, sunk: true }); // prettier-ignore
    });
    if (mirror)
      within(into, 'mirror', own, builder => {
        const { casing } = metalBench(builder, own, silver);
        for (const [x, half] of single ? [[0, wide / 2 - 0.02]] : spots.map(spot => [spot, Math.min(each * 0.42, 0.4)]))
          casing([x - half, over, -deep / 2], [x + half, over + mirror, -deep / 2 + 0.008], {
            against: FACES.filter(([, , out]) => out < 0),
          });
      });
    return {
      basins: spots.map(x => standAt(own, [x, high + tall * 0.12, z], round, round)),
      places: spots.map(x => standAt(own, [x, 0, deep / 2 + 0.25], each, undefined, { turn: Math.PI })),
      ...(stand === 'counter' && { top: standAt(own, [0, high, 0], wide, deep) }),
    };
  },
);

/**
 * A closet: a bowl to sit on, its lid down or up, before its cistern; or, with `squat`, a tray in the floor with a place for each foot. Joints: `seat`,
 * where one sits, looking to the front, and `body`, which bars the way; a tray has neither.
 */
export const closet = definePart(
  'closet',
  {
    wide: [0.37, 0.2, 0.8, 'm'],
    deep: [0.66, 0.35, 1.2, 'm'],
    high: [0.4, 0.15, 0.7, 'm'], // of its seat
    squat: [false],
    cistern: ['low'], // or 'high' with a pull, 'none'
    raised: [false], // the lid stands up
    china: [CHINA],
    lid: [0xf0efea],
    lidOf: ['polished'],
    metal: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, squat, cistern, raised, china, lid, lidOf, metal, detail } = own,
      sides = sidesFor(wide / 2, detail) + (detail ? 0 : 4),
      tank = cistern === 'low' && !squat ? 0.17 : 0,
      long = deep - tank - 0.02,
      z = deep / 2 - long / 2, // the middle of the bowl
      half = wide / 2;
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, china);
      if (squat) {
        casing([-half * 1.3, 0, -deep / 2], [half * 1.3, 0.035, deep / 2]);
        for (const s of [-1, 1]) for (let i = 0; i < (detail ? 1 : 4); i++) casing([s * half * 0.86 - half * 0.28, 0.035, 0.02 + i * 0.05], [s * half * 0.86 + half * 0.28, detail ? 0.041 : 0.043, detail ? 0.2 : 0.05 + i * 0.05]); // prettier-ignore
      } else {
        const inner = [[half, high - 0.02], [half * 0.99, high], [half * 0.74, high], [half * 0.66, high - 0.1, 0.85], [half * 0.3, high - 0.2, 0.65], [0, high - 0.2, 0.55]]; // prettier-ignore
        turnedAt(
          builder,
          [0, 0, z],
          [[0, 0], [half * 0.62, 0], [half * 0.6, high * 0.3], [half * 0.78, high * 0.65], ...(raised ? inner : [[half, high - 0.02], [0, high]])],
          { sides, flat: long / wide },
          C(china),
        ); // prettier-ignore
        casing([-half * 0.55, high * 0.45, -deep / 2], [half * 0.55, high, z - long * 0.3]);
        if (tank) casing([-half * 1.02, high, -deep / 2], [half * 1.02, high + 0.36, -deep / 2 + tank], { ease: 0.012 });
      }
      if (cistern === 'high') casing([-0.22, 1.75, -deep / 2], [0.22, 2.05, -deep / 2 + 0.18], { ease: 0.012 });
    });
    if (squat)
      within(into, 'polished', own, builder => flatPiece(builder, oval(half * 0.42, deep * 0.36, detail ? 8 : 16), { low: 0.03, high: 0.0365, ease: 0 }, C(DARK))); // prettier-ignore
    else {
      const hinge = z - long * 0.36,
        shape = oval(half * 1.02, long * 0.5, detail ? 10 : 24, 0.74).map(([x, at]) => [x, at + long * 0.36]), // from its hinge on
        up = standAt(own, [0, high + 0.022, hinge]);
      within(into, lidOf, own, builder => {
        const { tube } = metalBench(builder, own, lid);
        if (raised) tube(oval(half * 0.86, long * 0.43, detail ? 8 : 18, 0.8).map(([x, at]) => [x, high + 0.012, at + z]), { thick: 0.034, closed: true }); // prettier-ignore
      });
      if (raised) up.at.multiply(standAt({}, [0, 0, 0]).at.makeRotationX(-Math.PI / 2 - 0.12));
      within(into, lidOf, { ...own, at: up.at }, builder => flatPiece(builder, shape, { low: -0.018, high: 0.008, ease: 0.008 }, C(lid)));
    }
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal);
      if (tank && !detail) casing([-0.03, high + 0.36, -deep / 2 + tank * 0.35], [0.03, high + 0.367, -deep / 2 + tank * 0.7]);
      if (cistern === 'high') {
        tube([[0, 1.76, -deep / 2 + 0.09], [0, squat ? 0.03 : high * 0.8, -deep / 2 + 0.05]], { thick: 0.035, sunk: true }); // prettier-ignore
        if (detail < 2) tube([[0.19, 1.8, -deep / 2 + 0.1], [0.19, 1.15, -deep / 2 + 0.1]], { thick: 0.006 }); // prettier-ignore
      }
    });
    const body = standAt(own, [0, 0, 0], wide, deep, { high: high + (tank ? 0.36 : 0) });
    return squat ? {} : { body, seat: standAt(own, [0, high + 0.03, z], wide, long) };
  },
);

/** Cubicles side by side, open above and at the foot, each with its door, some of which stand open. Joints: `places`, where a closet stands in each, its back to the wall; `walls`, and the doors, which bar the way. */
export const cubicles = definePart(
  'cubicles',
  {
    across: [3, 1, 40],
    each: [0.9, 0.5, 3, 'm'],
    deep: [1.5, 0.6, 4, 'm'],
    high: [2.05, 0.6, 4, 'm'],
    up: [0.14, 0, 0.8, 'm'], // how far its walls and doors stand off the floor
    door: [0.7, 0.3, 1.4, 'm'],
    ajar: [0.5, 0, 1], // the share of them whose door stands open
    ends: [[true, true]], // whether there is a wall at its left and at its right; not so where the room's own is there
    of: ['polished'], // or 'wood', 'stone', 'cloth'
    color: [0xb9c4c6],
    doors: [null], // the colour of the doors; null, as the walls
    metal: [STEEL],
  },
  (into, own) => {
    const { across, each, deep, high, up, door, ajar, ends, of, color, doors, metal, detail } = own,
      wide = across * each,
      [back, front] = [-deep / 2, deep / 2 - LEAF],
      leaf = Math.min(door, each - 0.12),
      middles = Array.from({ length: across }, (_, i) => (i - (across - 1) / 2) * each),
      open = [];
    within(into, of, own, builder => {
      const { casing, chance } = metalBench(builder, own, color);
      for (let i = 0; i <= across; i++) {
        const x = -wide / 2 + i * each;
        open.push(chance() < ajar);
        if ((i || ends[0]) && (i < across || ends[1])) casing([x - 0.013, up, back], [x + 0.013, high, front]);
      }
      for (const x of middles) for (const s of [-1, 1]) casing([x + (s < 0 ? -each / 2 : leaf / 2), up, front], [x + (s < 0 ? -leaf / 2 : each / 2), high, front + LEAF]); // prettier-ignore
    });
    middles.forEach((x, i) => {
      const hinge = standAt(own, [x - leaf / 2, 0, front + LEAF / 2], undefined, undefined, { turn: open[i] ? OPEN : 0 });
      within(into, of, { ...own, at: hinge.at }, builder =>
        metalBench(builder, { ...own, seed: own.seed + i }, doors ?? color).casing(
          [0.004, up + 0.01, -LEAF / 2],
          [leaf - 0.004, high - 0.06, LEAF / 2],
        ),
      );
      if (!detail)
        within(
          into,
          'iron',
          { ...own, at: hinge.at },
          builder =>
          metalBench(builder, own, metal).tube([[leaf - 0.07, 1.02, LEAF / 2], [leaf - 0.07, 1.02, LEAF / 2 + 0.03], [leaf - 0.07, 0.9, LEAF / 2 + 0.03], [leaf - 0.07, 0.9, LEAF / 2]], { thick: 0.012, bend: 0.01 }), // prettier-ignore
        );
    });
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal);
      tube([[-wide / 2, high + 0.012, front + LEAF / 2], [wide / 2, high + 0.012, front + LEAF / 2]], { thick: 0.03 }); // prettier-ignore
      if (up && detail < 2) for (let i = 0; i <= across; i++) { const x = -wide / 2 + i * each; casing([x - 0.02, 0, front - 0.02], [x + 0.02, up, front + 0.02], { against: OVER }); } // prettier-ignore
    });
    const wall = (x, z, broad, long, more) => standAt(own, [x, 0, z], broad, long, { high, ...more }),
      jamb = (each - leaf) / 2,
      doorAt = (x, i) => {
        const turn = open[i] ? OPEN : 0;
        return wall(x - leaf / 2 + (Math.cos(turn) * leaf) / 2, front + LEAF / 2 - (Math.sin(turn) * leaf) / 2, leaf, LEAF, { turn });
      };
    return {
      places: middles.map(x => standAt(own, [x, 0, back + 0.34], each, deep)),
      walls: [
        ...Array.from({ length: across + 1 }, (_, i) => i)
          .filter(i => (i || ends[0]) && (i < across || ends[1]))
          .map(i => wall(-wide / 2 + i * each, 0, LEAF, deep)),
        ...middles.flatMap(x => [-1, 1].map(s => wall(x + (s * (each - jamb)) / 2, front + LEAF / 2, jamb, LEAF))),
        ...middles.map(doorAt),
      ],
    };
  },
);

/** A box on a wall that gives something to a hand under it: soap, paper towels, warm air. Joint: `mouth`. */
export const wallDispenser = definePart(
  'wallDispenser',
  {
    wide: [0.27, 0.05, 1, 'm'],
    high: [0.36, 0.05, 1.2, 'm'],
    deep: [0.12, 0.03, 0.6, 'm'],
    up: [1.1, 0, 2.4, 'm'], // the height of its underside
    gives: ['towels'], // or 'soap', 'air'
    of: ['polished'],
    color: [0xe3e4e1],
    metal: [STEEL],
  },
  (into, own) => {
    const { wide, high, deep, up, gives, of, color, metal, detail } = own;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2, up, -deep / 2], [wide / 2, up + high, deep / 2], { ease: 0.012 });
      if (gives === 'towels') casing([-wide * 0.36, up - 0.07, -0.002], [wide * 0.36, up + 0.002, 0.002], { tone: 1.05 });
    });
    if (!detail)
      within(into, 'iron', own, builder => {
        const { casing, tube } = metalBench(builder, own, gives === 'air' ? DARK : metal);
        if (gives === 'soap') casing([-wide * 0.3, up + 0.01, deep / 2], [wide * 0.3, up + high * 0.3, deep / 2 + 0.012]);
        else if (gives === 'air') casing([-wide * 0.35, up - 0.004, -deep * 0.2], [wide * 0.35, up + 0.004, deep * 0.35]);
        else tube([[-wide * 0.1, up + high * 0.72, deep / 2 + 0.004], [wide * 0.1, up + high * 0.72, deep / 2 + 0.004]], { thick: 0.014 }); // prettier-ignore
      });
    return { mouth: standAt(own, [0, up, 0], wide, deep) };
  },
);
