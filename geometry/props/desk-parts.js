/**
 * What an office, a school or a store keeps its things in and works at: a table on end panels, a case of sheet steel with drawers or doors, and
 * shelves on steel uprights. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { steelCase } from 'roamwright/geometry/props/desk-parts.js';
 *
 * steelCase(new GeometryBuilder(), { wide: 0.46, high: 1.32, rows: 4, labels: true }); // a filing cabinet
 * steelCase(new GeometryBuilder(), { wide: 0.6, high: 1.6, rows: 0, doors: 2, glazed: true, color: 0xe6e8e6 }); // a cabinet with glass doors
 * ```
 *
 * @level part
 * @need a desk on end panels, a steel case with drawers or doors, shelves on steel uprights
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, BESIDE, OVER, standAt, UNDER, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

const LAMINATE = 0xc9b591,
  GREY = 0xa3a8a9,
  CARD = 0xe9e6da, // the slip of paper that says what is in a drawer
  RUBBER = 0x222326,
  SEAM = 0.004, // metres of dark joint round a drawer or a door
  BOARD = 0.018, // metres a side or a shelf behind glass is thick
  SHELF = 0.38, // metres from one shelf behind glass to the next, about
  STUDS = 0.05; // metres from one row of slots in an upright to the next

/**
 * Two end panels and a panel between them, for a desk's or a bench's top. Joints: `top`, and `under`, the free places beside its ends, left and right,
 * for a case of drawers.
 */
export const panelEnds = definePart(
  'panelEnds',
  {
    wide: [1.4, 0.3, 8, 'm'],
    deep: [0.7, 0.2, 3, 'm'],
    high: [0.74, 0.2, 1.5, 'm'], // to the top of what lies on it
    thick: [0.025, 0, 0.2, 'm'], // of what lies on it
    panel: [0.025, 0.004, 0.2, 'm'],
    screen: [0.36, 0, 1.5, 'm'], // how far the panel at the back hangs under the top; 0 for none
    inset: [0.02, 0, 0.5, 'm'],
    of: ['polished'],
    color: [LAMINATE],
  },
  (into, own) => {
    const { wide, deep, high, thick, panel, screen, inset, of, color } = own,
      under = high - thick,
      x = wide / 2 - inset - panel / 2,
      z = deep / 2 - inset;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const s of [-1, 1]) casing([s * x - panel / 2, 0, -z], [s * x + panel / 2, under, z], { against: [...OVER, ...UNDER] });
      if (screen)
        casing([-x + panel / 2, under - screen, -z + 0.08], [x - panel / 2, under, -z + 0.08 + panel * 0.7], { against: OVER, tone: 0.95 });
    });
    return {
      top: standAt(own, [0, under, 0], wide, deep),
      under: [-1, 1].map(s => standAt(own, [s * (x - panel / 2 - 0.23), 0, 0.02], 0.42, deep - 0.1, { high: under })),
    };
  },
);

/**
 * A case of sheet steel or coated board with drawers, doors or both, its feet or plinth, handles and label holders. Joints: `top`, `front` and `handles`, and `boards`:
 * the floor and the shelves behind glass doors, each with the room over it; none where the doors are not glazed.
 */
export const steelCase = definePart(
  'steelCase',
  {
    wide: [0.42, 0.1, 6, 'm'],
    deep: [0.55, 0.1, 2, 'm'],
    high: [0.6, 0.1, 3, 'm'],
    rows: [3, 0, 20], // of drawers, one over another
    across: [1, 1, 12], // drawers beside each other
    doors: [0, 0, 12], // under the drawers, or the whole front where there are none
    drawn: [0, 0, 1], // the share of the front's height the drawers take where there are doors too; worked out if 0
    under: [0, 0, 0.5, 'm'], // how thick a top is that hangs down into it, one with a basin: its sides end so far lower, and it is open there
    both: [false], // the same front at its back too, for one that stands out in a room
    glazed: [false], // the doors are glass in a frame, and shelves show behind
    plinth: [0.05, 0, 0.4, 'm'],
    castors: [false],
    handle: ['bar'], // or 'cup', or 'none', a lip at its edge
    labels: [false],
    of: ['iron'],
    color: [GREY],
    front: [null], // the fronts' own colour, where they are of another than the case
    glass: [0xcfdcdc], // of the doors that are glazed
    metal: [0xc3c7c9],
  },
  (into, own) => {
    if (own.both) return backToBack(into, own);
    const {
        wide,
        deep,
        rows,
        across,
        doors: leaves,
        drawn,
        glazed,
        plinth,
        castors,
        handle,
        labels,
        of,
        color,
        front,
        metal,
        detail,
        under,
      } = own,
      high = own.high - under,
      x = wide / 2,
      z = deep / 2,
      tall = high - plinth,
      split = leaves && rows ? plinth + tall * (1 - (drawn || Math.min(0.5, (rows * 0.16) / tall))) : rows ? plinth : high,
      shown = glazed && leaves > 0 && !under,
      boards = [],
      handles = [];
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      if (shown) {
        const [inner, back, face] = [x - BOARD, -z + BOARD, z - 0.018],
          levels = Math.max(1, Math.round((split - plinth) / SHELF)),
          low = split === high ? split - BOARD : split;
        casing([-x, low, -z], [x, high, face]);
        for (const s of [-1, 1])
          casing([Math.min(s * x, s * inner), plinth, -z], [Math.max(s * x, s * inner), low, face], { against: OVER });
        casing([-inner, plinth, -z], [inner, low, back], { against: [...OVER, ...BESIDE], tone: 0.82 });
        for (let i = 0; i < levels; i++) {
          const y = plinth + (i * (low - plinth)) / levels;
          casing([-inner, y, back], [inner, y + BOARD, i ? face - 0.03 : face], { against: [...BESIDE, ...BEHIND], tone: 0.92 });
          boards.push(standAt(own, [0, y + BOARD, (back + face - 0.03) / 2], inner * 2, face - 0.03 - back, { high: (low - plinth) / levels - BOARD })); // prettier-ignore
        }
      } else casing([-x, plinth, -z], [x, high, z - 0.018], { against: under ? OVER : [] });
      if (plinth && !castors) casing([-x + 0.02, 0, -z + 0.02], [x - 0.02, plinth, z - 0.05], { tone: 0.45, against: [...OVER, ...UNDER] });
      const { casing: leaf } = metalBench(builder, { ...own, seed: own.seed + 5 }, front ?? color),
        shut = (from, to) =>
          leaf([from[0] + SEAM, from[1] + SEAM, z - 0.016], [to[0] - SEAM, to[1] - SEAM, z], { tone: 1.05, against: BEHIND });
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < across; i++) {
          const each = (high - split) / rows,
            broad = wide / across,
            low = split + row * each;
          shut([-x + i * broad, low], [-x + (i + 1) * broad, low + each]);
          handles.push([-x + (i + 0.5) * broad, low + each * (labels ? 0.5 : 0.72), z, broad, 0]);
        }
      for (let i = 0; i < leaves; i++) {
        const broad = wide / leaves,
          left = -x + i * broad,
          grip = i < leaves / 2 ? left + broad - 0.04 : left + 0.04;
        if (glazed) {
          for (const [from, to] of [[[left, plinth], [left + 0.035, split]], [[left + broad - 0.035, plinth], [left + broad, split]], [[left + 0.035, plinth], [left + broad - 0.035, plinth + 0.035]], [[left + 0.035, split - 0.035], [left + broad - 0.035, split]]]) shut(from, to); // prettier-ignore
        } else shut([left, plinth], [left + broad, split]);
        handles.push([leaves === 1 ? x - 0.05 : grip, plinth + (split - plinth) * (high > 1.2 ? 0.5 : 0.82), z, 0.2, 1]);
      }
    });
    if (detail < 2 && handle !== 'none')
      within(into, 'iron', own, builder => {
        const bright = C(metal);
        for (const [hx, hy, hz, broad, upright] of handles) {
          const half = Math.min(0.07, broad * 0.22),
            ends = upright ? [[hx, hy - half, hz + 0.022], [hx, hy + half, hz + 0.022]] : [[hx - half, hy, hz + 0.022], [hx + half, hy, hz + 0.022]]; // prettier-ignore
          if (handle === 'cup')
            timber(builder, [hx - half, hy, hz + 0.008], [hx + half, hy, hz + 0.008], { wide: 0.016, thick: 0.03, across: [0, 0, 1], ease: 0.004 }, bright); // prettier-ignore
          else {
            timber(builder, ...ends, { wide: 0.012, thick: 0.012, ease: detail ? 0 : 0.003, end: 1 }, bright);
            if (!detail)
              for (const end of ends) timber(builder, [end[0], end[1], hz], end, { wide: 0.01, thick: 0.01, ease: 0, end: 1 }, bright);
          }
          if (labels && !upright && !detail)
            timber(builder, [hx - 0.045, hy + 0.05, hz + 0.002], [hx + 0.045, hy + 0.05, hz + 0.002], { wide: 0.035, thick: 0.004, across: [0, 1, 0], ease: 0 }, C(CARD)); // prettier-ignore
        }
      });
    if (glazed)
      within(into, 'clear', own, builder => {
        for (let i = 0; i < leaves; i++) {
          const broad = wide / leaves,
            middle = -x + (i + 0.5) * broad;
          timber(builder, [middle, plinth + 0.03, z - 0.01], [middle, split - 0.03, z - 0.01], { wide: broad - 0.06, thick: 0.004, ease: 0, end: 1 }, C(own.glass)); // prettier-ignore
        }
      });
    if (castors && detail < 2)
      within(into, 'cloth', own, builder => {
        const { casing } = metalBench(builder, own, RUBBER);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            casing([sx * (x - 0.05) - 0.014, 0, sz * (z - 0.07) - 0.025], [sx * (x - 0.05) + 0.014, plinth, sz * (z - 0.07) + 0.025], {
              against: OVER,
            });
      });
    return {
      top: standAt(own, [0, own.high, 0], wide, deep),
      front: standAt(own, [0, 0, z], wide, deep),
      handles: handles.map(([hx, hy, hz]) => standAt(own, [hx, hy, hz])),
      boards,
    };
  },
);

// Two cases of half the depth, each with its front to its own side.
function backToBack(into, own) {
  const made = [0, Math.PI].map(turn =>
    steelCase(into, {
      ...own,
      both: false,
      deep: own.deep / 2,
      at: standAt(own, [0, 0, (Math.cos(turn) * own.deep) / 4], undefined, undefined, { turn }).at,
    }),
  );
  return {
    top: standAt(own, [0, own.high, 0], own.wide, own.deep),
    front: made[0].front,
    handles: made.flatMap(({ handles }) => handles),
    boards: made.flatMap(({ boards }) => boards),
  };
}

/**
 * Shelves of sheet steel on slotted uprights, open on all sides or with a back, for a store, an archive or a workshop. Joint: `boards`, each shelf's
 * upper face.
 */
export const uprightShelving = definePart(
  'uprightShelving',
  {
    wide: [1, 0.3, 12, 'm'],
    deep: [0.4, 0.15, 1.5, 'm'],
    high: [2, 0.3, 6, 'm'],
    shelves: [5, 1, 20],
    bays: [null, 1, 30], // side by side, sharing an upright; as wide as a metre each if not said
    lowest: [0.1, 0, 2, 'm'],
    back: [false],
    braced: [true], // a cross of flat bars behind each second bay
    post: [0.035, 0.01, 0.12, 'm'],
    of: ['iron'],
    color: [0x6f7678],
    tray: [null], // the shelves' own colour
  },
  (into, own) => {
    const { wide, deep, high, shelves, lowest, back, braced, post, of, color, tray, detail } = own,
      bays = own.bays ?? Math.max(1, Math.round(wide)),
      broad = wide / bays,
      x = wide / 2,
      z = deep / 2,
      levels = Array.from({ length: shelves }, (_, i) => lowest + ((high - lowest - 0.02) * i) / Math.max(1, shelves - 1));
    within(into, of, own, builder => {
      const { plate, casing } = metalBench(builder, own, color),
        { casing: folded } = metalBench(builder, { ...own, seed: own.seed + 9 }, tray ?? color);
      for (let i = 0; i <= bays; i++)
        for (const s of [-1, 1]) {
          const px = -x + i * broad;
          casing([px - post / 2, 0, s * (z - post / 2) - post / 2], [px + post / 2, high, s * (z - post / 2) + post / 2]);
          if (!detail)
            for (let y = STUDS; y < high; y += STUDS * 2)
              plate([px, y, s * (z + 0.0004)], [px, y + 0.018, s * (z + 0.0004)], 0.007, 0.0012, { tone: 0.25, ease: 0 }); // the slots, dark
        }
      for (const y of levels)
        for (let i = 0; i < bays; i++)
          folded([-x + i * broad + post / 2, y - 0.03, -z + 0.004], [-x + (i + 1) * broad - post / 2, y, z - 0.004], { tone: 1.05 });
      if (back) casing([-x, lowest - 0.03, -z - 0.002], [x, high - 0.02, -z + 0.001], { tone: 0.9 });
      else if (braced && detail < 2)
        for (let i = 0; i < bays; i += 2) {
          const [left, right] = [-x + i * broad, -x + (i + 1) * broad];
          plate([left, lowest, -z - 0.002], [right, high - 0.1, -z - 0.002], 0.022, 0.003, { across: [0, 1, 0] });
          plate([right, lowest, -z - 0.005], [left, high - 0.1, -z - 0.005], 0.022, 0.003, { across: [0, 1, 0] });
        }
    });
    return {
      boards: levels.flatMap(y =>
        Array.from({ length: bays }, (_, i) => standAt(own, [-x + (i + 0.5) * broad, y, 0], broad - post * 2, deep - 0.04)),
      ),
      top: standAt(own, [0, levels.at(-1), 0], wide, deep),
    };
  },
);
