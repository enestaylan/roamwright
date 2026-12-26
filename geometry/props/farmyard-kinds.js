/**
 * The recipes of what stands about a farmyard, each a row of parts: a well with a bucket on its rope, a trough, a bale, straw on a floor, a plough.
 *
 * @level whole
 * @module
 */
import { bale, plough, strewnStraw, trough, wellCurb, windlass } from './farmyard-parts.js';
import { VESSELS } from './vessel-kinds.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} What stands about a farmyard, by name. */
export const FARMYARD = {
  well: {
    title: 'Well with a windlass',
    recipe: {
      curb: { part: wellCurb },
      frame: { part: windlass, on: 'curb.foot', wide: null },
      bucket: { ...VESSELS.bucket.recipe.body, on: 'frame.hung', wide: 0.32, high: 0.3 },
    },
  },
  trough: { title: 'Trough', recipe: { body: { part: trough } } },
  strawBale: { title: 'Bale of straw', recipe: { bale: { part: bale } } },
  straw: { title: 'Straw on a floor', recipe: { straw: { part: strewnStraw } } },
  plough: { title: 'Plough', recipe: { plough: { part: plough } } },
};
