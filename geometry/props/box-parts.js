/**
 * A box of boards, its lid and its iron: what a crate, a coffer and a chest are made of. Each stands upright at its joint, x across and its
 * front to +z. Streets are full of crates, so a page's first load has it; doors and drawers are in `casework-parts.js`.
 *
 * ```js
 * boardBox(into, { wide: 0.6, deep: 0.35, high: 0.3, wood: 0x6b4a2c });
 * lid(into, { wide: 0.6, deep: 0.35, bands: 2 }); // into a builder of its own where it turns on its hinge
 * ```
 *
 * @level part
 * @need a box of boards with a lid and iron on it, whose lid is a shape of its own that opens
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, BESIDE, FACES, joinersBench, OVER, standAt, UNDER, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { timber } from './timber.js';
import { turned } from './turned.js';

const BOARD = 0.17, // metres: about how high a board of a chest's side is
  CRACK = 0.002, // metres between two boards
  SHADE = 0.3, // how bright the dark between the boards of a shut crate is
  STUD = 0.011; // metres: the radius of a nail's head

/** The iron on a box, 0xrrggbb. */
export const IRON = 0x2e2b28;

/**
 * The heads of nails driven through a band, facing out along z.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of the iron.
 * @param {number[][]} places Where each is, `[x, y, z]`, metres.
 * @param {number[]} color Linear colour.
 * @param {number} [sides=6] How many sides a head has.
 */
export function studs(builder, places, color, sides = 6) {
  const before = builder.M,
    lie = new Matrix4();
  for (const [x, y, z] of places) {
    lie.makeRotationX(Math.PI / 2).setPosition(x, y, z);
    builder.M = before ? before.clone().multiply(lie) : lie.clone();
    turned(
      builder,
      [
        [STUD, 0],
        [STUD * 0.7, STUD * 0.5],
        [0, STUD * 0.65],
      ],
      { sides },
      color,
    );
  }
  builder.M = before;
}

/**
 * A box of boards, open at the top: the sides stand between its front and its back, which are nailed to them. Joints: `foot`, `inside` (its
 * floor, as `high` as there is room), `rim` (the middle of its opening), `hinge` (the rim's back edge), `front` (the foot of its front face).
 */
export const boardBox = definePart(
  'boardBox',
  {
    wide: [0.9, 0.05, 6, 'm'],
    deep: [0.5, 0.05, 4, 'm'],
    high: [0.5, 0.03, 4, 'm'],
    thick: [0.025, 0.004, 0.2, 'm'],
    rows: [null, 1, 24], // boards one over another
    slats: [0, 0, 0.3, 'm'], // the gap between them, for a crate that is seen through
    cleats: [0, 0, 0.2, 'm'], // how broad the posts at its corners are, 0 for none
    shut: [false], // its lid is on: only the dark is seen between its boards
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, thick, slats, cleats, shut, wood, detail } = own,
      rows = detail > 1 ? 1 : (own.rows ?? Math.max(1, Math.round(high / BOARD))),
      crack = slats || CRACK,
      tall = (high - crack * (rows - 1)) / rows;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        // what is seen between the boards of a shut box: one dark sheet close behind them, along its length and across it
        dark = s => {
          const [x, z] = [s * (wide / 2 - thick), s * (deep / 2 - thick)],
            unlit = { across: [0, 1, 0], tone: SHADE, ease: 0 };
          board([-wide / 2, high / 2, z], [wide / 2, high / 2, z], high, 0.001, {
            ...unlit,
            against: [...OVER, ...UNDER, ...BESIDE, [0, 0, -s]],
          });
          board([x, high / 2, -deep / 2], [x, high / 2, deep / 2], high, 0.001, {
            ...unlit,
            against: [...OVER, ...UNDER, ...FACES, [-s, 0, 0]],
          });
        };
      for (let row = 0; row < rows; row++) {
        const y = row * (tall + crack) + tall / 2,
          tone = row ? 1 : 0.9; // the lowest board is damp from the floor
        // across a room the joints of a tight box are too fine to look into
        const laid = detail && (shut || !slats) ? [...(row || shut ? UNDER : []), ...(row < rows - 1 || shut ? OVER : [])] : [],
          behind = side => (shut ? [side] : []);
        for (const s of [-1, 1]) {
          board([-wide / 2, y, (s * (deep - thick)) / 2], [wide / 2, y, (s * (deep - thick)) / 2], tall, thick, {
            across: [0, 1, 0],
            tone,
            against: [...laid, ...behind([0, 0, -s])],
          });
          board([(s * (wide - thick)) / 2, y, -deep / 2 + thick], [(s * (wide - thick)) / 2, y, deep / 2 - thick], tall, thick, {
            across: [0, 1, 0],
            tone: tone * 0.95,
            against: [...laid, ...(detail ? FACES : []), ...behind([-s, 0, 0])],
          });
        }
      }
      if (shut) for (const s of [-1, 1]) dark(s);
      else
        board([-wide / 2 + thick, thick / 2 + 0.004, 0], [wide / 2 - thick, thick / 2 + 0.004, 0], deep - thick * 2, thick, {
          tone: 0.7,
          against: [...BESIDE, ...FACES],
        });
      if (cleats)
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            board(
              [sx * (wide / 2 - cleats / 2), 0, sz * (deep / 2 + thick / 2)],
              [sx * (wide / 2 - cleats / 2), high, sz * (deep / 2 + thick / 2)],
              cleats,
              thick,
              { tone: 1.05, against: [...(slats ? [] : [[0, 0, -sz]]), ...(shut && detail ? [...OVER, ...UNDER] : [])] },
            );
    });
    const room = [wide - thick * 2, deep - thick * 2];
    return {
      foot: standAt(own, [0, 0, 0], wide, deep, { high }),
      inside: standAt(own, [0, thick + 0.004, 0], ...room, { high: high - thick }),
      rim: standAt(own, [0, high, 0], wide, deep),
      hinge: standAt(own, [0, high, -deep / 2], wide, deep),
      front: standAt(own, [0, 0, deep / 2 + (cleats ? thick : 0)], wide, deep, { high }),
    };
  },
);

/**
 * A lid on the hinge at its back edge, flat or domed, with iron bands over it if the chest has them. It stands on a box's `hinge`. Joint:
 * `top` (the middle of its upper face).
 */
export const lid = definePart(
  'lid',
  {
    wide: [null, 0.05, 6, 'm'],
    deep: [null, 0.05, 4, 'm'],
    thick: [0.028, 0.004, 0.2, 'm'],
    open: [0, 0, 3, 'radians'],
    domed: [0, 0, 1, 'm'], // how high it rises in the middle
    bands: [0, 0, 8],
    over: [0.012, 0, 0.2, 'm'], // how far it stands out over the box
    ...WOODEN,
    iron: [IRON],
  },
  (into, own) => {
    const { fits, thick, open, domed, bands, over, wood, iron, detail } = own,
      wide = (own.wide ?? fits?.wide ?? 0.9) + over * 2,
      deep = (own.deep ?? fits?.deep ?? 0.5) + over,
      swung = standAt(own, [0, 0, 0]).at.multiply(new Matrix4().makeRotationX(-open)),
      placed = { ...own, at: swung },
      planks = domed ? (detail ? 4 : 7) : Math.max(1, Math.round(deep / 0.19)),
      // where across the lid, from its hinge, and how high its underside is there
      arch = share => [deep * share, domed * Math.sin(Math.PI * share)];
    within(into, 'wood', placed, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let i = 0; i < planks; i++) {
        const [z0, y0] = arch(i / planks),
          [z1, y1] = arch((i + 1) / planks),
          broad = Math.hypot(z1 - z0, y1 - y0),
          middle = [0, (y0 + y1) / 2 + thick / 2, (z0 + z1) / 2];
        board([-wide / 2, middle[1], middle[2]], [wide / 2, middle[1], middle[2]], broad - (domed ? -0.002 : CRACK), thick, {
          across: [0, (y1 - y0) / broad, (z1 - z0) / broad],
          tone: 1.05,
          against: detail && !domed ? FACES.slice(i === planks - 1 ? 1 : 0, i ? 2 : 1) : [],
        });
      }
      if (domed)
        for (const s of [-1, 1])
          for (let row = 0; row < 3; row++) {
            const y = (domed * (row + 0.5)) / 3,
              reach = deep * (0.5 - Math.asin(Math.min(1, y / domed)) / Math.PI);
            board(
              [s * (wide / 2 - thick * 1.4), y, deep / 2 - reach],
              [s * (wide / 2 - thick * 1.4), y, deep / 2 + reach],
              domed / 3,
              thick,
              {
                across: [0, 1, 0],
                tone: 0.9,
                against: [...(row ? UNDER : []), ...OVER],
              },
            );
          }
    });
    if (bands)
      within(into, 'iron', placed, builder => {
        const color = C(iron),
          steps = domed ? planks : 1;
        for (const x of bandPlaces(bands, wide))
          for (let i = 0; i < steps; i++) {
            const [z0, y0] = arch(i / steps),
              [z1, y1] = arch((i + 1) / steps),
              long = Math.hypot(z1 - z0, y1 - y0);
            timber(
              builder,
              [x, y0 + thick + 0.002, z0],
              [x, y1 + thick + 0.002, z1],
              { wide: strapWide(wide), thick: 0.005, ease: 0, step: 1, end: 1, against: [[0, (z0 - z1) / long, (y1 - y0) / long]] },
              color,
            );
          }
      });
    return { top: standAt({ ...own, at: swung }, [0, domed + thick, deep / 2], wide * 0.9, domed ? deep * 0.3 : deep) };
  },
);

// Both ways along a strap.
const runOf = (from, to) => {
  const long = Math.hypot(...to.map((v, i) => v - from[i])),
    way = to.map((v, i) => (v - from[i]) / long);
  return [way, way.map(v => -v)];
};

// A strap is as wide as a smith would make it for a chest, and narrower on a small box.
const strapWide = wide => Math.min(0.045, wide * 0.06);
const bandPlaces = (count, wide) => Array.from({ length: count }, (_, i) => (count > 1 ? (i / (count - 1) - 0.5) * wide * 0.62 : 0));

/**
 * The iron on a box: bands up its front and back, held by nails, angles at its corners, and a lock. It stands on a box's `foot`. Joint:
 * `lock`.
 */
export const ironBands = definePart(
  'ironBands',
  {
    wide: [null, 0.05, 6, 'm'],
    deep: [null, 0.05, 4, 'm'],
    high: [null, 0.03, 4, 'm'],
    bands: [2, 0, 8],
    corners: [true],
    lock: [true],
    iron: [IRON],
  },
  (into, own) => {
    const { fits, bands, corners, lock, iron, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.9,
      deep = own.deep ?? fits?.deep ?? 0.5,
      high = own.high ?? fits?.high ?? 0.5,
      out = deep / 2 + 0.002;
    within(into, 'iron', own, builder => {
      const color = C(iron),
        bright = color.map(part => part * 1.5),
        // its ends are too thin to be seen from across a room
        strap = (from, to, wide, against, across) =>
          timber(
            builder,
            from,
            to,
            { wide, thick: 0.005, ease: 0, step: 1, end: 1, across, against: detail ? [...against, ...runOf(from, to)] : against },
            color,
          );
      for (const x of bandPlaces(bands, wide)) {
        for (const s of [-1, 1]) strap([x, 0.004, s * out], [x, high - 0.004, s * out], strapWide(wide), [[0, 0, -s]]);
        if (!detail)
          studs(
            builder,
            [0.12, 0.5, 0.88].map(share => [x, high * share, out + 0.002]),
            bright,
          );
      }
      if (corners)
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            for (const y of [0.028, high - 0.028]) {
              strap(
                [sx * (wide / 2 + 0.002), y, sz * out],
                [sx * (wide / 2 - 0.09), y, sz * out],
                strapWide(wide),
                [[0, 0, -sz]],
                [0, 1, 0],
              );
              strap(
                [sx * (wide / 2 + 0.002), y, sz * out],
                [sx * (wide / 2 + 0.002), y, sz * (out - 0.09)],
                strapWide(wide),
                [[-sx, 0, 0]],
                [0, 1, 0],
              );
            }
      if (lock) {
        const plate = Math.min(0.13, high * 0.3);
        timber(
          builder,
          [0, high - plate - 0.02, out + 0.002],
          [0, high - 0.02, out + 0.002],
          { wide: plate * 0.8, thick: 0.007, ease: detail ? 0 : 0.002, end: 1, against: BEHIND },
          bright,
        );
        // the hasp comes down over it from the lid
        timber(
          builder,
          [0, high - plate * 0.6, out + 0.011],
          [0, high + 0.012, out + 0.011],
          { wide: 0.032, thick: 0.008, ease: detail ? 0 : 0.002, end: 1, against: BEHIND },
          color,
        );
      }
    });
    return { lock: standAt(own, [0, high - 0.09, out + 0.012]) };
  },
);

/** A handle that stands on a lid: two posts and the bar between them, across its joint. Joint: `grip`, the middle of the bar. */
export const lidHandle = definePart(
  'lidHandle',
  {
    span: [0.1, 0.02, 1, 'm'],
    rise: [0.04, 0.005, 0.5, 'm'],
    thick: [0.012, 0.002, 0.1, 'm'],
    iron: [IRON],
  },
  (into, own) => {
    const { span, rise, thick, iron } = own;
    within(into, 'iron', standAt(own, [0, 0, 0]).at, builder => {
      const color = C(iron),
        out = (span - thick) / 2,
        how = { wide: thick, thick, ease: 0, step: 1, end: 1 };
      for (const side of [-1, 1]) timber(builder, [side * out, 0, 0], [side * out, rise, 0], how, color);
      timber(builder, [-span / 2, rise + thick / 2, 0], [span / 2, rise + thick / 2, 0], how, color);
    });
    return { grip: standAt(own, [0, rise + thick / 2, 0], span, thick) };
  },
);
