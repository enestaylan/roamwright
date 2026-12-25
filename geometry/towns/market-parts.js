/**
 * A poor trader's pitch, as parts of a recipe: a board on trestles, and the odds and ends laid out on it. The better stalls, with their awnings,
 * are the kind `stall` (geometry/props/street-kinds.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { oddWares, trestleBoard } from 'roamwright/geometry/towns/market-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { top } = trestleBoard(into, { wide: 2.6, deep: 1.1 });
 * oddWares(into, { at: top.at, wide: 2.4, count: 5 });
 * ```
 *
 * @level part
 * @need a market pitch with cast-off goods on an old door
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** Boards, or an old door, on two pairs of crossed legs. Its joint: `top`. */
export const trestleBoard = placedPart(
  'trestleBoard',
  {
    wide: [2.6, 0.3, 40, 'm'],
    deep: [1.1, 0.2, 10, 'm'],
    high: [0.77, 0.1, 4, 'm'],
    boards: [5, 1, 60], // side by side, along it
    board: [null], // their color; null, the legs'
    wood: [null],
    vary: [0.19, 0, 1],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, boards } = own,
      chance = mulberry32(own.seed),
      legs = woodOf(into, own.wood),
      top = woodOf(into, own.board ?? own.wood),
      thick = 0.07,
      under = high - thick,
      { box } = into.shapes;
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        const x = side * wide * 0.37;
        for (const way of [-1, 1]) stick(into.wood, [x, 0, way * deep * 0.38], [x, under, -way * deep * 0.21], 0.09, legs, box);
        into.wood.box(x, under - 0.09, 0, 0.12, 0.09, deep * 0.8, legs);
      }
      for (let i = 0; i < boards; i++)
        into.wood.box(0, under, ((i + 0.5) / boards - 0.5) * deep, wide, thick, deep / boards - 0.005, shaded(top, own.vary, chance));
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [],
    };
  },
);

// what lies on a board, each round x and z of its own
const WARES = {
  // folded cloths in a pile
  cloths({ cloth, shapes }, own, x, z, chance) {
    for (const [layer, color] of own.cloths.entries())
      cloth.add(shapes.box, shaded(color, own.vary, chance), TRS(x, layer * 0.06, z, 0.42, 0.06, 0.48, chance() * 0.27));
  },
  // a crock, open
  crock({ stone, shapes }, own, x, z) {
    stone.add(shapes.taper, own.clay, TRS(x, 0, z, 0.36, 0.31, 0.36));
    stone.add(shapes.cyl6, own.dark, TRS(x, 0.309, z, 0.21, 0.01, 0.21));
  },
  // odd lengths of pipe
  pipes({ trim, shapes }, own, x, z, chance) {
    for (let i = -1; i <= 1; i++)
      trim.add(shapes.cyl6, own.metal, TRS(x + i * 0.124, 0.058, z - 0.33, 0.115, 0.43 + chance() * 0.28, 0.115, 0, Math.PI / 2));
  },
};

/** Odds and ends in a row on a board: piles of cloth, crocks and lengths of pipe, whichever chance brings, with room between them. */
export const oddWares = placedPart(
  'oddWares',
  {
    wide: [null, 0.2, 40, 'm'], // null, as what it lies on
    count: [5, 1, 100],
    stray: [0.15, 0, 5, 'm'], // how far one may lie from the middle of the board
    things: [['cloths', 'cloths', 'crock', 'pipes']], // drawn from: `cloths`, `crock`, `pipes`; named twice, twice as likely
    cloths: [[0xb68c68, 0x5f7374, 0x92685a, 0x806e54]], // the colors of a pile, from under to over
    clay: [0xb9866b],
    metal: [0xb69251],
    dark: [0x2c241c], // inside a crock
    vary: [0.23, 0, 1],
  },
  (into, own) => {
    const { count, stray, things } = own,
      wide = own.wide ?? own.fits?.wide ?? 2.5,
      chance = mulberry32(own.seed),
      colors = {
        cloths: own.cloths.map(color => paint(into, color)),
        clay: paint(into, own.clay),
        metal: paint(into, own.metal),
        dark: paint(into, own.dark),
        vary: own.vary,
      };
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const thing = things[Math.floor(chance() * things.length)];
        if (!WARES[thing]) throw new Error(`oddWares has ${Object.keys(WARES).join(', ')}, not "${thing}"`);
        WARES[thing](into, colors, ((i + 0.5) / count - 0.5) * wide, (chance() - 0.5) * 2 * stray, chance);
      }
    });
    return {};
  },
);
