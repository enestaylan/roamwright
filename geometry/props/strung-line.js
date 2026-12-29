/**
 * A line hung between two hooks, slack as a rope is, with places all along it for what hangs there: small bulbs over the tables of a yard, lanterns, a
 * row of washing or of paper flags. It runs along x, its hooks at the height of its joint.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { glowGlobe } from 'roamwright/geometry/props/light-parts.js';
 * import { strungLine } from 'roamwright/geometry/props/strung-line.js';
 *
 * const into = new GeometryBuilder(),
 *   { hooks } = strungLine(into, { wide: 8, sag: 0.5, every: 0.7 });
 * for (const { at } of hooks) glowGlobe(into, { at, wide: 0.07 });
 * ```
 *
 * @level part
 * @need a string of bulbs over tables, or a slack line to hang things on, set down as a thing of a room or a yard
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench, RUBBER } from './sheet-metal.js';

/** The line. Joints: `hooks` (one every so far along it, at its underside), `ends` (its two ends). */
export const strungLine = definePart(
  'strungLine',
  {
    wide: [6, 0.5, 60, 'm'], // from end to end
    sag: [0.4, 0, 8, 'm'], // how far its middle hangs under its ends
    every: [0.6, 0.1, 10, 'm'], // from one place to the next
    thick: [0.012, 0.002, 0.1, 'm'],
    of: ['cloth'],
    color: [RUBBER],
  },
  (into, own) => {
    const { wide, sag, every, thick, of, color, detail } = own,
      pieces = [24, 12, 6][detail],
      many = Math.max(1, Math.floor(wide / every)),
      at = share => [wide * (share - 0.5), -4 * sag * share * (1 - share), 0]; // as a slack rope hangs, near enough
    within(into, of, own, builder =>
      metalBench(builder, own, color).tube(
        Array.from({ length: pieces + 1 }, (_, i) => at(i / pieces)),
        { thick },
      ),
    );
    return {
      hooks: Array.from({ length: many }, (_, i) => {
        const [x, y] = at((i + 0.5) / many);
        return standAt(own, [x, y - thick / 2, 0]);
      }),
      ends: [0, 1].map(share => standAt(own, at(share))),
    };
  },
);
