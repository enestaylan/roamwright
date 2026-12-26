/**
 * An open stair of metal or wood that winds round a newel in the middle of a room or up the inside of a tower, seen through from every side: treads fanned
 * round the newel, a post at the outer end of each and a rail that climbs with them. A stair of stone that fills its shaft is `spiralStair` of a room
 * (geometry/rooms/room-stairs.js).
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { windingStair } from 'roamwright/geometry/towns/winding-stair.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * windingStair(into, { up: 0.1, high: 13, turns: 3.6, metal: 0xad8f6f }); // it hangs from the vault, its foot off the floor
 * windingStair(into, { wide: 3, high: 5.6, turns: 1.7, pierced: true, above: 1.2, metal: 0x34302e }); // of iron gratings, up through a floor
 * ```
 *
 * @level part
 * @need a skeletal spiral stair of bronze or iron, or a narrow winding stair of planks
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, createUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** The stair, its newel's foot at the joint. It climbs anticlockwise as one sees it from above, from its right-hand side. Joints: `top`, and, if it is `solid`, `solids`: what stops a visitor. */
export const windingStair = placedPart(
  'windingStair',
  {
    high: [4, 0.2, 200, 'm'],
    wide: [2.6, 0.4, 40, 'm'], // from rail to rail
    turns: [1.5, 0.05, 60],
    steps: [18, 4, 80], // in one turn
    from: [0, -7, 7, 'rad'], // where the lowest tread lies
    newel: [0.24, 0.02, 4, 'm'],
    above: [0, 0, 6, 'm'], // how far the newel stands over the top, as a post to hold where the stair comes up through a floor
    tread: [0.34, 0.03, 4, 'm'], // how broad one is
    thick: [0.04, 0.004, 1, 'm'],
    pierced: [false], // the treads are gratings: two bearers with bars across, light through them; from afar they are whole
    solid: [false], // nobody walks through it
    rail: [1, 0, 4, 'm'], // how high, 0 for none
    post: [0.03, 0.004, 1, 'm'],
    metal: [0xad8f6f],
    treadColor: [null], // null, the metal's
    vary: [0.1, 0, 1],
    stuff: ['trim'],
  },
  (into, own) => {
    const { high, wide, turns, from, newel, above, tread, thick, pierced, rail, post, vary, detail } = own,
      builder = into[own.stuff],
      chance = mulberry32(own.seed),
      metal = paint(into, own.metal),
      step = own.treadColor === null ? metal : paint(into, own.treadColor),
      count = Math.max(1, Math.round(turns * own.steps)),
      half = wide / 2,
      long = half - newel / 2 + 0.02,
      apart = (TAU / own.steps) * half,
      bars = Math.max(3, Math.round(long / (detail ? 0.2 : 0.11)));
    inFrame(into, own, () => {
      const { cyl16 } = into.shapes ?? createUnitShapes(); // a bare table of builders has none of its own
      builder.add(cyl16, metal, TRS(0, 0, 0, newel, high + above, newel));
      for (let i = 0; i < count; i++) {
        const angle = from + (i / own.steps) * TAU,
          y = (i * high) / count,
          [x, z] = [Math.cos(angle), Math.sin(angle)],
          middle = half - long / 2;
        const color = shaded(step, vary, chance);
        if (pierced && detail < 2) {
          for (const side of [-0.45 * tread, 0.45 * tread])
            builder.box(x * middle - z * side, y, z * middle + x * side, long, thick, thick * 0.6, color, -angle);
          for (let bar = 0; bar < bars; bar++) {
            const r = half - (long * (bar + 0.5)) / bars;
            builder.box(x * r, y + thick * 0.2, z * r, thick * 0.45, thick * 0.6, tread * 0.95, color, -angle);
          }
        } else builder.box(x * middle, y, z * middle, long, thick, tread, color, -angle);
        if (!rail) continue;
        builder.box(x * half, y, z * half, post, rail, post, metal, -angle);
        // the rail climbs from this post to the next
        builder.box(
          x * half,
          y + rail,
          z * half,
          post * 1.7,
          post * 1.35,
          Math.hypot(apart, high / count) + post,
          metal,
          -angle,
          -Math.atan2(high / count, apart),
        );
      }
    });
    const round = { wide, deep: wide, round: true };
    return { top: uprightJoint(own, [0, high, 0], round), ...(own.solid && { solids: [uprightJoint(own, [0, 0, 0], round)] }) };
  },
);
