/**
 * A skin for water or wine, lying where it was put down: the hide of a small beast sewn along its sides, a neck of horn with its stopper, and the
 * cord it is carried by. The one a figure holds upright in its hand is `buildWaterskin` in `geometry/props/scene-props.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { waterskin } from 'roamwright/geometry/props/waterskin-part.js';
 *
 * const { neck } = waterskin(new GeometryBuilder(), { long: 0.6, full: 0.4, hide: 0x4a3626 });
 * ```
 *
 * @level part
 * @need a waterskin or a wineskin lying in a camp, in a boat or on a saddle, full or empty
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { curveThrough } from './forged-blade.js';
import { ringed } from './limb.js';
import { bentRod } from './turned.js';

const SHAPE = [
  [0, 0.05],
  [0.03, 0.42],
  [0.12, 0.74],
  [0.3, 0.97],
  [0.5, 1],
  [0.7, 0.86],
  [0.86, 0.5],
  [0.95, 0.24],
  [1, 0.17],
]; // along it from its end to its neck, and how broad it is there

/** The skin on its side, its end behind the joint and its neck before it. Joint: `neck`, at the stopper. */
export const waterskin = definePart(
  'waterskin',
  {
    long: [0.5, 0.08, 4, 'm'], // without its neck
    wide: [0.3, 0.04, 3, 'm'],
    full: [0.7, 0, 1], // from an empty hide to one that is drum tight
    cord: [0.011, 0, 0.2, 'm'], // what it is carried by, how thick; 0 for none
    hide: [0x6a4a2e],
    seam: [0x3e2a1a],
    horn: [0xb8a888],
    stopper: [0x5a3e24],
  },
  (into, own) => {
    const { long, wide, full, cord, detail, seed } = own,
      around = detail ? 10 : 20,
      starts = mulberry32(seed)() * TAU,
      high = wide * (0.18 + 0.5 * full),
      neck = long * 0.5,
      rise = high * 0.45, // where the neck comes out of it
      ring = ([share, broad]) =>
        Array.from({ length: around }, (_, i) => {
          const a = (i / around) * TAU,
            [up, across] = [Math.sin(a), Math.cos(a)],
            slack = 1 + 0.05 * (1 - full) * Math.sin(share * 11 + starts + 2 * a),
            lift = rise * share ** 3 * 0.75, // it sags away from its neck
            flat = up < 0 ? -(Math.abs(up) ** 0.55) : up; // and lies broad on the ground
          return [
            (across * wide * broad * slack) / 2,
            lift + (high * broad * slack * (1 + flat)) / 2,
            (share - 0.5) * long,
            0.82 + 0.2 * up - (Math.abs(up) < 0.05 ? 0.3 : 0),
          ];
        }),
      tube = (builder, rows, tone) =>
        ringed(
          builder,
          rows.map(([z, r]) =>
            Array.from({ length: detail ? 6 : 10 }, (_, i) => {
              const a = (i / (detail ? 6 : 10)) * TAU;
              return [Math.cos(a) * r, rise * 0.75 + wide * 0.09 + Math.sin(a) * r, z, 1];
            }),
          ),
          C(tone),
        );
    within(into, 'cloth', own, builder => {
      ringed(builder, SHAPE.map(ring), C(own.hide));
      const bore = wide * 0.062;
      tube(builder, [[neck - 0.02 * long, 0.001], [neck - 0.02 * long, bore * 1.5], [neck + 0.03 * long, bore * 1.5], [neck + 0.03 * long, bore], [neck + 0.1 * long, bore * 1.1], [neck + 0.1 * long, 0.001]], own.horn); // prettier-ignore
      tube(builder, [[neck + 0.09 * long, 0.001], [neck + 0.09 * long, bore * 0.8], [neck + 0.14 * long, bore * 0.95], [neck + 0.14 * long, 0.001]], own.stopper); // prettier-ignore
      if (cord && detail < 2)
        bentRod(
          builder,
          curveThrough(
            [
              [0, rise * 0.75 + wide * 0.15, neck - 0.01 * long],
              [wide * 0.34, cord, neck * 0.98],
              [wide * 0.72, cord / 2, neck * 0.45],
              [wide * 0.66, cord / 2, -neck * 0.5],
              [wide * 0.2, cord, -neck * 1.1],
              [0, high * 0.2, -neck * 0.97],
            ],
            detail ? 2 : 5,
          ),
          { thick: cord, wide: cord, across: [0, 1, 0], sides: detail ? 3 : 6 },
          C(own.seam),
        );
    });
    return { neck: jointAt(own, neck + 0.14 * long) };
  },
);
