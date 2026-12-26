/**
 * A torc: a ring of metal strands twisted together, open on one side, with a knob on each of its ends, for an arm or a neck.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { torc } from 'roamwright/geometry/props/torc-part.js';
 *
 * const jewels = new GeometryBuilder();
 * torc(jewels); // for an arm, of silver
 * torc(jewels, { wide: 0.15, thick: 0.013, strands: 3, metal: 0xb8932f }); // for a neck, of gold
 * ```
 *
 * It lies flat, its middle at the joint, its opening to -z.
 *
 * @level part
 * @need a torc, an arm ring or a bangle of twisted wire
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { limb } from './limb.js';

/** The ring, as the module's head has it. */
export const torc = definePart(
  'torc',
  {
    wide: [0.132, 0.02, 1, 'm'], // across, from strand to strand
    thick: [0.0125, 0.002, 0.1, 'm'], // of the whole twist
    gap: [0.7, 0, 3, 'radians'], // of the round that is open
    strands: [2, 1, 4],
    twists: [9, 0, 40], // how many times they go about each other
    knob: [1.9, 0, 4, 'times'], // the ends, against the twist; 0 for none
    metal: [0xb9bcc0],
  },
  (into, own) => {
    const { wide, thick, gap, strands, twists, knob, detail, seed } = own,
      chance = mulberry32(seed),
      metal = C(own.metal),
      steps = Math.max(12, Math.round(twists * (detail ? 3 : 7))),
      strand = strands > 1 ? thick * 0.56 : thick,
      off = strands > 1 ? (thick - strand) / 2 : 0,
      at = (share, turn = 0, out = 0) => {
        const angle = Math.PI + gap / 2 + share * (TAU - gap),
          radius = wide / 2 + out * Math.cos(turn);
        return [Math.sin(angle) * radius, out * Math.sin(turn), Math.cos(angle) * radius];
      };
    within(into, 'iron', own, builder => {
      for (let k = 0; k < strands; k++) {
        const line = Array.from({ length: steps + 1 }, (_, i) => at(i / steps, (i / steps) * twists * TAU + (k / strands) * TAU, off));
        limb(builder, line, { thick: strand, tip: 1, sides: detail ? 3 : 5, chance }, metal);
      }
      if (!knob) return;
      for (const end of [0, 1]) {
        const [near, far] = [at(end ? 0.985 : 0.015), at(end ? 1.012 : -0.012)],
          middle = near.map((value, k) => (value + far[k]) / 2);
        for (const way of [near, far])
          limb(builder, [middle, way], { thick: thick * knob, tip: 0.6, sides: detail ? 5 : 8, chance }, metal);
      }
    });
  },
);
