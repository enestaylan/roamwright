/**
 * The houses of an old hill town as kinds: timber floors thrust out over a stone ground floor, a tall narrow house of rubble and brick, and a low one of
 * a single room. A world tells them to its kit under their names, or takes one's recipe for a kind of its own; `parts` in a house's row changes any of
 * them by its name. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { buildHouse } from 'roamwright/geometry/towns/house-kinds.js';
 * import { OVERHUNG_HOUSES } from 'roamwright/geometry/towns/overhung-houses.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * for (const [name, kind] of Object.entries(OVERHUNG_HOUSES)) defineKind('house', name, kind); // then: { form: 'overhung', x: 4, z: 9, w: 7, d: 8 }
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   parts = { upper: { storeys: 2, wall: 0x8c4a36, bay: { wide: 2.6, out: 0.6 } } };
 * buildHouse(houses.site(houses.kitNew(), { seed: 3 }), OVERHUNG_HOUSES.overhung.recipe, { w: 7, d: 8, seed: 3, parts });
 * ```
 *
 * @level whole
 * @need an old town's houses of timber and stone, whose upper floors lean over the street
 * @module
 */
import { chimney } from './house-parts.js';
import { overhungStorey, ridgedRoof, rubbleStorey } from './overhung-parts.js';

const stack = { part: chimney, on: 'roof.slope' };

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
      ground: { part: rubbleStorey, high: 2.7, storeys: 1, courses: null },
      roof: { part: ridgedRoof, on: 'ground.eaves', over: 0.4, hipped: 0, gable: 0x9a8f7f, sag: 0.18 },
    },
  },
});
