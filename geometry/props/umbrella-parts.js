/**
 * Umbrellas rolled up, and what they stand in by a door.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { rolledUmbrella, umbrellaTub } from 'roamwright/geometry/props/umbrella-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { places } = umbrellaTub(into, { wide: 0.3 });
 * rolledUmbrella(into, { at: places[0].at, lean: 0.12, cloth: 0x7a2430 });
 * rolledUmbrella(into, { long: 0.62, handle: 'knob' }); // a lady's
 * ```
 *
 * @level part
 * @need umbrellas in a stand by a door on a day of rain
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, standing, within } from './craft.js';
import { bentRod, turnedAt } from './turned.js';

const HANDLES = ['crook', 'knob'],
  CROOK = 0.045; // metres, the radius of a handle's bow

/** One rolled up, its point at the joint. Joint: `handle`. */
export const rolledUmbrella = definePart(
  'rolledUmbrella',
  {
    long: [0.86, 0.3, 1.4, 'm'],
    thick: [0.055, 0.02, 0.2, 'm'], // of its cloth where that is fullest
    lean: [0, 0, 1, 'radians'],
    handle: ['crook'], // or 'knob'
    cloth: [0x22262c], // a colour, or a list of which its seed takes one
    wood: [0x5a3820],
    there: [1, 0, 1], // the chance that it stands there at all
  },
  (into, own) => {
    const { long, thick, lean, handle, cloth, wood, there, detail, seed } = own;
    if (!HANDLES.includes(handle)) throw new Error(`An umbrella has no handle "${handle}". It is ${HANDLES.join(' or ')}.`);
    const chance = mulberry32(seed * 13 + 7),
      hue = C([cloth].flat()[Math.floor(chance() * [cloth].flat().length)]),
      frame = standing(0, 0, 0, chance() * TAU, lean),
      top = long - CROOK * 1.4,
      along = (x, y) => {
        const { elements: m } = frame;
        return [m[0] * x + m[4] * y, m[1] * x + m[5] * y, m[2] * x + m[6] * y];
      };
    if (chance() < there) {
      within(
        into,
        'cloth',
        own,
        builder =>
        turnedAt(builder, frame, [[0.004, 0.05], [thick * 0.22, 0.07], [thick * 0.42, long * 0.35], [thick * 0.5, long * 0.62], [thick * 0.34, long * 0.66], [thick * 0.42, long * 0.7], [thick * 0.12, long * 0.78]], { sides: detail ? 5 : 8 }, hue), // prettier-ignore
      );
      within(into, 'wood', own, builder => {
        const rod = (points, round) => bentRod(builder, points, { thick: round, sides: detail ? 4 : 6 }, C(wood));
        rod([along(0, 0), along(0, top)], 0.011);
        if (detail < 2 && handle === 'crook')
          rod(Array.from({ length: 6 }, (_, i) => along(CROOK - CROOK * Math.cos((i / 5) * Math.PI), top + CROOK * Math.sin((i / 5) * Math.PI))), 0.018); // prettier-ignore
        else if (detail < 2) turnedAt(builder, frame, [[0.004, top - 0.02], [0.017, top], [0.019, top + 0.03], [0.004, top + 0.045]], { sides: 7 }, C(wood)); // prettier-ignore
      });
    }
    return { handle: standAt(own, along(0, top)) };
  },
);

/** A tub of sheet metal to stand them in, open at its top, with a rim. Joints: `places`, on its floor, one behind another round it. */
export const umbrellaTub = definePart(
  'umbrellaTub',
  {
    wide: [0.27, 0.1, 1, 'm'],
    high: [0.5, 0.15, 1.2, 'm'],
    many: [5, 1, 24], // how many places it has
    of: ['iron'],
    color: [0x5c6266],
  },
  (into, own) => {
    const { wide, high, many, of, color, detail } = own,
      half = wide / 2,
      wall = 0.004;
    within(
      into,
      of,
      own,
      builder =>
      turnedAt(builder, [0, 0, 0], [[0, 0.004], [half * 0.94, 0.004], [half * 0.94, 0.02], [half, 0.03], [half, high], [half + 0.008, high], [half + 0.008, high + 0.012], [half - wall, high + 0.012], [half - wall, 0.03], [0, 0.03]], { sides: [20, 10, 6][detail] }, C(color)), // prettier-ignore
    );
    return {
      places: Array.from({ length: many }, (_, i) =>
        standAt(own, [Math.sin((i / many) * TAU) * half * 0.5, 0.032, Math.cos((i / many) * TAU) * half * 0.5]),
      ),
    };
  },
);
