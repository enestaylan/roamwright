/**
 * What people sit down to together, or stand before to ask: a long table with ends of any roundness, a padded bench along a wall, the raised
 * front of a desk where one is received, and a till. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { longBench, shapedTable } from 'roamwright/geometry/props/meeting-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { places } = shapedTable(into, { wide: 4.2, deep: 1.4, belly: 0.3, ends: 0.2 }); // a chair to each of its places
 * longBench(into, { wide: 5, cloth: 0x2a2422 });
 * ```
 *
 * @level part
 * @need a table for a meeting, a padded bench along a wall, a desk where guests are received, or a till
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FIRM_PAD, linenCase } from './bedding.js';
import { FACES, OVER, standAt, UNDER, within } from './craft.js';
import { screenFace } from './screen-parts.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { flatPiece } from './timber.js';

const WOOD = 0x7a4a30,
  LEATHER = 0x2b2523,
  SCREEN = 0x1a2226;

// Half the depth of a long table at a share `u` of its half length, from its middle to its end.
const depthAt = (u, half, belly, ends, wide) => {
  const side = half * (1 - belly * u * u), // it swells to the middle
    begin = 1 - (ends * half) / (wide / 2), // where its end begins to round
    into = u <= begin ? 0 : (u - begin) / (1 - begin);
  return side * Math.sqrt(Math.max(0, 1 - ends * into * into));
};

/**
 * A long table, its ends from square to round and its sides straight or swelling to the middle, on panels or on pillars. Joints: `top`,
 * `places` (where one sits, the way they look turned to the table: first along the front, then along the back, then the ends).
 */
export const shapedTable = definePart(
  'shapedTable',
  {
    wide: [3.2, 0.4, 20, 'm'],
    deep: [1.2, 0.3, 4, 'm'],
    high: [0.74, 0.2, 1.3, 'm'],
    slab: [0.035, 0.008, 0.3, 'm'],
    ends: [0.4, 0, 1], // 0 square, 1 half round
    belly: [0.2, 0, 0.8], // how much narrower it is at its ends than in the middle
    legs: ['panels'], // or 'pillars'
    every: [1.8, 0.4, 6, 'm'], // from one foot to the next, at most
    seat: [0.72, 0.3, 2, 'm'], // the room each one has
    set: [0.12, -0.4, 1, 'm'], // how far before its edge the places are
    of: ['wood'],
    color: [WOOD],
    legOf: ['wood'],
    legColor: [0x3a3532],
  },
  (into, own) => {
    const { wide, deep, high, slab, ends, belly, legs, every, seat, set, of, color, legOf, legColor, detail } = own,
      half = deep / 2,
      steps = detail > 1 ? 4 : detail ? 8 : 16,
      line = Array.from({ length: steps + 1 }, (_, i) => Math.sin((i / steps) * (Math.PI / 2))), // closer to one another at the end
      quarter = line.map(u => [(u * wide) / 2, depthAt(u, half, belly, ends, wide)]).filter(([, z]) => z > 0.001 || ends === 1),
      front = [
        ...quarter
          .slice(1)
          .map(([x, z]) => [-x, z])
          .reverse(),
        ...quarter,
      ], // from the left end to the right one
      outline = [...front, ...front.map(([x, z]) => [-x, -z])].filter(([x, z], i, all) => {
        const [px, pz] = all[(i + all.length - 1) % all.length];
        return Math.hypot(x - px, z - pz) > 0.002;
      }),
      feet = Math.max(2, Math.ceil((wide * 0.75) / every) + 1),
      reach = wide * 0.36,
      down = Math.max(1, Math.floor((wide * 0.88) / seat));
    within(into, of, own, builder =>
      flatPiece(builder, outline, { low: high - slab, high, ease: detail ? 0 : 0.006, round: ends > 0 ? 1 : 0 }, C(color)),
    );
    within(into, legOf, own, builder => {
      const { casing } = metalBench(builder, own, legColor);
      for (let i = 0; i < feet; i++) {
        const x = -reach + (i / (feet - 1)) * reach * 2,
          broad = depthAt(Math.abs(x) / (wide / 2), half, belly, ends, wide) * 0.62;
        if (legs === 'panels') casing([x - 0.03, 0, -broad], [x + 0.03, high - slab, broad], { against: OVER });
        else {
          casing([x - 0.05, 0.02, -0.05], [x + 0.05, high - slab, 0.05], { against: OVER });
          casing([x - 0.06, 0, -broad], [x + 0.06, 0.025, broad]);
        }
      }
      casing([-reach + 0.03, high - slab - 0.16, -0.02], [reach - 0.03, high - slab, 0.02], { against: [...OVER, [1, 0, 0], [-1, 0, 0]] });
    });
    const along = Array.from({ length: down }, (_, i) => ((i + 0.5) / down - 0.5) * wide * 0.88);
    return {
      top: standAt(own, [0, high, 0], wide * 0.9, deep * (1 - belly) * 0.9),
      places: [
        ...along.map(x =>
          standAt(own, [x, 0, depthAt(Math.abs(x) / (wide / 2), half, belly, ends, wide) + set], seat, undefined, { turn: Math.PI }),
        ),
        ...along.map(x => standAt(own, [x, 0, -depthAt(Math.abs(x) / (wide / 2), half, belly, ends, wide) - set], seat)),
        ...[-1, 1].map(s => standAt(own, [s * (wide / 2 + set), 0, 0], seat, undefined, { turn: (-s * Math.PI) / 2 })),
      ],
    };
  },
);

/** A padded bench as long as a wall, in lengths, with a back or without. Joints: `seats` (where each one sits), `back` (its upper edge). */
export const longBench = definePart(
  'longBench',
  {
    wide: [3, 0.4, 60, 'm'],
    deep: [0.55, 0.25, 1.4, 'm'],
    high: [0.45, 0.15, 0.8, 'm'], // where one sits
    back: [0.85, 0, 2.4, 'm'], // how high its back goes; 0 for none
    pad: [0.09, 0.01, 0.4, 'm'],
    lean: [0.12, 0, 0.6, 'radians'], // of the back
    length: [0.65, 0.3, 4, 'm'], // of one pad, about
    kick: [0.1, 0, 0.4, 'm'],
    of: ['wood'],
    color: [0x3b2a22],
    cloth: [LEATHER],
  },
  (into, own) => {
    const { wide, deep, high, back, pad, lean, length, kick, of, color, cloth, detail } = own,
      count = Math.max(1, Math.round(wide / length)),
      each = wide / count,
      behind = back ? pad + Math.sin(lean) * (back - high) + 0.02 : 0,
      seatDeep = deep - behind,
      middles = Array.from({ length: count }, (_, i) => (i + 0.5) * each - wide / 2),
      leans = new Matrix4().makeRotationX(Math.PI / 2 - lean); // a pad stood up: its length goes up, its thickness forward
    within(into, of, own, builder => {
      const { casing, plate } = metalBench(builder, own, color),
        [x, z] = [wide / 2, deep / 2];
      if (kick) casing([-x + 0.02, 0, -z + 0.02], [x - 0.02, kick, z - 0.06], { tone: 0.5, against: OVER });
      casing([-x, kick, -z], [x, high - pad, z]);
      if (back) plate([0, high - pad, -z + behind - pad - 0.012], [0, back, -z + 0.012], wide, 0.024, { against: UNDER });
    });
    within(into, 'cloth', own, builder => {
      for (const x of middles) linenCase(builder, { x, y: high - pad, z: deep / 2 - seatDeep / 2, width: each - 0.006, height: pad, length: seatDeep, tone: C(cloth), profile: FIRM_PAD, detail: detail && 2 }); // prettier-ignore
    });
    if (back) {
      const tall = (back - high) / Math.cos(lean) - 0.04;
      for (const x of middles) {
        const { at } = standAt(own, [x, high + 0.02 + (Math.cos(lean) * tall) / 2, -deep / 2 + behind - pad - (Math.sin(lean) * tall) / 2]);
        within(into, 'cloth', { ...own, at: at.multiply(leans) }, builder =>
          linenCase(builder, {
            x: 0,
            y: 0,
            z: 0,
            width: each - 0.006,
            height: pad,
            length: tall,
            tone: C(cloth),
            profile: FIRM_PAD,
            detail: detail && 2,
          }),
        );
      }
    }
    return {
      seats: middles.map(x => standAt(own, [x, high, deep / 2 - seatDeep / 2], each, seatDeep)),
      back: back ? standAt(own, [0, back, -deep / 2 + 0.012], wide, 0.03) : undefined,
    };
  },
);

/**
 * A desk where guests are received: a front that hides the worktop behind it, straight or with wings turned back at its ends, and a ledge on
 * it for a guest's hand. Joints: `work` (the worktop, for who sits behind), `ledge`, `front` (its face, for a sign), `chairs`.
 */
export const receptionFront = definePart(
  'receptionFront',
  {
    wide: [2.4, 0.6, 14, 'm'],
    deep: [0.8, 0.4, 2, 'm'],
    high: [1.1, 0.7, 1.6, 'm'],
    work: [0.74, 0.4, 1.2, 'm'], // how high the worktop is
    wings: [0.9, 0, 4, 'm'], // how far its ends go back; 0 for a straight one
    ledge: [0.3, 0.05, 0.8, 'm'],
    slab: [0.04, 0.006, 0.2, 'm'],
    every: [0.6, 0.15, 6, 'm'], // from one joint of its front to the next
    chairs: [1, 1, 8],
    of: ['wood'],
    color: [WOOD],
    topOf: ['stone'],
    top: [0xd9d5cb],
  },
  (into, own) => {
    const { wide, deep, high, work, wings, ledge, slab, every, chairs, of, color, topOf, top, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      wall = 0.05,
      panels = detail ? 1 : Math.max(1, Math.round(wide / every)),
      each = wide / panels,
      gap = detail ? 0 : 0.006,
      behind = z - wall - (wings || deep - wall); // how far back its ends go
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x + 0.03, 0, z - wall], [x - 0.03, 0.08, z - 0.03], { tone: 0.45, against: OVER });
      for (let i = 0; i < panels; i++)
        casing([-x + i * each + gap / 2, 0.08, z - wall], [-x + (i + 1) * each - gap / 2, high - slab, z], { against: OVER });
      for (const s of [-1, 1]) casing([Math.min(s * x, s * (x - wall)), 0, behind], [Math.max(s * x, s * (x - wall)), wings ? high - slab : work - slab, z - wall], { against: [...OVER, [0, 0, 1]] }); // prettier-ignore
      casing([-x + wall, work - slab, z - deep], [x - wall, work, z - wall], { tone: 1.05, against: FACES.slice(0, 1) });
      if (wings > deep) for (const s of [-1, 1]) casing([Math.min(s * (x - wall), s * (x - wall - 0.5)), work - slab, behind], [Math.max(s * (x - wall), s * (x - wall - 0.5)), work, z - deep], { tone: 1.05 }); // prettier-ignore
    });
    within(into, topOf, own, builder => {
      const { casing } = metalBench(builder, own, top);
      casing([-x - 0.02, high - slab, z - ledge + 0.03], [x + 0.02, high, z + 0.03]);
      if (wings) for (const s of [-1, 1]) casing([Math.min(s * (x + 0.02), s * (x - ledge * 0.7)), high - slab, behind - 0.02], [Math.max(s * (x + 0.02), s * (x - ledge * 0.7)), high, z - ledge + 0.03], { against: [[0, 0, 1]] }); // prettier-ignore
    });
    return {
      work: standAt(own, [0, work, z - deep / 2], wide - wall * 2, deep - wall, { turn: Math.PI }),
      ledge: standAt(own, [0, high, z - ledge / 2 + 0.03], wide, ledge),
      front: standAt(own, [0, high * 0.55, z], wide, undefined, { high: high * 0.6 }),
      chairs: Array.from({ length: chairs }, (_, i) => standAt(own, [((i + 0.5) / chairs - 0.5) * (wide - 0.3), 0, z - deep - 0.25])),
    };
  },
);

/** A till: its drawer, a leaning screen for who takes the money, a small one for who pays, keys or none, and a reader for cards. Joints: `screen`, `slip`. */
export const till = definePart(
  'till',
  {
    wide: [0.4, 0.15, 1, 'm'],
    deep: [0.42, 0.15, 1, 'm'],
    high: [0.44, 0.15, 1, 'm'],
    drawer: [0.1, 0, 0.4, 'm'],
    keys: [false], // a field of keys in place of the leaning screen
    reader: [true],
    lit: [true],
    shine: [0xb9d6dc],
    color: [0x3a3d40],
  },
  (into, own) => {
    const { wide, deep, high, drawer, keys, reader, lit, shine, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      lean = keys ? 1.15 : 0.45, // of the field from upright
      tall = keys ? deep * 0.62 : (high - drawer) * 0.78,
      foot = drawer + (keys ? 0.05 : 0.07),
      dir = [0, Math.cos(lean), Math.sin(lean)], // up the field: away from who works at -z
      face = (from, to, lift) => [
        [0, foot + dir[1] * from + Math.sin(lean) * lift, -z * 0.55 + dir[2] * from - Math.cos(lean) * lift],
        [0, foot + dir[1] * to + Math.sin(lean) * lift, -z * 0.55 + dir[2] * to - Math.cos(lean) * lift],
      ];
    within(into, 'iron', own, builder => {
      const { casing, plate, tube } = metalBench(builder, own, color);
      if (drawer) {
        casing([-x, 0, -z], [x, drawer, z]);
        casing([-x + 0.012, 0.012, -z - 0.008], [x - 0.012, drawer - 0.012, -z], { tone: 1.25 });
      }
      casing([-x * 0.35, drawer, -z * 0.3], [x * 0.35, foot + tall * 0.4, z * 0.35], { against: UNDER });
      plate(...face(0, tall, 0), wide * 0.94, 0.03);
      tube([[x * 0.4, drawer, z * 0.6], [x * 0.4, high - 0.04, z * 0.6]], { thick: 0.025, sunk: true }); // prettier-ignore
      casing([x * 0.4 - 0.09, high - 0.08, z * 0.6 - 0.012], [x * 0.4 + 0.09, high, z * 0.6 + 0.016]);
      if (reader) {
        plate([-x - 0.09, 0.03, z * 0.1], [-x - 0.09, 0.055, z * 0.1 + 0.16], 0.08, 0.03, { tone: 0.8 });
        plate([-x - 0.09, 0.012, z * 0.1 + 0.02], [-x - 0.09, 0.03, z * 0.1 + 0.05], 0.05, 0.03, { tone: 0.6 });
      }
    });
    const dim = lit ? 0.3 : 1, // the small ones are as bright as every other screen
      shown = (stuff, tone) =>
        within(into, stuff, own, builder => {
          const { casing, plate } = metalBench(builder, own, tone);
          if (!keys && !lit) plate(...face(0.02, tall - 0.02, 0.0165), wide * 0.86, 0.002, { ease: 0 });
          casing([x * 0.4 - 0.08, high - 0.07, z * 0.6 + 0.016], [x * 0.4 + 0.08, high - 0.01, z * 0.6 + 0.018], { ease: 0, tone: dim });
          if (reader)
            plate([-x - 0.09, 0.0585, z * 0.1 + 0.095], [-x - 0.09, 0.0675, z * 0.1 + 0.145], 0.06, 0.004, { ease: 0, tone: dim });
        });
    // what was bought, its prices and their sum, before whoever takes the money
    if (lit && !keys) {
      const [[, y, back]] = face(tall / 2, tall, 0.0168),
        { at } = standAt(own, [0, y, back], undefined, undefined, { turn: Math.PI });
      screenFace(into, { ...own, at: at.multiply(new Matrix4().makeRotationX(-lean)), shows: 'till' }, wide * 0.86, tall - 0.04);
    }
    shown(lit ? 'glow' : 'polished', lit ? shine : SCREEN);
    if (keys && detail < 2)
      within(into, 'cloth', own, builder => {
        const { plate } = metalBench(builder, own, STEEL);
        for (let row = 0; row < 5; row++)
          for (let i = 0; i < 9; i++) {
            const from = 0.02 + (row / 5) * (tall - 0.04),
              [a, b] = face(from, from + tall / 7, 0.02),
              shift = ((i + 0.5) / 9 - 0.5) * wide * 0.84;
            plate([shift, a[1], a[2]], [shift, b[1], b[2]], (wide * 0.84) / 11, 0.012, { ease: 0, tone: i > 6 ? 0.7 : 1 });
          }
      });
    if (reader) within(into, 'iron', own, builder => metalBench(builder, own, RUBBER).tube([[-x - 0.09, 0.012, z * 0.1 + 0.16], [-x - 0.05, 0.004, z * 0.9], [x * 0.2, 0.004, z + 0.03]], { thick: 0.006, bend: 0.04 })); // prettier-ignore
    return { screen: standAt(own, [x * 0.4, high, z * 0.6]), slip: standAt(own, [x + 0.08, 0, 0]) };
  },
);
