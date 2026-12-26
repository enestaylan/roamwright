/**
 * One slope of thatch over a porch, a lean-to or a market's shade, laid as it is by hand: in courses from the eave up, each lapping the one
 * under it, bundle beside bundle and no two of a length, so that its eave hangs ragged. It is seen from below too.
 *
 * ```js
 * import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
 * import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
 * import { thatchSlope } from 'roamwright/geometry/towns/thatch-slope.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * thatchSlope(into, { up: 2.6, wide: 12, deep: 4.5, rise: 0.8 }); // its low side to the front
 * ```
 *
 * @level part
 * @need a lean-to or a porch roofed with thatch, reeds or palm leaves
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** The slope, low at the front, the middle of its lower edge's height at its joint. Its joints: `top`, its middle; `eave`, the middle of its low edge. */
export const thatchSlope = placedPart(
  'thatchSlope',
  {
    wide: [6, 0.3, 200, 'm'], // along the eave
    deep: [3, 0.3, 60, 'm'], // from the eave to its back, seen from above
    rise: [0.7, 0, 30, 'm'], // how much higher its back is
    thick: [0.14, 0.02, 2, 'm'],
    courses: [4, 1, 60], // from the eave to the back
    bundle: [0.62, 0.05, 6, 'm'], // how broad a bundle is laid
    hangs: [0.3, 0, 4, 'm'], // how far the eave's bundles bend down over the edge
    ragged: [0.5, 0, 1], // how unlike each other in length they are
    straw: [0x9a8a58],
    vary: [0.12, 0, 1],
    poles: [3, 0, 40], // laths under it along its width
    wood: [null], // the laths'
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, deep, rise, thick, ragged, hangs, vary } = own,
      chance = mulberry32(own.seed),
      fine = own.detail ?? 0,
      courses = fine === 2 ? 1 : own.courses,
      across = fine === 2 ? 1 : Math.max(1, Math.round(wide / own.bundle / (fine ? 2 : 1))),
      straw = paint(into, own.straw),
      lath = woodOf(into, own.wood),
      slope = Math.hypot(deep, rise),
      tilt = Math.atan2(rise, deep),
      builder = into[own.stuff],
      { box } = into.shapes,
      at = share => [lerp(0, rise, share), lerp(deep / 2, -deep / 2, share)]; // the height and the place ahead of a share of the way up
    inFrame(into, own, () => {
      for (let k = 0; k < own.poles; k++) {
        const [y, z] = at((k + 0.5) / own.poles);
        builder.add(box, lath, TRS(0, y - 0.06, z, wide, 0.06, 0.06, 0, tilt));
      }
      for (let course = 0; course < courses; course++)
        for (let i = 0; i < across; i++) {
          const long = (slope / courses) * (1.3 + (chance() - 0.5) * 0.4 * ragged), // each laps the course under it by a third
            [y, z] = at((course + 0.5) / courses),
            x = ((i + 0.5) / across - 0.5) * wide,
            broad = (wide / across) * 1.04,
            tone = shaded(straw, vary, chance);
          builder.add(box, tone, TRS(x, y + thick * (0.1 + 0.25 * chance() * ragged), z, broad, thick, long, 0, tilt + 0.02));
          if (course || !hangs || fine === 2) continue;
          const drop = hangs * (1 + (chance() - 0.5) * ragged);
          builder.add(
            box,
            shaded(straw, vary, chance),
            TRS(x, y - rise / courses / 2 - drop, deep / 2 + 0.05, broad, drop + thick, 0.05, 0, -0.16),
          );
        }
    });
    const [y, z] = at(0.5);
    return { top: uprightJoint(own, [0, y + thick, z], { wide, deep }), eave: uprightJoint(own, [0, 0, deep / 2], { wide }) };
  },
);
