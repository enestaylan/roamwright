/**
 * A stair of steel on the outside of a house, by which its floors are left when it burns: flights to and fro between landings, each landing at a floor's height before its door, in a cage of
 * four posts with rails.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fireStair } from 'roamwright/geometry/props/fire-stair.js';
 *
 * fireStair(new GeometryBuilder(), { floors: 5, each: 2.9, color: 0xa8322c }); // five floors, painted red
 * fireStair(new GeometryBuilder(), { floors: 3, each: 3.2, wide: 5, barred: true }); // with upright bars from top to foot
 * ```
 *
 * @level part
 * @need an escape stair of steel on the back or the gable of a house of today
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

const RAIL = 1.05, // metres over a step or a landing
  POST = 0.1;

/** The stair. Its joint is at the foot of the wall under its middle, +z the way out. Joints: `landings`, the middle of each at its floor, the lowest first. */
export const fireStair = definePart(
  'fireStair',
  {
    floors: [4, 1, 40], // landings over the ground
    each: [3, 2, 8, 'm'], // from floor to floor
    first: [0, 0, 12, 'm'], // the height of the lowest landing; `each` for 0
    wide: [4.4, 2.5, 12, 'm'], // along the wall
    deep: [2.3, 1.4, 6, 'm'], // out from it
    founded: [0.4, 0, 6, 'm'], // how far its posts go into the ground
    barred: [false], // upright bars all the way up its front
    of: ['iron'],
    color: [0xa33a30],
  },
  (into, own) => {
    const { floors, each, first, wide, deep, founded, barred, of, color, detail } = own,
      lowest = first || each,
      heights = Array.from({ length: floors }, (_, i) => lowest + i * each),
      top = heights.at(-1) + RAIL + 1.1,
      run = wide - 2 * 0.95, // of a flight, between the two half landings
      lane = (deep - 0.15) / 2;
    within(into, of, own, builder => {
      const { plate, tube } = metalBench(builder, own, color),
        half = wide / 2 - POST / 2;
      for (const x of [-half, half]) for (const z of [0.12, deep - POST / 2]) plate([x, -founded, z], [x, top, z], POST, POST);
      for (const [i, y] of heights.entries()) {
        const from = i ? heights[i - 1] : 0,
          middle = (from + y) / 2; // every landing is at the left end, every turn at the right
        // the landing before the door, and the turn half a floor lower
        plate([-half, y - 0.03, deep / 2], [-run / 2, y - 0.03, deep / 2], deep - 0.1, 0.06, { across: [0, 0, 1] });
        plate([run / 2, middle - 0.03, deep / 2], [half, middle - 0.03, deep / 2], deep - 0.1, 0.06, { across: [0, 0, 1] });
        const flights = [
          [[-run / 2, from], [run / 2, middle], deep - 0.08 - lane / 2], // up along the front
          [[run / 2, middle], [-run / 2, y], 0.12 + lane / 2],
        ];
        for (const [[x0, y0], [x1, y1], z] of flights) {
          const steps = Math.max(3, Math.round((y1 - y0) / 0.18));
          for (const off of [-1, 1]) {
            const w = z + (off * (lane - 0.08)) / 2;
            plate([x0, y0 - 0.06, w], [x1, y1 - 0.06, w], 0.04, 0.2);
            if (detail < 2) tube([[x0, y0 + RAIL, w], [x1, y1 + RAIL, w]], { thick: 0.04 }); // prettier-ignore
          }
          if (detail < 2)
            for (let k = 0; k < steps; k++) {
              const share = (k + 0.5) / steps,
                x = x0 + (x1 - x0) * share;
              plate([x, y0 + ((y1 - y0) * (k + 1)) / steps - 0.02, z - lane / 2 + 0.06], [x, y0 + ((y1 - y0) * (k + 1)) / steps - 0.02, z + lane / 2 - 0.06], Math.abs(x1 - x0) / steps, 0.03, { across: [1, 0, 0] }); // prettier-ignore
            }
        }
        for (const over of detail ? [RAIL] : [RAIL, RAIL / 2]) {
          tube([[-run / 2, y + over, deep - 0.05], [-half, y + over, deep - 0.05], [-half, y + over, 0.1]], { thick: 0.04 }); // prettier-ignore
          tube([[run / 2, middle + over, deep - 0.05], [half, middle + over, deep - 0.05], [half, middle + over, 0.1]], { thick: 0.04 }); // prettier-ignore
        }
      }
      if (barred && detail < 2) {
        const count = Math.round(wide / 0.3);
        for (let i = 1; i < count; i++)
          plate([-half + (2 * half * i) / count, 0.1, deep], [-half + (2 * half * i) / count, top, deep], 0.03, 0.03);
      }
      for (const x of [-half, half]) plate([x, top - 0.05, 0.1], [x, top - 0.05, deep], 0.08, 0.08);
      for (const z of [0.12, deep - POST / 2]) plate([-half, top - 0.05, z], [half, top - 0.05, z], 0.08, 0.08);
    });
    return { landings: heights.map(y => standAt(own, [-(wide / 2 + run / 2) / 2, y, deep / 2])) };
  },
);
