/**
 * What lies in a timber yard and on a building slip: logs stacked on bearers, sorted by length, and the blocks and shores that hold a hull upright
 * while it is planked. Each stands on its joint and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { hullCradle, logStack } from 'roamwright/geometry/towns/timber-yard-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * logStack(into, { long: 12, count: 5, courses: 2 });
 * hullCradle(into, { ahead: 9, long: 14, wide: 4 }); // for a hull 14 m long that lies along x
 * ```
 *
 * @level part
 * @need a stack of logs, or the blocks and shores under a ship on the slip
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

const NESTED = Math.sqrt(3) / 2; // how far up the next course lies, of a log's thickness: in the hollows of the one below

/** Logs along x, `count` in the lowest course and one fewer in each above it, on two bearers. Its joint: `top`. */
export const logStack = placedPart(
  'logStack',
  {
    long: [12, 0.5, 80, 'm'],
    uneven: [1, 0, 20, 'm'], // how much longer one may be than the next, and how far it may stand out at an end
    thick: [0.46, 0.03, 4, 'm'],
    count: [6, 1, 100],
    courses: [2, 1, 40],
    bearer: [0.42, 0, 4, 'm'], // how broad each is, 0 for none
    lifts: [0.74, 0, 8, 'm'], // how high they are
    apart: [0.55, 0, 1], // from one bearer to the other, a share of the logs' length
    bark: [0x927457],
    vary: [0.12, 0, 1],
    burnt: [0, 0, 1], // the share of them that a fire has charred at their front end
    char: [0x403831],
    wood: [null], // the bearers'
    stuff: ['wood'],
    solid: [true],
  },
  (into, own) => {
    const { long, uneven, thick, count, courses, bearer, lifts, stuff } = own,
      chance = mulberry32(own.seed),
      wide = count * thick,
      bark = paint(into, own.bark),
      char = paint(into, own.char),
      timber = woodOf(into, own.wood),
      foot = bearer ? lifts : 0,
      rows = Math.min(count, courses);
    inFrame(into, own, () => {
      if (bearer) for (const side of [-1, 1]) into[stuff].box((side * long * own.apart) / 2, 0, 0, bearer, lifts, wide + bearer, timber);
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < count - row; i++) {
          const each = long + uneven * chance(),
            from = (long - each) / 2 + (chance() - 0.5) * uneven - long / 2;
          const lay = (start, reach, across, color) =>
            into[stuff].add(
              into.shapes.cyl,
              color,
              TRS(
                start,
                foot + thick * (0.5 + row * NESTED),
                (i - (count - row - 1) / 2) * thick,
                across,
                reach,
                across,
                0,
                0,
                -Math.PI / 2,
              ),
            );
          lay(from, each, thick * 0.98, shaded(bark, own.vary, chance));
          if (own.burnt && chance() < own.burnt) {
            const reach = Math.min(each, 0.24 + 1.7 * chance());
            lay(from + each - reach, reach + 0.01, thick * 1.03, shaded(char, 0.32, chance)); // a little out of the bark it has eaten
          }
        }
    });
    const high = foot + thick * (1 + (rows - 1) * NESTED);
    return {
      top: uprightJoint(own, [0, high, 0], { wide: long, deep: (count - rows + 1) * thick }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: long, deep: wide })] : [],
    };
  },
);

/** The stocks a hull stands in, along x: blocks under her keel, and on each a pair of shores that lean in on her sides, closer to her ends. Its joint: `top`. */
export const hullCradle = placedPart(
  'hullCradle',
  {
    long: [14, 1, 200, 'm'],
    count: [8, 2, 200], // blocks under her
    wide: [4.2, 0.4, 60, 'm'], // from shore to shore amidships, at their foot
    ends: [0.63, 0, 1], // and at her ends, a share of that
    block: [0.42, 0.05, 4, 'm'], // how broad one is
    high: [0.46, 0.05, 6, 'm'],
    past: [0.9, 0, 10, 'm'], // how far a block reaches past the shores
    shore: [1.85, 0.2, 40, 'm'], // how long a shore is, 0.3 m thick and leaning
    thick: [0.3, 0.02, 3, 'm'],
    leans: [0.41, 0, 1.4, 'rad'],
    wood: [null],
    vary: [0.08, 0, 1],
    stuff: ['wood'],
  },
  (into, own) => {
    const { long, count, wide, ends, block, high, past, shore, thick, leans, stuff } = own,
      wood = woodOf(into, own.wood),
      chance = mulberry32(own.seed);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const along = i / (count - 1) - 0.5,
          x = along * long,
          half = (wide / 2) * (1 - (1 - ends) * Math.abs(along) * 2);
        into[stuff].box(x, 0, 0, block, high, wide + past * 2, shaded(wood, own.vary, chance));
        for (const side of [-1, 1])
          into[stuff].box(x, high - 0.01, side * half, thick * 0.95, shore, thick, shaded(wood, own.vary, chance), 0, side * leans);
      }
    });
    return { top: uprightJoint(own, [0, high, 0], { wide: long, deep: wide }) };
  },
);
