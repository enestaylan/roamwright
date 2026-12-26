/**
 * Shelves, the panelled front of a counter and the rail before it. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shelving } from 'roamwright/geometry/props/shelf-parts.js';
 *
 * const { boards } = shelving({ wood: new GeometryBuilder() }, { wide: 3, high: 2.2, shelves: 5, bays: 2, back: false });
 * console.log(boards.length); // where what stands on them goes
 * ```
 *
 * @level part
 * @need shelves along a wall, or a counter's panelled front
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BESIDE, FACES, joinersBench, OVER, standAt, within } from './craft.js';
import { timber } from './timber.js';
import { turned } from './turned.js';
import { WOODEN } from './plank-top.js';

const CRACK = 0.002; // metres between two boards

/**
 * Shelves between two sides, with a back to them or without. Joints: `boards` (each shelf from the lowest, one for each bay, as `high` as
 * there is room over it), `top`, `front` (the foot of its front), `foot`.
 */
export const shelving = definePart(
  'shelving',
  {
    wide: [1.2, 0.1, 30, 'm'],
    deep: [0.32, 0.05, 2, 'm'],
    high: [1.9, 0.1, 8, 'm'],
    thick: [0.026, 0.005, 0.2, 'm'],
    shelves: [4], // how many, or a list of the heights they lie at
    bays: [1, 1, 24],
    back: [true],
    topped: [true], // a board lies over it; without one its uppermost shelf is its top, and its sides rise a little past that
    plinth: [0, 0, 1, 'm'], // the lowest shelf lies on a foot this high
    cornice: [0, 0, 0.5, 'm'], // how far its top stands out
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, thick, shelves, bays, back, topped, plinth, cornice, wood, wear, detail } = own,
      count = Array.isArray(shelves) ? shelves.length : shelves,
      foot = plinth || 0.09,
      roof = topped ? high - thick : high, // the underside of its top
      heights = Array.isArray(shelves)
        ? shelves
        : Array.from(
            { length: count },
            (_, i) => foot + (i * (roof - foot - (topped ? 0 : 0.08))) / Math.max(1, topped ? count : count - 1),
          ),
      side = thick * 1.25,
      bay = (wide - side) / bays;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let i = 0; i <= bays; i++) {
        const x = -wide / 2 + side / 2 + i * bay;
        board([x, 0, 0], [x, roof, 0], side, deep, { tones: [0.8, 1], against: topped ? OVER : [] });
      }
      for (const y of heights)
        board([-wide / 2 + side, y - thick / 2, 0], [wide / 2 - side, y - thick / 2, 0], deep - 0.006, thick, {
          worn: detail ? [] : [[0.5, 0.97, 1 + 0.12 * wear]],
          against: BESIDE,
        });
      if (topped)
        board(
          [-wide / 2 - cornice, high - thick / 2, cornice / 2],
          [wide / 2 + cornice, high - thick / 2, cornice / 2],
          deep + cornice,
          thick,
          { tone: 1.05 },
        );
      if (plinth)
        board(
          [-wide / 2 + side, plinth / 2 - thick / 2, deep / 2 - 0.02],
          [wide / 2 - side, plinth / 2 - thick / 2, deep / 2 - 0.02],
          plinth - thick,
          0.02,
          { across: [0, 1, 0], tone: 0.85, against: BESIDE },
        );
      if (back) {
        const boards = detail ? 1 : Math.max(1, Math.round(wide / 0.26));
        for (let i = 0; i < boards; i++) {
          const x = -wide / 2 + side + ((i + 0.5) * (wide - side * 2)) / boards;
          board([x, 0.03, -deep / 2 + 0.007], [x, roof, -deep / 2 + 0.007], (wide - side * 2) / boards - CRACK, 0.012, {
            tone: 0.72,
            against: detail ? [...BESIDE, ...OVER] : OVER,
          });
        }
      }
    });
    const boards = heights.flatMap((y, row) =>
      Array.from({ length: bays }, (_, i) =>
        standAt(own, [-wide / 2 + side / 2 + (i + 0.5) * bay, y, 0], bay - side - 0.02, deep - 0.03, {
          high: (heights[row + 1] ?? (topped ? roof : y + 0.4)) - y - thick,
        }),
      ),
    );
    return {
      boards,
      top: standAt(own, [0, topped ? high : heights.at(-1), 0], wide, deep),
      front: standAt(own, [0, 0, deep / 2], wide, deep, { high: roof }),
      foot: standAt(own, [0, 0, 0], wide, deep, { high }),
    };
  },
);

/**
 * The closed front of a counter, a stall or a low wall: upright boards with a strip over their feet, or, where it is `panelled`, stiles and
 * rails round sunk panels. Joint: `face`.
 */
export const panelling = definePart(
  'panelling',
  {
    wide: [null, 0.1, 40, 'm'],
    high: [null, 0.1, 8, 'm'],
    every: [0.5, 0.05, 3, 'm'], // from one board or one stile to the next, as near as its width allows
    panelled: [true],
    kick: [0.1, 0, 0.6, 'm'], // how high the strip at its foot is
    thick: [0.022, 0.005, 0.2, 'm'],
    ...WOODEN,
  },
  (into, own) => {
    const { fits, every, panelled, kick, thick, wood, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1,
      high = own.high ?? fits?.high ?? 1,
      count = Math.max(1, Math.round(wide / every)),
      each = wide / count,
      stile = Math.min(0.08, each * 0.3);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        upright = (x, broad, z, tone, thin = thick) => board([x, 0, z], [x, high, z], broad, thin, { tone }),
        along = (y, broad, tone, z = thick) => board([-wide / 2, y, z], [wide / 2, y, z], broad, thick, { across: [0, 1, 0], tone });
      for (let i = 0; i < count; i++)
        upright((i + 0.5) * each - wide / 2, each - (panelled ? 0 : CRACK * 2), thick / 2, panelled ? 0.86 : 1);
      if (kick) along(kick / 2, kick, 0.7, thick * 1.5);
      if (!panelled || detail) return;
      for (let i = 0; i <= count; i++)
        upright(Math.min(Math.max(i * each, stile / 2), wide - stile / 2) - wide / 2, stile, thick * 1.2, 1.05);
      for (const y of [kick + stile / 2, high * 0.45, high - stile / 2]) along(y, stile, 1.02, thick * 1.1);
    });
    return { face: standAt(own, [0, 0, thick * 2], wide, undefined, { high }) };
  },
);

/** A round bar held out from a wall or a counter on brackets: a foot rail, a rail for towels or hams. Joint: `bar`, its middle. */
export const heldRail = definePart(
  'heldRail',
  {
    wide: [null, 0.1, 40, 'm'],
    high: [0.17, 0, 6, 'm'], // the bar's height over the joint
    out: [0.17, 0.02, 1, 'm'],
    thick: [0.035, 0.004, 0.2, 'm'],
    every: [1.4, 0.1, 6, 'm'], // from one bracket to the next, at most
    metal: [0x9b7a3c],
  },
  (into, own) => {
    const { fits, high, out, thick, every, metal, detail } = own,
      wide = (own.wide ?? fits?.wide ?? 1) - 0.04,
      brackets = Math.max(1, Math.ceil(wide / every)),
      half = thick / 2;
    within(into, 'iron', own, builder => {
      const color = C(metal),
        before = builder.M,
        lie = new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-wide / 2, high, out);
      builder.M = before ? before.clone().multiply(lie) : lie;
      const outline = [
        [0, 0],
        [half, 0],
        [half, wide],
        [0, wide],
      ];
      turned(builder, outline, { sides: detail ? 5 : 10 }, color);
      builder.M = before;
      for (let i = 0; i <= brackets; i++) {
        const x = -wide / 2 + 0.06 + (i / brackets) * (wide - 0.12);
        timber(builder, [x, high, 0], [x, high, out], { wide: thick * 0.8, thick: thick * 0.6, ease: 0, step: 1, against: FACES }, color);
      }
    });
    return { bar: standAt(own, [0, high, out], wide) };
  },
);
