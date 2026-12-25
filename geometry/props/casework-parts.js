/**
 * What a cupboard is built from beside the box of `box-parts.js`: its doors and its drawers. Each stands upright at its joint, x across and its front
 * to +z. Shelves and the front of a counter are in `shelf-parts.js`.
 *
 * @level part
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, BESIDE, joinersBench, OVER, standAt, UNDER, within } from './craft.js';
import { IRON, studs } from './box-parts.js';
import { WOODEN } from './plank-top.js';

/**
 * Doors over an opening, each leaf a panel in a frame, hung at the sides. They stand on a front. Joint: `handles`, one on each leaf.
 */
export const doors = definePart(
  'doors',
  {
    wide: [null, 0.1, 4, 'm'],
    high: [null, 0.1, 4, 'm'],
    leaves: [2, 1, 6],
    from: [0.02, 0, 3, 'm'], // how high over the joint they begin
    open: [0, 0, 3, 'radians'],
    frame: [0.06, 0.01, 0.3, 'm'],
    ...WOODEN,
    iron: [IRON],
  },
  (into, own) => {
    const { fits, leaves, from, open, frame, wood, iron, detail, wear } = own,
      wide = (own.wide ?? fits?.wide ?? 1) - 0.02,
      high = (own.high ?? fits?.high ?? 1) - from - 0.02,
      leaf = wide / leaves,
      thick = 0.022,
      handles = [];
    for (let i = 0; i < leaves; i++) {
      const left = i < leaves / 2, // hung at its left side
        hinge = standAt(own, [-wide / 2 + (left ? i : i + 1) * leaf, from, 0], undefined, undefined, { turn: left ? -open : open }),
        way = left ? 1 : -1,
        placed = { ...own, at: hinge.at },
        run = leaf - 0.004,
        grip = [way * (run - frame / 2), high * 0.52, thick];
      within(into, 'wood', placed, builder => {
        const { board } = joinersBench(builder, { ...own, seed: own.seed + i }, wood),
          z = thick / 2;
        for (const x of [frame / 2, run - frame / 2])
          board([way * x, 0, z], [way * x, high, z], frame, thick, { worn: x > frame && !detail ? [[0.52, 0.97, 1 + 0.25 * wear]] : [] });
        for (const y of [frame / 2, high - frame / 2])
          board([way * frame, y, z], [way * (run - frame), y, z], frame, thick, { across: [0, 1, 0], against: BESIDE });
        board([(way * run) / 2, frame, z - 0.004], [(way * run) / 2, high - frame, z - 0.004], run - frame * 2, thick * 0.5, {
          tone: 0.9,
          against: [...BESIDE, ...OVER, ...UNDER],
        });
      });
      within(into, 'iron', placed, builder => studs(builder, [grip], C(iron), 8));
      handles.push(standAt(placed, grip));
    }
    return { handles };
  },
);

/** Drawers, side by side and one over another, each with a knob. They stand on a front. Joint: `knobs`. */
export const drawers = definePart(
  'drawers',
  {
    wide: [null, 0.05, 4, 'm'],
    high: [null, 0.03, 3, 'm'],
    across: [1, 1, 24],
    rows: [1, 1, 24],
    from: [0, -1, 3, 'm'], // how high over the joint the lowest begins
    out: [0, 0, 1, 'm'], // how far the first of them is pulled out
    ...WOODEN,
    iron: [IRON],
  },
  (into, own) => {
    const { fits, across, rows, from, out, wood, iron, detail } = own,
      wide = (own.wide ?? fits?.wide ?? 1) - 0.02,
      high = own.high ?? (fits?.high ?? 0.5) - from,
      broad = wide / across,
      tall = high / rows,
      knobs = [];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < across; i++) {
          const x = -wide / 2 + (i + 0.5) * broad,
            y = from + (row + 0.5) * tall,
            pulled = !row && !i ? out : 0;
          board([x - broad / 2 + 0.004, y, 0.008 + pulled], [x + broad / 2 - 0.004, y, 0.008 + pulled], tall - 0.008, 0.02, {
            across: [0, 1, 0],
            against: pulled ? [] : BEHIND,
          });
          if (pulled) {
            for (const s of [-1, 1])
              board([x + s * (broad / 2 - 0.016), y, -0.05], [x + s * (broad / 2 - 0.016), y, pulled], tall - 0.03, 0.012, {
                across: [0, 1, 0],
              });
            board(
              [x - broad / 2 + 0.02, y - tall / 2 + 0.02, pulled / 2],
              [x + broad / 2 - 0.02, y - tall / 2 + 0.02, pulled / 2],
              pulled,
              0.01,
              { tone: 0.7 },
            );
          }
          knobs.push([x, y, 0.018 + pulled]);
        }
    });
    if (!detail) within(into, 'iron', own, builder => studs(builder, knobs, C(iron), 8));
    return { knobs: knobs.map(place => standAt(own, place)) };
  },
);
