/**
 * Mills: a tower whose sails the wind turns, and a house over a stream whose wheel the water does. The house kit does not know them by itself, so that a page
 * which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { tellMills } from 'roamwright/geometry/towns/mill-kinds.js';
 *
 * tellMills(['waterMill']); // in a module that the page and its workers both import
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const mill = { form: 'waterMill', x: 0, y: 0, z: 0, w: 7, d: 9, h: 5, rise: 3, rot: 0, seed: 2, parts: { bearing: { high: 5 } } };
 * const { kits } = houses.housesFromSpecs([mill]); // its wheel to its right, over the stream
 * ```
 *
 * @level whole
 * @need a windmill or a watermill
 * @module
 */
import { defineKind } from '../../runtime/kinds/kinds.js';
import { boxWall, coneRoof, drumWall, gableRoof } from './house-parts.js';
import { millSail, waterTurned, waterWheel, wheelBearing, windTurned } from './mill-parts.js';

/** By name, as `defineKind('house', ...)` takes them: their walls and roof are a house's, and what turns is on the roof's axle or the wall's side. */
export const MILLS = Object.freeze({
  towerMill: {
    title: 'Windmill',
    also: ['mill'],
    recipe: {
      walls: { part: drumWall, high: 9.5, wide: 7, narrows: 0.72, storeys: 3, band: 0 },
      roof: { part: coneRoof, on: 'walls.eaves', rise: 3, over: 0.35 },
      sails: { part: millSail, on: 'roof.axle', long: 6.2 },
    },
    moves: { sails: windTurned() },
  },
  waterMill: {
    title: 'Watermill',
    also: ['mill'],
    recipe: {
      walls: { part: boxWall, bay: true, bareSides: 0.5 },
      roof: { part: gableRoof, on: 'walls.eaves' },
      bearing: { part: wheelBearing, on: 'walls.right' },
      wheel: { part: waterWheel, on: 'bearing.axle' },
    },
    moves: { wheel: waterTurned },
  },
});

/**
 * Tells these mills to the kits of a world, so that a house's `form` can name them. Whoever stands one may tell it: twice does no harm.
 *
 * @param {string[]} [names] Which of {@link MILLS}; all of them unless said.
 * @param {object} [options] As `defineKind` takes them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 */
export function tellMills(names = Object.keys(MILLS), options = {}) {
  for (const name of names) defineKind('house', name, MILLS[name], options);
}
