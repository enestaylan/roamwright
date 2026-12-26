/**
 * What hangs and opens at the head of a tower: a bell in its yoke, a hatch over the head of a stair. Each is built into a house's site
 * (`houseKit.site`), among the posts, beams and roofs of the parts beside this one. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { floorHatch, hungBell } from 'roamwright/geometry/towns/belfry-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { mouth } = hungBell(into, { up: 3.2, wide: 1.1 }); // 3.2 m is the underside of the beam it hangs from
 * floorHatch(into, { aside: 1.5, wide: 1, open: 1 }); // its leaf thrown right back
 * ```
 *
 * @level part
 * @need a bell in a belfry, a gate or a ship's waist; a hatch or a trapdoor in a floor
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { turned } from '../props/turned.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';

// A bell from its lip to its crown: `[radius, height, brightness]`, shares of half its breadth and of its height.
const BELL = [
  [1, 0, 0.9],
  [1, 0.045, 0.95],
  [0.93, 0.1, 1],
  [0.76, 0.3, 1.05],
  [0.63, 0.56, 1],
  [0.57, 0.8, 0.94],
  [0.47, 0.93, 0.9],
  [0.2, 1, 0.86],
];

/**
 * A bell hung mouth down from a yoke of timber, with its clapper. The joint is under the beam it hangs from. Its joints: `mouth`, the middle of
 * its lip, and `swing`, the yoke, about whose x it swings.
 */
export const hungBell = placedPart(
  'hungBell',
  {
    wide: [1, 0.05, 20, 'm'], // its mouth
    high: [null, 0.05, 20, 'm'], // null, as such a bell is cast: nine tenths of its breadth
    yoke: [0.95, 0, 40, 'm'], // how long, 0 for none
    beam: [0.26, 0.02, 4, 'm'], // how thick that is
    sides: [20, 6, 64],
    bronze: [0x5c6b52],
    lip: [0x7d6a44], // where the clapper keeps it bright
    wood: [null],
    iron: [0x3a3632],
    stuff: ['trim'],
  },
  (into, own) => {
    const { wide, yoke, beam, sides } = own,
      high = own.high ?? wide * 0.9,
      half = wide / 2,
      hangs = yoke ? beam : 0,
      foot = -hangs - 0.06 - high,
      builder = into[own.stuff],
      bronze = paint(into, own.bronze),
      iron = paint(into, own.iron),
      profile = BELL.map(([radius, up, bright]) => [radius * half, foot + up * high, bright]);
    inFrame(into, own, () => {
      if (yoke) into.wood.box(0, -beam, 0, yoke, beam, beam * 1.1, woodOf(into, own.wood));
      for (const side of [-1, 1]) builder.box(side * wide * 0.09, -hangs - 0.07, 0, wide * 0.05, hangs + 0.07, beam * 1.16, iron); // its straps
      turned(builder, profile, { sides }, bronze);
      // the lip, and the inside, seen from the floor under it
      turned(builder, [[half * 1.012, foot + high * 0.05], [half * 1.012, foot], [half * 0.86, foot + 0.005]], { sides }, paint(into, own.lip)); // prettier-ignore
      const within = profile.map(([radius, y, bright]) => [Math.max(0, radius - half * 0.14), y, bright * 0.45]);
      turned(builder, [...within].reverse(), { sides }, dim(bronze, 0.6));
      builder.box(0, foot + high * 0.05, 0, wide * 0.05, high * 0.85, wide * 0.05, iron);
      builder.add(into.shapes.sph, iron, TRS(0, foot + high * 0.05, 0, wide * 0.17, wide * 0.19, wide * 0.17));
    });
    return { mouth: uprightJoint(own, [0, foot, 0], { wide, deep: wide }), swing: uprightJoint(own, [0, -hangs / 2, 0], { wide: yoke }) };
  },
);

/** A hatch in a floor: the dark of what is under it in a frame of boards, and its leaf on the hinges at its left, shut or thrown back. */
export const floorHatch = placedPart(
  'floorHatch',
  {
    wide: [1.1, 0.2, 40, 'm'],
    deep: [null, 0.2, 40, 'm'], // null, as `wide`
    frame: [0.1, 0.01, 2, 'm'],
    stands: [0.05, 0.005, 2, 'm'], // how high its frame stands over the floor
    boards: [4, 1, 60], // of its leaf
    thick: [0.06, 0.005, 1, 'm'],
    open: [1, 0, 1], // how far its leaf is thrown back; 1, flat on the floor
    dark: [0x0c0a08],
    wood: [null],
    iron: [0x1a1816],
  },
  (into, own) => {
    const { wide, frame, stands, boards, thick, open } = own,
      deep = own.deep ?? wide,
      wood = woodOf(into, own.wood),
      iron = paint(into, own.iron),
      leaf = wide - 0.02;
    inFrame(into, own, () => {
      into.wood.box(0, 0.004, 0, wide, 0.012, deep, paint(into, own.dark));
      for (const side of [-1, 1]) {
        into.wood.box((side * (wide + frame)) / 2, 0, 0, frame, stands, deep + 2 * frame, wood);
        into.wood.box(0, 0, (side * (deep + frame)) / 2, wide, stands, frame, wood);
      }
    });
    // the leaf turns about the hinges: at 0 it lies over the hole, at 1 on the floor beside it
    const hinge = uprightJoint(own, [-wide / 2 - (open ? frame : 0), stands, 0]);
    hinge.at.multiply(TRS(0, 0, 0, 1, 1, 1, 0, 0, open * Math.PI));
    inFrame(into, hinge, () => {
      const under = open > 0.5 ? stands - thick : 0; // thrown back, it lies on the floor and no longer on its frame
      for (let i = 0; i < boards; i++) {
        const z = ((i + 0.5) / boards - 0.5) * deep;
        into.wood.box(leaf / 2, under, z, leaf, thick, deep / boards - 0.012, dim(wood, 0.8 + 0.08 * (i % 3)));
      }
      for (const side of [-1, 1]) into.trim.box(leaf * 0.42, under - 0.012, side * deep * 0.32, leaf * 0.84, thick + 0.024, 0.05, iron);
    });
    return { edge: uprightJoint(own, [wide / 2, stands, 0], { wide: deep }) };
  },
);
