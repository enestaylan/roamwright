/**
 * The houses of an old hill town as kinds: timber floors thrust out over a stone ground floor, a tall narrow house of rubble and brick, and a low one of
 * a single room. A world tells them to its kit under their names, or takes one's recipe for a kind of its own; `parts` in a house's row changes any of
 * them by its name. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 3 });
 * oldTownHouse(into, { aside: -4, turn: 0.1, parts: { upper: { storeys: 2, wall: 0x8c4a36, bay: { wide: 2.6, out: 0.6 } } } });
 * oldTownHouse(into, { kind: 'tallStone', aside: 4, wide: 7.5, seed: 9 });
 * for (const [name, kind] of Object.entries(OVERHUNG_HOUSES)) defineKind('house', name, kind); // then: { form: 'overhung', x: 4, z: 9, w: 7, d: 8 }
 * ```
 *
 * @level whole
 * @need an old town's houses of timber and stone, whose upper floors lean over the street
 * @module
 */
import { standingBlock } from '../ground/standing-ground.js';
import { assemble } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { chimney } from './house-parts.js';
import { overhungStorey, ridgedRoof, rubbleStorey } from './overhung-parts.js';

const FLUE = 2, // metres under its mouth a chimney goes down into the roof
  SUNK = 3; // and its walls into falling ground
const stack = { part: chimney, on: 'roof.slope' };

/** Each kind by its name, with its `title` and the `recipe` of its parts, as `defineKind('house', name, row)` takes them. */
export const OVERHUNG_HOUSES = Object.freeze({
  overhung: {
    title: 'House with an overhanging floor',
    recipe: {
      ground: { part: rubbleStorey, high: 2.8, storeys: 1, sides: 0.3 },
      upper: { part: overhungStorey, on: 'ground.eaves', storeys: 1 },
      roof: { part: ridgedRoof, on: 'upper.eaves' },
      stack,
    },
  },
  tallStone: {
    title: 'Tall house of stone and brick',
    recipe: {
      ground: { part: rubbleStorey, high: 3.1, storeys: 3, windowHigh: 1.25, arched: true, courses: { from: 1, every: 1.05, high: 0.26 } },
      roof: { part: ridgedRoof, on: 'ground.eaves', over: 0.35, pitch: 0.46 },
      stack,
    },
  },
  lowStone: {
    title: 'Low house of rubble',
    recipe: {
      ground: { part: rubbleStorey, high: 3, storeys: 1, courses: null },
      roof: { part: ridgedRoof, on: 'ground.eaves', over: 0.4, hipped: 0, gable: 0x9a8f7f, sag: 0.18 },
    },
  },
});

// Its ground floor to the eaves, with the floors that stand out over it, its roof and its chimney on top.
function standsOf({ ground, upper, roof, stack }) {
  const high = joint => joint.at.elements[13],
    over = [...(roof?.covers ?? [])];
  if (upper) over.push(standingBlock(upper.eaves, [high(ground.eaves) - high(upper.eaves), 0]));
  if (stack) over.push(standingBlock(stack.top, [-FLUE, 0.13]));
  return { ...standingBlock(ground.eaves, [-high(ground.eaves) + high(ground.front) - SUNK, 0]), over };
}

/** One of them where you say. Its joints: `front`, before its door; `ridge`; `flue`, its chimney's mouth, or null; `solids`; and
 * `stands`, what of it stops a flyer, its walls, its roof and its chimney, for `addHouses`. */
export const oldTownHouse = placedPart(
  'oldTownHouse',
  {
    kind: ['overhung'], // or another of `OVERHUNG_HOUSES`
    wide: [7, 2, 60, 'm'],
    deep: [8, 2, 60, 'm'],
    parts: [null], // what differs in one of its parts, by its name; null for a part leaves it out
  },
  (into, own) => {
    const { kind, wide, deep, at, bone, seed, detail } = own;
    if (!Object.hasOwn(OVERHUNG_HOUSES, kind))
      throw new Error(`There is no old house "${kind}", only: ${Object.keys(OVERHUNG_HOUSES).join(', ')}`);
    const { ground, ...over } = OVERHUNG_HOUSES[kind].recipe,
      made = assemble(into, { ground: { ...ground, wide, deep }, ...over }, { at, bone, seed, detail, ...own.parts });
    const ridge = made.roof?.ridge ?? made.ground.eaves,
      // as high as the middle of its roof, for what stands behind it
      high = (ridge.at.elements[13] + (made.roof?.eaves ?? made.upper?.eaves ?? made.ground.eaves).at.elements[13]) / 2;
    return {
      front: made.ground.front,
      ridge,
      flue: made.stack?.top ?? null,
      solids: made.ground.solids.map(joint => ({ ...joint, high: high - joint.at.elements[13] })),
      stands: standsOf(made),
    };
  },
);
