/**
 * A glazed lean-to against the foot of a wall: a low wall, a front of panes on it, a pane at either end cut to the slope, and a roof of sheet metal
 * that falls to the front. A shop, a café or a winter garden puts one on.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { glazedLeanTo } from 'roamwright/geometry/props/glazed-lean-to.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * const into = new GeometryBuilder();
 * glazedLeanTo(into, { wide: 6, deep: 1.6, high: 2.2, rise: 0.6, across: 5 }); // closed, for plants
 * glazedLeanTo(into, { wide: 8, across: 6, doors: [{ column: 2, columns: 2, high: 2.1, leaves: 0 }] }); // with an open way through it
 *
 * buildThing(new GeometryBuilder(), 'glazedLeanTo', { wide: 9, across: [1, 1, 1.8, 1, 1, 1.8], signs: [0, 1, 3, 4], sign: { color: 0xd9692a } }); // a café, its round signs on the narrow panes
 * ```
 *
 * @level part
 * @need a glass lean-to, a winter garden, a conservatory or a glazed shop front built out from a wall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { entranceCanopy } from './canopy-parts.js';
import { standAt, within } from './craft.js';
import { glazedFront, planGlazedFront } from './glazed-front.js';
import { roundRelief } from './ornament-parts.js';
import { writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

const PANE = 0.008; // metres from the middle of the glass to the back of a sign
const SIGN = { wide: 0.95, thick: 0.03, blocks: 20, rays: 0, of: 'iron', color: 0xd9692a, ground: 0x3a2218 };

/**
 * The lean-to. Its joint is the foot of the wall under its middle, +z the way out. Joints: `leaves` and `ways` of the doors in its front, `panes`, the middle of
 * each pane of the front, `walls`, what bars the way, and `top`, over the middle of its front.
 */
export const glazedLeanTo = definePart(
  'glazedLeanTo',
  {
    wide: [6, 0.8, 80, 'm'],
    deep: [1.6, 0.3, 12, 'm'], // from the wall to its front
    high: [2.2, 1, 12, 'm'], // of its front, to the underside of the roof
    rise: [0.6, 0, 8, 'm'], // how much higher the roof meets the wall
    sill: [0.7, 0, 3, 'm'], // the low wall under its panes; 0 for glass down to the floor
    across: [5], // the panes of its front: how many, or how broad each is beside the others
    doors: [[]], // as `glazedFront` has them; the low wall is open there
    signs: [[]], // the panes a round sign hangs before, from 0 at -x
    sign: [null], // what those are told, as `roundRelief` takes it
    over: [0.12, 0, 1, 'm'], // how far the roof goes past the front and the ends
    bar: [0.07, 0.02, 0.4, 'm'],
    color: [0x2f8c86], // of its steel
    board: [0xe9e8e2], // of the low wall
    roof: [null], // the steel's if not said
    coat: [null], // of glass one sees less through; clear if not said
    glass: [0xc4d2d0],
    back: [null], // the colour of a boarding on the wall behind it; the bare wall if not said
    seams: [12, 1, 200], // the sheets of its roof
  },
  (into, own) => {
    const { wide, deep, high, rise, sill, across, doors, signs, sign, over, bar, color, board, coat, glass, seed, detail } = own,
      fall = rise / deep,
      shared = { seed, detail, bone: own.bone },
      front = { wide, high, across, doors, up: sill ? [sill, high - sill] : 1 },
      plan = planGlazedFront(front),
      { leaves, ways, panes, top } = glazedFront(into, {
        ...{ ...shared, at: standAt(own, [0, 0, deep]).at, ...front, blind: sill ? [0] : [] },
        ...{ bar, deep: bar, color, board, coat, glass },
      });
    entranceCanopy(into, {
      ...{ ...shared, at: own.at, wide: wide + over * 2, deep: deep + over, shape: 'sloped', of: 'iron', color: own.roof ?? color },
      ...{ high: high - fall * over, rise: fall * (deep + over), thick: 0.07, panels: own.seams }, // it lies on the front's head
    });
    if (own.back !== null)
      within(into, 'cloth', own, builder =>
        metalBench(builder, own, own.back).casing([bar - wide / 2, 0, 0], [wide / 2 - bar, high + rise - 0.02, 0.02]),
      );
    for (const side of [-1, 1]) {
      const x = side * (wide / 2 - bar / 2),
        headAt = z => high + fall * (deep - z),
        fore = deep - bar / 2;
      within(into, 'iron', own, builder => {
        const { casing } = metalBench(builder, { ...own, seed: seed + side }, color);
        casing([x - bar / 2, 0, 0], [x + bar / 2, headAt(bar), bar]); // the post at the wall
        casing([x - bar / 2, high - bar, bar], [x + bar / 2, high, fore]);
        if (!sill) return;
        metalBench(builder, { ...own, seed: seed + side }, board).casing([x - bar / 4, 0, bar], [x + bar / 4, sill - bar / 2, fore]);
        casing([x - bar / 2, sill - bar / 2, bar], [x + bar / 2, sill + bar / 2, fore]);
      });
      within(into, coat === null ? 'clear' : 'tinted', own, builder => {
        const corners = [[x, sill, bar], [x, sill, fore], [x, headAt(fore), fore], [x, headAt(bar), bar]]; // prettier-ignore
        writeShared(
          builder,
          [1, -1].flatMap(way => corners.map(point => [...point, way, 0, 0, 1])),
          [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6],
          C(coat ?? glass),
        );
      });
    }
    const middleOf = (from, to) => (plan.columns[from] + plan.columns[to] - wide) / 2,
      disc = { ...SIGN, ...own.sign };
    for (const column of signs)
      roundRelief(into, {
        ...{ ...shared, ...disc, at: standAt(own, [middleOf(column, column + 1), (sill + high - disc.wide) / 2, deep + PANE]).at },
      });
    // between its doors, and at either end
    const shut = [0, ...plan.doors.flatMap(({ u0, u1 }) => [u0, u1]).sort((a, b) => a - b), wide],
      walls = [-1, 1].map(side => standAt(own, [side * (wide / 2 - bar / 2), 0, deep / 2], bar, deep, { high }));
    for (let i = 0; i < shut.length; i += 2) {
      const [from, to] = [shut[i], shut[i + 1]];
      if (to - from > bar) walls.push(standAt(own, [(from + to - wide) / 2, 0, deep], to - from, bar, { high }));
    }
    return { leaves, ways, walls, top, panes: panes.filter((_, i) => !sill || plan.panes[i].row > 0) };
  },
);
