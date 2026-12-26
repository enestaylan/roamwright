/**
 * A round hall for a gathering: the cone of its roof in overlapping courses with the smoke hole left open, and the tiers people sit on round its
 * floor. Each stands on its joint, the middle of the hall, and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { seatTiers, staveCone } from 'roamwright/geometry/towns/round-hall-parts.js';
 * import { post } from 'roamwright/geometry/towns/woodwork-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * seatTiers(into, { rings: [5, 7, 9, 11], rise: 0.45 }); // three tiers round a floor 10 m across
 * post(into, { ring: 24, ahead: 11, high: 6, wide: 0.6, round: true });
 * staveCone(into, { up: 6, wide: 24, hole: 2.4, pitch: 0.6 });
 * ```
 *
 * @level part
 * @need a round hall: tiers of seats about a floor, and a cone of a roof with a smoke hole
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { revolveProfile } from '../shapes/lathed-vessel.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/**
 * A conical roof of shingles or bark, laid in courses that overlap, with a face within too, and open at its crown. It stands on the eaves, its joint
 * at their height. Its joints: `eaves` and `hole`.
 */
export const staveCone = placedPart(
  'staveCone',
  {
    wide: [12, 0.5, 200, 'm'], // over its eaves
    hole: [1.4, 0, 60, 'm'], // the smoke hole across
    pitch: [0.66, 0.05, 6], // how much it rises for each metre inward
    courses: [10, 1, 200],
    lap: [0.14, 0.005, 2, 'm'], // how thick a course's edge is
    thick: [0.3, 0.02, 4, 'm'], // the roof at its eaves
    sides: [32, 5, 128],
    roof: [null],
    stuff: ['roof'],
  },
  (into, own) => {
    const { wide, hole, pitch, courses, lap, thick, sides, stuff } = own,
      wood = woodOf(into, null),
      edge = wide / 2,
      crown = hole / 2,
      step = (edge - crown) / courses,
      heightAt = r => (edge - r) * pitch,
      // within, from the crown down to the eaves, and back up over the courses
      line = [
        [crown, heightAt(crown) - thick],
        [edge, -thick],
        [edge, 0],
      ];
    for (let i = 0; i < courses; i++) {
      const r = edge - i * step;
      line.push([r, heightAt(r)], [r - lap * 0.3, heightAt(r) + lap]);
    }
    line.push([crown, heightAt(crown)], line[0]);
    inFrame(into, own, () =>
      revolveProfile(into[stuff], line, {
        segments: sides,
        staves: true,
        color: own.roof === null ? (into.house.rc ?? wood) : paint(into, own.roof),
      }),
    );
    return {
      eaves: uprightJoint(own, [0, 0, 0], { wide, deep: wide, round: true }),
      hole: uprightJoint(own, [0, heightAt(crown), 0], { wide: hole, deep: hole, round: true }),
    };
  },
);

/**
 * Tiers round a floor, each a step up and back from the one before, of boards with a lip worn pale. They have flat sides and close all round. Its
 * joints: `floor`; `tiers`, the middle of each at its height, as wide as its own middle line; and `treads`, one for each side of each tier.
 */
export const seatTiers = placedPart(
  'seatTiers',
  {
    rings: [[4, 6, 8, 10]], // metres from the middle to the edge of the floor and to the back of each tier in turn
    rise: [0.45, 0.02, 4, 'm'], // from one to the next
    sides: [32, 5, 128], // the first looks to the front, its middle on the joint's +z
    lip: [0.12, 0.01, 1, 'm'],
    wood: [null],
    worn: [0xbd9866], // its lip
    riser: [0x684936],
    vary: [0.12, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const { rings, rise, sides, lip, stuff } = own,
      chance = mulberry32(own.seed),
      step = TAU / sides,
      corner = r => r / Math.cos(step / 2), // from the middle to a corner of a side that is `r` away
      [wood, worn, riser] = [woodOf(into, own.wood), paint(into, own.worn), paint(into, own.riser)],
      treads = [],
      tiers = [];
    inFrame(into, own, () => {
      for (let i = 1; i < rings.length; i++) {
        const [inner, outer] = [rings[i - 1], rings[i]],
          up = i * rise,
          edge = corner(inner),
          mid = (inner + outer) / 2;
        revolveProfile(
          into[stuff],
          [
            [corner(outer), up],
            [edge + lip, up],
            [edge, up - 0.035],
            [edge, up - lip],
            [edge + 0.04, up - lip],
            [edge + 0.04, up - rise - 0.03],
          ],
          {
            segments: sides,
            yaw: step / 2,
            staves: true,
            color: t => shaded(t === 0 ? wood : t < 0.5 ? worn : riser, own.vary, chance),
          },
        );
        tiers.push(uprightJoint(own, [0, up, 0], { wide: mid * 2, deep: mid * 2, round: true }));
        for (let side = 0; side < sides; side++) {
          const a = side * step;
          treads.push(
            uprightJoint(
              own,
              [Math.sin(a) * mid, up, Math.cos(a) * mid],
              { wide: 2 * outer * Math.tan(step / 2), deep: outer - inner + 0.002 },
              a,
            ),
          );
        }
      }
    });
    return { floor: uprightJoint(own, [0, 0, 0], { wide: rings[0] * 2, deep: rings[0] * 2, round: true }), tiers, treads };
  },
);
