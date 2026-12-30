/**
 * Boards laid side by side: a table's top, a seat, a counter, a shelf, and the words every wooden part takes. A street's stalls are made with
 * it, and a page's first load has it; legs, backs and arms are in `furniture-parts.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { plankTop } from 'roamwright/geometry/props/plank-top.js';
 *
 * plankTop(new GeometryBuilder(), { wide: 1.2, deep: 0.8, thick: 0.03, planks: 5, ends: true }); // the lid of a crate
 * ```
 *
 * @level part
 * @need a lid, a shelf, a board or a table's top of planks
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { BESIDE, FACES, joinersBench, standAt, within } from './craft.js';
import { roundOutline } from './timber.js';

const OAK = 0x5b4a38,
  PLANK = 0.21; // metres: about how wide a plank of a table's top is

/** Metres between two planks. */
export const GAP = 0.004;

/** The words each wooden part takes alike. */
export const WOODEN = { wood: [OAK], wear: [0.4, 0, 1] };

/**
 * A top of planks, square or round, its joint in the middle of its upper face, or its underside with `rests: true`. Joints: `top`, `back` and `front` (its edges).
 */
export const plankTop = definePart(
  'plankTop',
  {
    wide: [null, 0.05, 40, 'm'], // as wide as what it lies on, if not said; `deep` likewise
    deep: [null, 0.05, 6, 'm'],
    thick: [0.035, 0.005, 0.4, 'm'],
    rests: [false],
    planks: [null, 1, 24],
    round: [false],
    ends: [false], // a board across each end holds the planks level
    dished: [0, 0, 0.05, 'm'], // a seat's middle, sat hollow
    ...WOODEN,
  },
  (into, own) => {
    const { fits, thick, round, ends, dished, wood, wear, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.2,
      deep = own.deep ?? fits?.deep ?? 0.75,
      planks = detail > 1 ? 1 : (own.planks ?? Math.max(1, Math.round(deep / PLANK))),
      end = ends && !detail ? Math.min(0.09, wide * 0.08) : 0;
    const face = own.rests ? standAt(own, [0, thick, 0]) : own;
    within(into, 'wood', face, builder => {
      const { board, flat, chance } = joinersBench(builder, own, wood);
      if (round && planks === 1) {
        flat(roundOutline(wide, deep, detail ? 12 : 20), -thick, 0, { round: 1, dished, tone: 1.06, easedUnder: false });
        return;
      }
      const shares = Array.from({ length: planks }, () => 0.85 + 0.3 * chance()),
        all = shares.reduce((sum, share) => sum + share, 0);
      let z = -deep / 2;
      for (const [i, share] of shares.entries()) {
        const next = z + (deep * share) / all,
          from = z + (i ? GAP / 2 : 0),
          to = next - (i < planks - 1 ? GAP / 2 : 0);
        if (round) flat(chordOutline(wide, deep, from, to), -thick, 0, { tone: 0.98 + 0.12 * chance(), easedUnder: false });
        else {
          // the front plank is worn by arms and hands, most in the middle
          const worn = i === planks - 1 && !detail ? [[0.5, 1, 1 + 0.18 * wear]] : [];
          board([-wide / 2 + end, -thick / 2, (from + to) / 2], [wide / 2 - end, -thick / 2, (from + to) / 2], to - from, thick, {
            worn,
            // across a room the cracks between the planks are too fine to see their sides in
            against: detail ? FACES.slice(i === planks - 1 ? 1 : 0, i ? 2 : 1) : end ? BESIDE : [],
            tone: 0.98 + 0.12 * chance(),
          });
        }
        z = next;
      }
      if (end)
        for (const s of [-1, 1])
          board([s * (wide / 2 - end / 2), -thick / 2, -deep / 2], [s * (wide / 2 - end / 2), -thick / 2, deep / 2], end, thick, {
            across: [1, 0, 0],
            against: [[-s, 0, 0]],
          });
    });
    return {
      top: standAt(face, [0, 0, 0], wide * (round ? 0.8 : 1), deep * (round ? 0.8 : 1)),
      back: standAt(face, [0, 0, -deep / 2], wide, deep),
      front: standAt(face, [0, 0, deep / 2], wide, deep),
    };
  },
);

// The piece of an oval between two depths: a plank of a round top.
function chordOutline(wide, deep, from, to) {
  const angleAt = z => Math.acos(Math.max(-1, Math.min(1, (2 * z) / deep))),
    start = angleAt(to),
    end = angleAt(from),
    steps = Math.max(2, Math.ceil((end - start) / 0.28)),
    side = Array.from({ length: steps + 1 }, (_, i) => {
      const angle = start + ((end - start) * i) / steps;
      return [(Math.sin(angle) * wide) / 2, (Math.cos(angle) * deep) / 2];
    }),
    pointed = ([x]) => x < 0.004; // where the front or the back plank closes to a point, both sides share it
  return [
    ...side,
    ...side
      .filter(place => !pointed(place))
      .map(([x, z]) => [-x, z])
      .reverse(),
  ];
}
