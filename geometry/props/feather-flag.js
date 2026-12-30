/**
 * The tall narrow flag that stands before a shop, a fair or a students' club: a rod that bows over at its top, a cloth sewn on it all the way round the bow, and a flat foot of steel. Worker-safe.
 *
 * ```js
 * import { featherFlag } from 'roamwright/geometry/props/feather-flag.js';
 *
 * featherFlag(into, { high: 3.4, wide: 0.7, cloth: 0x4b2a63, figures: [{ shape: 'disc', wide: 0.34, at: [0.5, 0.3] }] });
 * ```
 *
 * @level part
 * @need a feather flag or a beach flag before a shop, at a fair, by a club's table
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { definePart } from '../builder/assemble.js';
import { CLOTH_HOLD, clothTag } from '../cloth/cloth-tags.js';
import { clothSheet, sewnOn, threads } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned } from './turned.js';
import { limb } from './limb.js';

const BOW = 0.24, // of its height the rod bows over
  NARROWED = 0.45; // of its breadth the cloth has lost at its lower end

/** A flag on a bowed rod, its foot at the joint, its cloth out along x. Joint: `top`, where the rod ends. */
export const featherFlag = definePart(
  'featherFlag',
  {
    high: [3.4, 0.3, 12, 'm'], // to the top of the bow
    wide: [0.7, 0.05, 4, 'm'], // of its cloth, and how far the rod bows over
    low: [0.7, 0, 6, 'm'], // how far over the ground the cloth ends
    thick: [0.022, 0.004, 0.2, 'm'], // of the rod
    foot: [0.42, 0, 2, 'm'], // how broad its plate is, 0 for a rod stuck in the ground
    cloth: [0xa3283a],
    trim: [0xe9e4d8], // of the pocket the rod goes through
    metal: [0x8c9094],
    figures: [null], // as a hanging's, seen on both its sides
    worn: [0.2, 0, 1],
  },
  (into, own) => {
    const { high, wide, low, thick, foot, worn, detail, seed } = own,
      chance = mulberry32(seed),
      fade = chance() * 6,
      [dyed, trim, metal] = [own.cloth, own.trim, own.metal].map(one => C(one)),
      bent = high * (1 - BOW),
      // the rod: upright, then a quarter of an ellipse
      rodAt = y => (y <= bent ? 0 : wide * (1 - Math.sqrt(Math.max(0, 1 - ((y - bent) / (high - bent)) ** 2)))),
      steps = [12, 6, 3][detail],
      path = [
        [0, 0, 0],
        [0, bent, 0],
        ...Array.from({ length: steps }, (_, i) => {
          const turn = ((i + 1) / steps) * (Math.PI / 2);
          return [wide * (1 - Math.cos(turn)), bent + (high - bent) * Math.sin(turn), 0];
        }),
      ];
    within(into, 'iron', own, builder => {
      if (foot) turned(builder, [[0, 0], [foot / 2, 0], [foot / 2, 0.012], [0.03, 0.016], [0.026, 0.12], [0, 0.12]], { sides: sidesFor(foot / 2, detail) }, metal); // prettier-ignore
      limb(builder, path, { thick, tip: 0.5, chance }, metal);
    });
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: threads([4, 2, 1][detail], [0.07]),
        down: threads([18, 9, 4][detail]),
        at: (u, v) => {
          const y = high - 0.01 - v * (high - low),
            [inner, outer] = [rodAt(y), wide * (1 - NARROWED * sstep(0.6, 1, v))];
          return [inner + (outer - inner) * u, y, 0.03 * Math.sin(v * 7 + fade) * u];
        },
        color: u => (u < 0.07 ? trim : dyed),
        tone: (u, v) => 1 - worn * 0.12 * clamp(u * v, 0, 1),
        tag: (u, v, face) => clothTag(face > 0 ? CLOTH_HOLD.flown : CLOTH_HOLD.flownBack, u * wide * 0.5),
        figures: sewnOn(own.figures, wide, high - low).map(figure => ({ ...figure, both: true })),
      }),
    );
    return { top: standAt(own, path.at(-1)) };
  },
);
