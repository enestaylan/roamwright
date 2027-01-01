/**
 * The recipes of what a hall of prayer or of assembly is fitted with: a rowed carpet, a niche, steps to speak from, lattice screens, a round of stars, folded
 * piers, a rest with its book and strings of beads.
 *
 * @level whole
 * @module
 */
import { openBook } from './book-parts.js';
import { rowedCarpet, speakingSteps, wallNiche } from './devotion-parts.js';
import { foldedPier } from './folded-pier.js';
import { beadRow, bookRest } from './reading-rest.js';
import { frettedScreen, starRoundel } from './star-work.js';

/**
 * The recipes of a hall of prayer, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const DEVOTION = {
  rowedCarpet: { title: 'Carpet woven in rows', bars: false, recipe: { carpet: { part: rowedCarpet } } },
  wallNiche: {
    takesRoom: ({ wide = 1.1, high = 2.4, up = 0, aslant = 0, margin = 0.35, hollow = 0.4, splay = 0, slab = hollow + splay + 0.05 }) => {
      // Both back corners meet the wall, even when the niche faces across it.
      const width = wide + 2 * margin,
        cos = Math.cos(aslant),
        sin = Math.sin(Math.abs(aslant));
      return {
        wide: Math.max(width * cos + 2 * slab * sin, (width * (1 + sin * sin)) / cos),
        deep: slab * cos + width * sin,
        high: high + up + margin,
        back: 0,
      };
    },
    title: 'Niche in a wall',
    recipe: { niche: { part: wallNiche } },
  },
  speakingSteps: {
    takesRoom: ({ wide = 0.8, steps = 7, rise = 0.2, going = 0.27, stand = 0.75, back = 1.5, canopy = 0 }) => ({
      wide: wide + 0.2,
      deep: (steps - 1) * going + stand + 0.1,
      high: steps * rise + (canopy ? canopy + wide : back),
    }),
    title: 'Steps to speak from',
    recipe: { steps: { part: speakingSteps } },
  },
  frettedScreen: {
    takesRoom: ({ wide = 2, high = 1.6, fold = 0, leaves = 1 }) => ({ wide, deep: 0.05 + (Math.tan(fold) * wide) / leaves, high }),
    title: 'Lattice screen',
    recipe: { screen: { part: frettedScreen } },
  },
  starRoundel: {
    hangs: true,
    takesRoom: ({ wide = 1.2 }) => ({ wide, deep: 0.05, high: wide, back: 0 }),
    title: 'Round of stars',
    recipe: { round: { part: starRoundel } },
  },
  foldedPier: { title: 'Folded pier', recipe: { pier: { part: foldedPier } } },
  bookRest: {
    title: 'Rest with an open book',
    usual: { wide: 0.42, deep: 0.24, high: 0.3 },
    recipe: { rest: { part: bookRest }, book: { part: openBook, on: 'rest.book', wide: 0.32, long: 0.22, thick: 0.03 } },
  },
  beadRow: {
    hangs: true,
    takesRoom: ({ strings = 7, each = 0.075, long = 0.24 }) => ({ wide: strings * each + 0.06, deep: 0.08, high: long + 0.1, back: 0 }),
    title: 'Strings of beads on pegs',
    recipe: { row: { part: beadRow } },
  },
};
