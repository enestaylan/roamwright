/**
 * A painter's easel, and the board that stands on it with what has been painted so far: two colors that meet along a rough line, as a horizon, a hill
 * against a sky or a field against another does.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { easel, paintedBoard } from 'roamwright/geometry/props/easel-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { ledge } = easel(into, { wide: 1.1, high: 1.7 });
 * paintedBoard(into, { at: ledge.at, wide: 1, high: 0.7, paints: [0x4c6a3a, 0x9fb7c8], meets: [[0, 0.3], [0.6, 0.55], [1, 0.4]] });
 * ```
 *
 * @level part
 * @need a painter at work out of doors: an easel, a painting half done
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lineAt } from '../../math/plane/ways.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';

const THICK = 0.04; // metres of a leg

/**
 * An easel: two legs that lean together in front, a third raked out behind, and the ledge a board stands on. Its front is +z. Joint: `ledge`, where the
 * middle of the board's foot stands.
 */
export const easel = definePart(
  'easel',
  {
    wide: [1.1, 0.2, 6, 'm'], // between its front feet
    high: [1.75, 0.3, 6, 'm'],
    deep: [0.62, 0.1, 4, 'm'], // from its front feet to the one behind
    up: [0.86, 0.1, 5, 'm'], // of the ledge
    ledge: [null, 0.05, 8, 'm'], // how long that is; null, a little more than from leg to leg
    wood: [0x6a5238],
  },
  (into, own) => {
    const { wide, high, deep, up, ledge, wood, seed } = own,
      color = C(wood),
      lean = 0.09; // metres its head stands back from its front feet
    within(into, 'wood', own, builder => {
      const head = [0, high, -lean],
        legs = [
          [-wide / 2, 0, 0],
          [wide / 2, 0, 0],
          [0, 0, -deep],
        ];
      for (const [i, foot] of legs.entries())
        timber(builder, foot, [foot[0] * 0.09, head[1], head[2]], { wide: THICK, thick: THICK, tones: [0.72, 1], seed: seed + i }, color);
      const back = (-lean * up) / high,
        half = ledge ? ledge / 2 : (wide / 2) * (1 - (0.91 * up) / high) + 0.12;
      timber(
        builder,
        [-half, up - 0.015, back + 0.05],
        [half, up - 0.015, back + 0.05],
        { wide: 0.08, thick: 0.03, across: [0, 0, 1], seed: seed + 3 },
        color,
      );
    });
    return { ledge: standAt(own, [0, up, (-lean * up) / high + 0.045], wide, 0.06) };
  },
);

/**
 * A board with two colors on it, laid on in upright strokes, so that the line they meet in stays rough. It stands on its foot, its picture to +z.
 * Joint: `top`.
 */
export const paintedBoard = definePart(
  'paintedBoard',
  {
    wide: [1, 0.05, 20, 'm'],
    high: [0.7, 0.05, 20, 'm'],
    thick: [0.022, 0.004, 0.5, 'm'],
    wood: [0x8a7a62],
    paints: [[0x4c6a3a, 0x9fb7c8]], // below the line, and above it
    meets: [
      [
        [0, 0.4],
        [1, 0.5],
      ],
    ], // the line, from the left as it is looked at: shares of the board's breadth and height
    rough: [0.045, 0, 0.5], // how far a stroke may end from it, as a share of the height
    strokes: [40, 1, 400],
    vary: [0.05, 0, 1],
  },
  (into, own) => {
    const { wide, high, thick, wood, paints, meets, rough, strokes, vary, seed, detail } = own,
      chance = mulberry32(seed),
      many = Math.max(1, Math.round(strokes / (detail ? 4 : 1))),
      each = wide / many,
      face = 0.001; // metres the paint stands out from the board
    within(into, 'wood', own, builder => {
      timber(builder, [0, 0, 0], [0, high, 0], { wide, thick, across: [1, 0, 0], step: Infinity, seed }, C(wood));
      const [under, over] = paints.map(paint => C(paint));
      for (let i = 0; i < many; i++) {
        const left = i * each - wide / 2,
          to = Math.min(1, Math.max(0, lineAt(meets, (i + 0.5) / many, { level: true }) + (2 * chance() - 1) * rough)) * high;
        for (const [low, top, color] of [
          [0, to, under],
          [to, high, over],
        ]) {
          if (top - low < 0.002) continue;
          const light = 1 + (2 * chance() - 1) * vary,
            tone = color.map(part => part * light),
            corners = [
              [left, low],
              [left + each, low],
              [left + each, top],
              [left, top],
            ];
          for (const corner of [0, 1, 2, 0, 2, 3]) builder.raw(...corners[corner], thick / 2 + face, 0, 0, 1, ...tone);
        }
      }
    });
    return { top: standAt(own, [0, high, 0], wide, thick) };
  },
);
