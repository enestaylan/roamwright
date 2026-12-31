/**
 * The recipes of what makes a court, a café or a lobby its own: chairs woven of cane, slats of wood on a wall or by themselves, sound-absorbing panels, beds of pebbles, decks of slatted tiles,
 * round seats of stone, still water in a basin.
 *
 * @level whole
 * @module
 */
import { clubChair } from './club-chair.js';
import { deckTiles } from './deck-tiles.js';
import { brimBasin, drumSeat } from './court-parts.js';
import { paddedPanel } from './padded-panel.js';
import { pebbleBed } from './pebble-bed.js';
import { slatPanel } from './slat-parts.js';
import { wovenChair } from './woven-seat.js';

/**
 * The recipes of what makes a court, a café or a lobby its own, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const LOUNGE = {
  clubChair: {
    takesRoom: ({ each = 0.52, arms = 0.15, deep = 0.84, high = 0.42, back = 0.36 }) => ({
      wide: each + arms * 2,
      deep: deep + 0.1,
      high: high + back,
    }),
    title: 'Square armchair in hide',
    recipe: { chair: { part: clubChair } },
  },
  wovenChair: { title: 'Armchair of woven cane', recipe: { chair: { part: wovenChair } } },
  slatPanel: {
    takesRoom: ({ wide = 3, high = 2.6, deep = 0.035 }) => ({ wide, deep: deep + 0.03, high, back: 0 }),
    title: 'Slats on a wall',
    bars: false,
    recipe: { slats: { part: slatPanel } },
  },
  slatScreen: {
    takesRoom: ({ wide = 1.8, high = 2, deep = 0.06 }) => ({ wide, deep: deep + 0.03, high, back: 0 }),
    title: 'Screen of slats',
    usual: { wide: 1.8, high: 2, broad: 0.06, deep: 0.06, gap: 0.09, board: false },
    recipe: { slats: { part: slatPanel } },
  },
  paddedPanel: {
    takesRoom: ({ wide = 1.2, high = 1.2, thick = 0.05 }) => ({ wide, deep: thick, high, back: 0 }),
    title: 'Padded panel on the wall of a hall',
    bars: false,
    recipe: { panel: { part: paddedPanel } },
  },
  deckTiles: { title: 'Deck of slatted tiles', bars: false, shades: false, recipe: { deck: { part: deckTiles } } },
  pebbleBed: { title: 'Bed of pebbles', bars: false, recipe: { bed: { part: pebbleBed } } },
  drumSeat: { title: 'Seat of stone, round', recipe: { seat: { part: drumSeat } } },
  brimBasin: { title: 'Basin full to its brim', recipe: { basin: { part: brimBasin } } },
};
