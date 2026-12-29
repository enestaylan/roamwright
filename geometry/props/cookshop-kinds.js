/**
 * The recipes of what stands where food is sold in the open: a canvas over tables, a grill with its fire, a skewer of meat and fruit.
 *
 * @level whole
 * @module
 */
import { builtHearth, ridgeFrame, skewer } from './cookshop-parts.js';
import { FITTED } from './craft.js';
import { coals } from './fire-parts.js';
import { spread } from './spread.js';
import { awning } from './stall-parts.js';

const canvas = { part: awning, ...FITTED, rise: null, over: 0.06, stripes: 9, through: true },
  embers = { title: 'Embers', recipe: { heap: { part: coals, wide: 0.44, heap: 0.09, count: 18 } } };

/**
 * What a cook in the open has.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const COOKSHOP = {
  marketShade: {
    title: 'Canvas over a market place',
    usual: { wide: 6, deep: 3.6, high: 2.4 },
    bars: false, // one walks under it
    recipe: {
      frame: { part: ridgeFrame },
      right: { ...canvas, on: 'frame.right' },
      left: { ...canvas, on: 'frame.left' },
    },
  },
  skewer: { title: 'Skewer of meat and fruit', recipe: { skewer: { part: skewer } } },
};
COOKSHOP.grill = {
  title: 'Grill',
  usual: { wide: 1.6, deep: 0.75, high: 0.7 },
  recipe: {
    hearth: { part: builtHearth },
    fire: { part: spread, on: 'hearth.inside', ...FITTED, things: [embers], gap: 0.02 },
    food: {
      part: spread,
      on: 'hearth.rim',
      ...FITTED,
      things: [COOKSHOP.skewer],
      gap: 0.09,
      turned: 0.12,
      told: { detail: 1, over: true },
    },
  },
};
