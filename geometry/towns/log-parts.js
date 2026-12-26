/**
 * What is laid up of round logs and branches: the walls of a cabin, crossed at their corners, with an opening cut through them, and the beams over it;
 * and a walk of branches side by side over mud. Both are parts of a recipe. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { branchWalk, logWalls } from 'roamwright/geometry/towns/log-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * logWalls(into, { wide: 6, deep: 9, high: 3, door: 1.9, doorHigh: 2.1, round: 1, beams: 9 });
 * branchWalk(into, { ahead: 4.6, long: 9.5, onGround: true });
 * ```
 *
 * @level part
 * @need a cabin, a store or a shrine of logs or driftwood, and a walk of branches laid over mud
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { limb } from '../props/limb.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf } from './stonework-parts.js';

// A log or a branch from one place to another, a little bent, in its own tone.
function log(into, stuff, from, to, { thick, tip, bent, color, sides }, chance) {
  const middle = from.map((value, k) => (value + to[k]) / 2 + (chance() - 0.5) * bent);
  limb(into[stuff], [from, middle, to], { thick, tip, sides, chance }, color);
}

/** Four walls of logs, the opening in the front one. Its joints: `top`, on its beams; `door`, the middle of its sill, as wide and high as it is. */
export const logWalls = placedPart(
  'logWalls',
  {
    wide: [5, 0.5, 60, 'm'], // from the middle of one wall to the other's
    deep: [6, 0.5, 60, 'm'],
    high: [2.8, 0.3, 20, 'm'],
    thick: [0.28, 0.03, 2, 'm'],
    past: [0.35, 0, 5, 'm'], // how far their ends stand out beyond the corners
    uneven: [0.12, 0, 1], // how much thinner or longer one may be
    door: [1, 0, 30, 'm'], // how broad the opening is, 0 for none
    doorHigh: [1.95, 0, 20, 'm'],
    round: [0, 0, 1], // how far its head is rounded: 0 square, 1 a half moon
    beams: [0, 0, 100], // over it, from wall to wall
    beamsOut: [0.25, 0, 5, 'm'], // how far they stand out
    wood: [null],
    vary: [0.18, 0, 1],
    stuff: ['wood'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, thick, past, uneven, door, doorHigh, round, beams, beamsOut, vary, stuff } = own,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      courses = Math.max(1, Math.round(high / (thick * 0.92))),
      step = high / courses,
      sides = own.detail ? 5 : 8,
      one = () => ({
        thick: thick * (1 + (chance() - 0.5) * 2 * uneven),
        tip: 0.86,
        bent: thick * uneven,
        color: shaded(wood, vary, chance),
        sides,
      }),
      over = () => past * (1 + (chance() - 0.5) * 6 * uneven),
      // half the opening at a height
      open = y => (y >= doorHigh || !door ? 0 : (door / 2) * (1 - round + round * Math.sqrt(1 - (y / doorHigh) ** 2)));
    inFrame(into, own, () => {
      for (let i = 0; i < courses; i++) {
        const y = (i + 0.5) * step,
          crossed = y + step / 2, // the logs of the other two walls lie half a course higher, in their notches
          turnabout = i % 2 ? 1 : -1; // each course has its butts the other way
        for (const side of [-1, 1]) {
          const x = (side * wide) / 2,
            z = turnabout * side * (deep / 2);
          log(into, stuff, [x, y, -z - Math.sign(z) * over()], [x, y, z + Math.sign(z) * over()], one(), chance);
        }
        const x = turnabout * (wide / 2 + over());
        if (i < courses - 1 || !beams) {
          log(into, stuff, [-x, crossed, -deep / 2], [x, crossed, -deep / 2], one(), chance);
          const gap = open(crossed - thick / 2);
          if (gap < 0.05) log(into, stuff, [-x, crossed, deep / 2], [x, crossed, deep / 2], one(), chance);
          else
            for (const side of [-1, 1])
              log(into, stuff, [side * (wide / 2 + over()), crossed, deep / 2], [side * gap, crossed, deep / 2], one(), chance);
        }
      }
      for (let i = 0; i < beams; i++) {
        const z = (beams > 1 ? i / (beams - 1) - 0.5 : 0) * (deep + thick * 0.6),
          out = (i % 2 ? 1 : -1) * (wide / 2 + beamsOut * (0.7 + 0.6 * chance()));
        log(into, stuff, [-out, high + thick * 0.4, z], [out, high + thick * 0.4, z], one(), chance);
      }
    });
    return {
      top: uprightJoint(own, [0, high + (beams ? thick * 0.85 : 0), 0], { wide, deep }),
      door: uprightJoint(own, [0, 0, deep / 2], { wide: door, deep: doorHigh }),
      solids: solidsOf(own, wide + thick, deep + thick),
    };
  },
);

/** Branches laid side by side across a way that runs along z from the joint, each on the ground under it. No joints. */
export const branchWalk = placedPart(
  'branchWalk',
  {
    long: [9.5, 0.2, 400, 'm'],
    wide: [2.1, 0.2, 30, 'm'],
    every: [0.2, 0.02, 5, 'm'], // from one to the next
    thick: [0.11, 0.01, 1, 'm'],
    uneven: [0.14, 0, 1], // how far one strays from its place, its length and its thickness, a share of them
    sunk: [0.3, 0, 1], // the share of each that is in the mud
    wood: [null],
    vary: [0.22, 0, 1],
    stuff: ['wood'],
  },
  (into, own) => {
    const { long, wide, every, thick, uneven, sunk, vary, stuff } = own,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      under = groundUnder(into, own),
      many = Math.max(1, Math.round(long / every)),
      off = share => (chance() - 0.5) * 2 * uneven * share;
    inFrame(into, own, () => {
      for (let i = 0; i < many; i++) {
        const girth = thick * (1 + off(2)),
          half = (wide / 2) * (i % 2 ? 1 : -1),
          z = (i + 0.5) * every,
          place = x => [x, under(x, z) + girth * (0.5 - sunk), z + off(every * 1.5)],
          color = shaded(wood, vary, chance);
        log(into, stuff, place(-half * (1 + off(1))), place(half * (1 + off(1))), { thick: girth, tip: 0.6, bent: girth * 0.4, color, sides: own.detail ? 4 : 6 }, chance); // prettier-ignore
      }
    });
    return {};
  },
);
