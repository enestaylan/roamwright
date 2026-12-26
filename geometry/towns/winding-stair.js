/**
 * A stair that winds round a post through an open room: of iron, of boards or of slabs, with a rail at its outer side. It stands by itself, so it
 * goes up through a hole in a floor, down a hatch or round a mast. (One that fills a round shaft with stone wedges: `spiralStair`,
 * `geometry/rooms/room-stairs.js`; who walks on either: `createSpiralWalk`.)
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { windingStair } from 'roamwright/geometry/towns/winding-stair.js';
 *
 * windingStair({ trim: new GeometryBuilder() }, { wide: 3, high: 5.2, metal: 0x34302e, pierced: true });
 * ```
 *
 * @level part
 * @need a spiral stair of iron or wood in the middle of a room
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { placedPart } from '../builder/placed-part.js';
import { C, TRS, box } from '../builder/primitives.js';
import { within } from '../props/craft.js';
import { bentRod, sidesFor } from '../props/turned.js';
import { uprightJoint } from './house-parts.js';

/** The stair, its post at the joint. Joints: `head`, the way off its last tread, and `solids`, its post with its treads. */
export const windingStair = placedPart(
  'windingStair',
  {
    wide: [2, 0.4, 40, 'm'], // across all of it
    high: [3, 0.2, 200, 'm'], // from floor to floor
    rise: [0.2, 0.08, 0.6, 'm'], // one step, about
    round: [14, 5, 60], // steps in a full turn
    from: [0, -7, 7, 'rad'], // the bearing of its first tread, from +x towards +z
    left: [false], // it winds the other way up
    post: [0.14, 0.02, 4, 'm'], // across its post
    above: [1, 0, 6, 'm'], // how far the post stands over the last tread
    thick: [0.05, 0.005, 0.6, 'm'], // a tread
    pierced: [false], // the treads are gratings: a frame with bars across, light through them
    rail: [0.95, 0, 2, 'm'], // how high the rail is, 0 for none
    rod: [0.03, 0.005, 0.3, 'm'], // the rail's and the balusters' iron
    metal: [0x34302e],
    vary: [0.08, 0, 1],
    stuff: ['iron'],
  },
  (into, own) => {
    const { wide, high, round, from, left, post, above, thick, pierced, rail, rod, vary, stuff, detail } = own,
      chance = mulberry32(own.seed),
      steps = Math.max(2, Math.round(high / own.rise)),
      rise = high / steps,
      way = left ? -1 : 1,
      bearing = step => from + way * (step / round) * TAU,
      outer = wide / 2,
      inner = post / 2,
      tone = () => C(own.metal, vary, chance),
      // a tread is broad at its outer end and just meets the post at the other
      broad = ((outer * TAU) / round) * 1.12;
    within(into, stuff, own, builder => {
      bentRod(builder, [[0, 0, 0], [0, high + above, 0]], { thick: post, sides: sidesFor(inner, detail) }, tone()); // prettier-ignore
      const bar = (angle, r0, r1, y, across, deep, shift, color) => {
        const middle = (r0 + r1) / 2;
        builder.add(box, color, TRS(Math.cos(angle) * middle - Math.sin(angle) * shift, y, Math.sin(angle) * middle + Math.cos(angle) * shift, r1 - r0, deep, across, -angle)); // prettier-ignore
      };
      for (let step = 1; step <= steps; step++) {
        const angle = bearing(step - 0.5),
          top = step * rise,
          color = tone(),
          waist = post * 0.9;
        if (pierced && detail < 2) {
          // two bearers and the bars between them
          for (const side of [-1, 1]) bar(angle, inner * 0.6, outer, top - thick, thick * 0.6, thick, (side * broad) / 2.2, color);
          const bars = Math.max(3, Math.round((outer - inner) / (detail ? 0.2 : 0.11)));
          for (let i = 0; i < bars; i++) {
            const r = lerp(inner + 0.05, outer - 0.02, i / (bars - 1));
            bar(angle, r - thick * 0.22, r + thick * 0.22, top - thick * 0.8, broad * 0.95, thick * 0.6, 0, color);
          }
        } else {
          // a wedge in three lengths, each as broad as the stair is there
          for (let i = 0; i < 3; i++) {
            const [r0, r1] = [lerp(inner * 0.8, outer, i / 3), lerp(inner * 0.8, outer, (i + 1) / 3)];
            bar(angle, r0, r1, top - thick, lerp(waist, broad, (i + 0.8) / 3), thick, 0, color);
          }
        }
        if (rail) {
          const [x, z] = [Math.cos(angle) * (outer - rod), Math.sin(angle) * (outer - rod)];
          bentRod(builder, [[x, top - thick, z], [x, top + rail, z]], { thick: rod * 0.8, sides: 5 }, color); // prettier-ignore
        }
      }
      if (rail) {
        const line = Array.from({ length: steps }, (_, i) => {
          const angle = bearing(i + 0.5);
          return [Math.cos(angle) * (outer - rod), (i + 1) * rise + rail, Math.sin(angle) * (outer - rod)];
        });
        bentRod(builder, line, { thick: rod * 1.5, across: [0, 1, 0], sides: 6 }, tone());
      }
    });
    const last = bearing(steps);
    return {
      head: uprightJoint(own, [Math.cos(last) * outer * 0.6, high, Math.sin(last) * outer * 0.6], { wide: broad, deep: broad }),
      solids: [uprightJoint(own, [0, 0, 0], { wide: wide * 0.92, deep: wide * 0.92, round: true })],
    };
  },
);
