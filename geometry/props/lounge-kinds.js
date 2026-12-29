/**
 * The recipes of what makes a court, a café or a lobby its own: chairs woven of cane, slats of wood on a wall or by themselves, padded cloth that swallows sound, a bed of pebbles.
 *
 * @level whole
 * @module
 */
import { cushion } from './furniture-parts.js';
import { pebbleBed } from './pebble-bed.js';
import { slatPanel } from './slat-parts.js';
import { wovenChair } from './woven-seat.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const LOUNGE = {
  wovenChair: { title: 'Armchair of woven cane', recipe: { chair: { part: wovenChair } } },
  slatPanel: {
    takesRoom: ({ wide = 3, high = 2.6, deep = 0.035 }) => ({ wide, deep: deep + 0.03, high, back: 0 }),
    title: 'Slats of wood on a wall',
    bars: false,
    recipe: { slats: { part: slatPanel } },
  },
  slatScreen: {
    takesRoom: ({ wide = 1.8, high = 2, deep = 0.06 }) => ({ wide, deep: deep + 0.03, high, back: 0 }),
    title: 'Screen of slats',
    usual: { wide: 1.8, high: 2, broad: 0.06, deep: 0.06, gap: 0.09, board: null },
    recipe: { slats: { part: slatPanel } },
  },
  paddedPanel: {
    takesRoom: ({ wide = 1.1, deep = 1.5, thick = 0.05 }) => ({ wide, deep: thick + 0.02, high: deep + 0.03, back: 0 }),
    title: 'Padded panel on the wall of a hall',
    bars: false,
    usual: { wide: 1.1, deep: 1.5, thick: 0.05, cloth: 0x6b7480 }, // `deep` is how high it reaches, as of any cushion that stands
    recipe: { pad: { part: cushion, upright: true, firm: true } },
  },
  pebbleBed: { title: 'Bed of pebbles', bars: false, recipe: { bed: { part: pebbleBed } } },
};
