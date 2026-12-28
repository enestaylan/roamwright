/**
 * A steel beam that carries seats side by side, on feet that leave the floor free to sweep: waiting rooms, stations, the rows of a stand.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { seatBeam } from 'roamwright/geometry/props/beam-seats.js';
 * import { shellSeat } from 'roamwright/geometry/props/tube-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { seats } = seatBeam(into, { count: 4, tables: [3] }); // the last place is kept for a small table
 * for (const { at } of seats) shellSeat(into, { at, shell: 0x2f6d8f });
 * ```
 *
 * @level part
 * @need seats side by side on one beam, for a waiting room or a station
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';

/**
 * The beam on its feet, with a bracket under each place. Joints: `seats`, the places that are sat on, `tables`, those that are not, and `ends`.
 */
export const seatBeam = definePart(
  'seatBeam',
  {
    count: [3, 1, 40],
    apart: [0.56, 0.3, 2, 'm'], // from the middle of one place to the next
    high: [0.44, 0.15, 1.2, 'm'], // to the seats' underside
    tables: [[]], // which places, from 0 at -x, have a small table in a seat's stead
    beam: [0.07, 0.02, 0.3, 'm'],
    reach: [0.46, 0.1, 1.5, 'm'], // of a foot, from front to back; 0.1 where the beam is fixed to a riser
    every: [3, 1, 12], // a foot under every so many places at the most
    wall: [false], // carried by the wall behind it, with no feet
    color: [0x2e3033],
  },
  (into, own) => {
    const { count, apart, high, tables, beam, reach, every, wall, color, detail } = own,
      half = (count * apart) / 2,
      y = high - 0.05 - beam / 2,
      feet = wall ? 0 : Math.max(2, Math.ceil(count / every) + 1),
      ease = detail ? 0 : 0.004,
      places = Array.from({ length: count }, (_, i) => (i + 0.5) * apart - half);
    within(into, 'iron', own, builder => {
      const steel = C(color),
        bar = (from, to, wide, thick, across) => timber(builder, from, to, { wide, thick, across, ease, step: Infinity }, steel);
      bar([-half + 0.06, y, 0], [half - 0.06, y, 0], beam, beam);
      for (let i = 0; i < feet; i++) {
        const x = (i / (feet - 1) - 0.5) * (half * 2 - apart * 0.9);
        bar([x, 0.03, 0], [x, y - beam / 2, 0], 0.05, 0.05);
        bar([x, 0.015, -reach / 2], [x, 0.015, reach / 2], 0.06, 0.03, [1, 0, 0]);
      }
      for (const x of places) {
        bar([x, y + beam / 2, 0], [x, high - 0.012, 0], 0.05, 0.05);
        if (detail < 2) bar([x, high - 0.006, -0.13], [x, high - 0.006, 0.13], 0.22, 0.012, [1, 0, 0]);
        if (wall) bar([x, y, -beam / 2], [x, y, -reach / 2], 0.05, 0.05, [1, 0, 0]);
      }
    });
    const at = i => standAt(own, [places[i], high, 0], apart * 0.9, 0.46),
      isTable = i => tables.includes(i);
    return {
      seats: places.flatMap((_, i) => (isTable(i) ? [] : [at(i)])),
      tables: places.flatMap((_, i) => (isTable(i) ? [at(i)] : [])),
      ends: [-half, half].map(x => standAt(own, [x, y, 0])),
    };
  },
);
