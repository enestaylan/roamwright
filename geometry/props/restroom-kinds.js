/**
 * The recipes of a washroom: washbasins, closets, cubicles with one in each, and what hangs beside the basins.
 *
 * @level whole
 * @module
 */
import { basinRow, closet, cubicles, wallDispenser } from './restroom-parts.js';

const rowOf = ({ basins = 3, each = 0.8, deep = 0.52, high = 0.82, mirror = 1 }) => ({
    wide: basins * each,
    deep,
    high: mirror ? 2.02 : high,
  }), // to the top of its mirror
  stallsOf = ({ across = 3, each = 0.9, deep = 1.5, high = 2.05 }) => ({
    wide: across * each + 0.04,
    deep: deep + 0.04,
    high,
    back: deep / 2,
  });

/**
 * The recipes of a washroom, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, bars?: boolean, barsBy?: string | string[], takesRoom?: Function, recipe: object }>}
 */
export const RESTROOM = {
  washbasins: { title: 'Washbasins under a mirror', takesRoom: rowOf, recipe: { row: { part: basinRow } } },
  washbasin: { title: 'Washbasin on its foot', takesRoom: told => rowOf({ basins: 1, each: 0.6, ...told }), usual: { basins: 1, each: 0.6 }, recipe: { row: { part: basinRow, stand: 'column', mirror: 0.6, single: false } } },
  closet: { title: 'Closet', recipe: { closet: { part: closet } } },
  squatCloset: { takesRoom: ({ wide = 0.37, deep = 0.6, high = 2 }) => ({ wide: wide + 0.12, deep, high }), title: 'Closet in the floor', usual: { deep: 0.6 }, recipe: { closet: { part: closet, squat: true, cistern: 'high' } } },
  cubicles: { title: 'Cubicles', barsBy: ['stalls.walls', 'closets.body'], takesRoom: stallsOf, recipe: { stalls: { part: cubicles }, closets: { part: closet, on: 'stalls.places', wide: null, deep: null, high: 0.4 } } },
  towelBox: { title: 'Box of paper towels', hangs: true, bars: false, recipe: { box: { part: wallDispenser } } },
  soapBox: { title: 'Box of soap', hangs: true, bars: false, usual: { wide: 0.1, high: 0.2, deep: 0.1 }, recipe: { box: { part: wallDispenser, gives: 'soap' } } },
  handDryer: { title: 'Hand dryer', hangs: true, bars: false, usual: { wide: 0.3, high: 0.26, deep: 0.16 }, recipe: { box: { part: wallDispenser, gives: 'air' } } },
}; // prettier-ignore
