/**
 * A heap of chain: strand over strand of it thrown down on one place, highest in its middle, as over something that is not to rise again, in a
 * smithy's corner or by an anchor's windlass. One that hangs is the thing `chain`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { chainHeap } from 'roamwright/geometry/props/chain-heap.js';
 *
 * chainHeap(new GeometryBuilder(), { wide: 2.2, deep: 1, high: 0.5 }); // as long as somebody who lies under it
 * chainHeap(new GeometryBuilder(), { wide: 0.7, deep: 0.6, high: 0.2, strands: 6, link: 0.07 }); // what an ox was tied with
 * ```
 *
 * It lies on the ground with its middle at the joint, its breadth along x.
 *
 * @level part
 * @need chain in a heap, over a grave, in a smithy or by an anchor
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { bentRod } from './turned.js';

// How many faces round a bar and how many bends round a link, near, across a room and far.
const BAR = [4, 3, 3],
  BENDS = [8, 6, 4];

/** Strands of links thrown down one over another, as broad and as high as they are told. */
export const chainHeap = definePart(
  'chainHeap',
  {
    wide: [2.2, 0.1, 20, 'm'],
    deep: [1, 0.1, 20, 'm'],
    high: [0.5, 0.02, 6, 'm'],
    strands: [28, 1, 200],
    links: [18, 2, 200], // to a strand
    link: [0.12, 0.01, 1, 'm'], // how long one is
    thick: [0.2, 0.05, 0.4, 'times'], // its bar, against its length
    iron: [0x45413d],
    vary: [0.12, 0, 0.6],
  },
  (into, own) => {
    const { wide, deep, high, strands, links, link, thick, iron, vary, detail, seed } = own,
      chance = mulberry32(seed),
      bar = link * thick,
      [reach, across] = [wide / 2 - link, deep / 2 - link / 2],
      half = [link * 0.5 - bar / 2, link * 0.33 - bar / 2];
    within(into, 'iron', own, builder => {
      for (let strand = 0; strand < strands; strand++) {
        let [x, z, way] = [(chance() - 0.5) * wide * 0.9, (chance() - 0.5) * deep * 0.8, chance() * TAU];
        for (let i = 0; i < links; i++) {
          way += (chance() - 0.5) * 0.9;
          // a strand that comes to the edge of the heap turns back over it
          if (Math.hypot(x / reach, z / across) > 0.86) {
            const home = Math.atan2(-z, -x) - way;
            way += clamp(Math.atan2(Math.sin(home), Math.cos(home)), -0.7, 0.7);
          }
          x = clamp(x + Math.cos(way) * link * 0.8, -reach, reach);
          z = clamp(z + Math.sin(way) * link * 0.8, -across, across);
          // the later strands lie over the earlier, highest along the middle
          const rise = Math.max(0, 1 - (x / (reach * 1.1)) ** 2 - (z / (across * 1.15)) ** 2) * (0.3 + (0.7 * strand) / strands),
            stands = i % 2 ? 0.16 * (chance() - 0.5) : Math.PI / 2 - 0.35 * (chance() - 0.3), // one flat, the next on its edge
            low = bar / 2 + Math.abs(Math.sin(stands)) * half[1],
            y = low + (high - low - half[1]) * rise,
            [c, s] = [Math.cos(way), Math.sin(way)],
            [flat, up] = [Math.cos(stands), Math.sin(stands)],
            round = Array.from({ length: BENDS[detail] }, (_, k) => {
              const angle = (k / BENDS[detail]) * TAU,
                long = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.7 * half[0],
                broad = Math.sin(angle) * half[1];
              return [x + c * long - s * broad * flat, y + broad * up, z + s * long + c * broad * flat];
            });
          bentRod(builder, round, { thick: bar, across: [s * up, flat, -c * up], sides: BAR[detail], closed: true }, C(iron, vary, chance));
        }
      }
    });
    return {};
  },
);
