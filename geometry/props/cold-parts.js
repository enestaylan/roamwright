/**
 * What keeps goods cold where people take them: a wall of shelves with cold air falling before it, open or behind glass doors, and a chest one looks down into. Each stands at its joint,
 * x along it and its front to +z.
 *
 * ```js
 * import { coolChest, coolWall } from 'roamwright/geometry/props/cold-parts.js';
 * import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';
 *
 * const { boards } = coolWall(into, { wide: 5, doors: 0 });
 * for (const board of boards) shelfGoods(into, { at: board.at, fits: board, goods: 'boxes' });
 * coolChest(into, { wide: 2.4, lids: 3 });
 * ```
 *
 * @level part
 * @need a chilled cabinet, a refrigerator with glass doors or a freezer chest for a shop
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, OVER, standAt, within } from './craft.js';
import { metalBench, RUBBER } from './sheet-metal.js';

const WHITE = 0xe4e7e7,
  GLASS = 0xcfdcdc,
  SHINE = 0xf2f7ff;

/**
 * A tall cold cabinet. Joints: `boards`, its shelves from the well at its foot up, each `lit` from the brow over it; `brow`, the face over its opening, for words; `front`, the foot of its face.
 */
export const coolWall = definePart(
  'coolWall',
  {
    wide: [2.5, 0.6, 40, 'm'],
    deep: [0.95, 0.4, 1.6, 'm'],
    high: [2.05, 1, 3, 'm'],
    foot: [0.34, 0.1, 1, 'm'], // the height of its well
    shelves: [5, 1, 9], // over the well
    doors: [0, 0, 60], // of glass before it; 0 for an open one
    each: [1.25, 0.5, 3, 'm'], // from one bracket or side to the next, at most
    brow: [0.26, 0.06, 0.8, 'm'],
    shine: [0.42, 0, 2], // how much light its lamps throw on what stands in it
    color: [WHITE],
    trim: [0x3b4044],
    browColor: [null], // as `trim` unless told
    of: ['iron'],
  },
  (into, own) => {
    const { wide, deep, high, foot, shelves, doors, each, brow, shine, color, trim, browColor, of, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      side = 0.05,
      top = high - brow,
      step = (top - foot - 0.04) / shelves,
      bays = Math.max(1, Math.round(wide / each)),
      boards = [];
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, 0, -z], [x, high, -z + 0.06], { against: [[0, 0, -1]] });
      for (const s of [-1, 1])
        casing([Math.min(s * x, s * (x - side)), 0, -z + 0.06], [Math.max(s * x, s * (x - side)), high, z - (doors ? 0.03 : 0.12)], {
          tone: 0.97,
        });
      casing([-x + side, high - 0.05, -z + 0.06], [x - side, high, z - 0.1], { tone: 0.95 });
      casing([-x + side, foot - 0.05, -z + 0.06], [x - side, foot, z - 0.03], { tone: 0.9 });
      for (let i = 1; i <= shelves; i++) {
        const y = foot + i * step,
          out = z - 0.17 - (doors ? 0 : 0.05 * (i / shelves));
        casing([-x + side, y - 0.018, -z + 0.06], [x - side, y, out], { tone: 0.94 });
        if (detail < 2)
          for (let k = 1; k < bays; k++)
            casing([-x + (k / bays) * wide - 0.012, y - 0.06, -z + 0.06], [-x + (k / bays) * wide + 0.012, y - 0.018, out - 0.05], {
              ease: 0,
              tone: 0.8,
            });
      }
    });
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, { ...own, seed: own.seed + 3 }, trim);
      casing([-x, 0, z - 0.1], [x, 0.09, z - 0.04], { tone: 0.6 });
      casing([-x, 0.09, z - 0.05], [x, foot + 0.02, z], {});
      casing([-x, foot + 0.02, z - 0.055], [x, foot + 0.05, z + 0.006], { tone: 0.7 });
      if (detail < 2)
        for (let i = 1; i <= shelves; i++) {
          const y = foot + i * step,
            out = z - 0.17 - (doors ? 0 : 0.05 * (i / shelves));
          casing([-x + side, y - 0.03, out], [x - side, y + 0.012, out + 0.006], { ease: 0, tone: 1.15 });
        }
    });
    within(into, of, own, builder =>
      metalBench(builder, { ...own, seed: own.seed + 5 }, browColor ?? trim).casing(
        [-x - 0.003, top, z - 0.14],
        [x + 0.003, high + 0.004, z - 0.05],
        {},
      ),
    );
    within(into, 'glow', own, builder => {
      const lit = C(SHINE);
      builder.box(0, top - 0.02, z - 0.11, wide - side * 2, 0.02, 0.04, lit);
      if (detail < 2)
        for (let i = 1; i <= shelves; i++) builder.box(0, foot + i * step - 0.026, z - 0.26, wide - side * 2 - 0.02, 0.008, 0.018, lit);
    });
    if (doors) {
      const broad = (wide - side * 2) / doors,
        [low, up] = [foot + 0.05, top];
      within(into, 'polished', own, builder => {
        const { casing } = metalBench(builder, own, trim);
        for (let i = 0; i < doors; i++) {
          const from = -x + side + i * broad + 0.004,
            to = from + broad - 0.008,
            face = { ease: 0 };
          casing([from, low, z - 0.03], [from + 0.03, up, z], face);
          casing([to - 0.03, low, z - 0.03], [to, up, z], face);
          casing([from + 0.03, low, z - 0.03], [to - 0.03, low + 0.03, z], face);
          casing([from + 0.03, up - 0.03, z - 0.03], [to - 0.03, up, z], face);
          const hand = i % 2 ? from + 0.045 : to - 0.045;
          casing([hand - 0.011, (low + up) / 2 - 0.3, z + 0.03], [hand + 0.011, (low + up) / 2 + 0.3, z + 0.05], { tone: 2.2 });
          for (const s of [-1, 1])
            casing(
              [hand - 0.008, (low + up) / 2 + s * 0.24 - 0.008, z - 0.004],
              [hand + 0.008, (low + up) / 2 + s * 0.24 + 0.008, z + 0.032],
              face,
            );
        }
      });
      within(into, 'clear', own, builder => {
        for (let i = 0; i < doors; i++)
          builder.box(-x + side + (i + 0.5) * broad, low + 0.03, z - 0.018, broad - 0.068, up - low - 0.06, 0.006, C(GLASS));
      });
    }
    boards.push({ ...standAt(own, [0, foot, 0], wide - side * 2 - 0.02, deep - 0.14, { high: step - 0.06 }), lit: shine });
    for (let i = 1; i <= shelves; i++) {
      const out = z - 0.17 - (doors ? 0 : 0.05 * (i / shelves)),
        back = -z + 0.06;
      boards.push({
        ...standAt(own, [0, foot + i * step, (out + back) / 2], wide - side * 2 - 0.02, out - back - 0.01, {
          high: (i < shelves ? step : top - foot - shelves * step) - 0.045,
        }),
        lit: shine,
      });
    }
    return {
      boards: boards.filter(({ high: room }) => room > 0.08),
      brow: standAt(own, [0, top + brow / 2, z - 0.049], wide, undefined, { high: brow }),
      front: standAt(own, [0, 0, z], wide, deep, { high: foot }),
    };
  },
);

/** A freezer one looks down into, under sliding lids of glass or open. Joints: `well`, its floor, as wide and deep as its inside; `wells`, the same in its divisions; `rim`; `sides`, the feet of its two long faces. */
export const coolChest = definePart(
  'coolChest',
  {
    wide: [2.4, 0.6, 20, 'm'],
    deep: [1, 0.4, 2.4, 'm'],
    high: [0.88, 0.4, 1.4, 'm'],
    sunk: [0.42, 0.08, 1, 'm'], // how deep its well is
    parts: [3, 1, 30], // divisions along it
    lids: [true],
    shine: [0.28, 0, 2],
    color: [WHITE],
    trim: [0x3b4044],
    of: ['iron'],
  },
  (into, own) => {
    const { wide, deep, high, sunk, parts, lids, shine, color, trim, of } = own,
      [x, z] = [wide / 2, deep / 2],
      wall = 0.07,
      floor = high - sunk,
      each = (wide - wall * 2) / parts;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        casing([-x, 0.1, Math.min(s * z, s * (z - wall))], [x, high - 0.03, Math.max(s * z, s * (z - wall))], {});
        casing([Math.min(s * x, s * (x - wall)), 0.1, -z + wall], [Math.max(s * x, s * (x - wall)), high - 0.03, z - wall], {
          against: FACES,
        });
      }
      casing([-x + wall, floor - 0.03, -z + wall], [x - wall, floor, z - wall], { tone: 0.95 });
      for (let i = 1; i < parts; i++)
        casing([-x + wall + i * each - 0.006, floor, -z + wall], [-x + wall + i * each + 0.006, high - 0.12, z - wall], {
          ease: 0,
          tone: 0.86,
        });
    });
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, { ...own, seed: own.seed + 1 }, trim);
      casing([-x + 0.04, 0, -z + 0.04], [x - 0.04, 0.1, z - 0.04], { tone: 0.55, against: OVER });
      for (const s of [-1, 1]) {
        casing(
          [-x - 0.01, high - 0.03, Math.min(s * (z + 0.01), s * (z - wall))],
          [x + 0.01, high, Math.max(s * (z + 0.01), s * (z - wall))],
        );
        casing(
          [Math.min(s * (x + 0.01), s * (x - wall)), high - 0.03, -z + wall],
          [Math.max(s * (x + 0.01), s * (x - wall)), high, z - wall],
          { against: FACES },
        );
      }
    });
    if (lids) {
      within(into, 'clear', own, builder => {
        for (let i = 0; i < parts; i++)
          builder.box(
            -x + wall + (i + 0.5) * each,
            high - (i % 2 ? 0.012 : 0.022),
            0,
            each - 0.01,
            0.006,
            deep - wall * 2 - 0.02,
            C(GLASS),
          );
      });
      within(into, 'polished', own, builder => {
        const { casing } = metalBench(builder, own, RUBBER);
        for (let i = 1; i < parts; i++)
          casing([-x + wall + i * each - 0.018, high - 0.026, -z + wall], [-x + wall + i * each + 0.018, high - 0.002, z - wall], {
            ease: 0,
            tone: 2,
          });
      });
    }
    const joint = (at, long) => ({ ...standAt(own, [at, floor, 0], long, deep - wall * 2 - 0.02, { high: sunk - 0.12 }), lit: shine });
    return {
      well: joint(0, wide - wall * 2 - 0.02),
      wells: Array.from({ length: parts }, (_, i) => joint(-x + wall + (i + 0.5) * each, each - 0.03)),
      rim: standAt(own, [0, high, 0], wide, deep),
      sides: [0, Math.PI].map(turn => standAt(own, [0, 0, Math.cos(turn) * z], wide, undefined, { turn, high })),
    };
  },
);
