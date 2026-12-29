/**
 * The recipes of what is sold on a market place of old, and what it is weighed and counted at: heaps in round baskets, bread, bolts of cloth, copper, goods
 * laid out on a cloth on the ground, and the table of whoever takes the toll. `MARKET_GOODS` says by trade what lies on a stall's counter
 * and what stands before it (`planMarket`, geometry/towns/market-rows.js).
 *
 * ```js
 * const goods = Object.keys(MARKET_GOODS);
 * ```
 *
 * @level whole
 * @need what lies on the stalls of an old market: fruit, bread, fish, cloth, copper, pots
 * @module
 */
import { tableCloth } from './cloth-parts.js';
import { FITTED } from './craft.js';
import { FURNITURE } from './furniture-kinds.js';
import { roundFood } from './round-food.js';
import { sack } from './sacking.js';
import { SMALL } from './small-kinds.js';
import { spread } from './spread.js';
import { STREET } from './street-kinds.js';
import { VESSELS } from './vessel-kinds.js';

const TRAY = [[0.62, 0], [0.86, 0.3], [1, 0.9], [1, 1]], // a broad shallow basket, from its foot to its rim
  WICKER = 0x94784c,
  COPPER = 0x9a5a38,
  // goods by their colours
  POMEGRANATE = 0x8a3626,
  LEMON = 0xc2a03c,
  FIG = 0x4a3446,
  OLIVE = 0x4e4a2e,
  CABBAGE = 0x74864c,
  LEEK = 0x5e7440,
  CHICKPEA = 0xb89a62,
  SAFFRON = 0xb8761e,
  SUMAC = 0x6c2a26,
  HENNA = 0x6d6a34,
  PEPPER = 0x3a2c22,
  BREAD = 0xa8743c; // prettier-ignore

// A tray of something round, heaped.
const heap = (title, color, [wide, high] = [0.08, 0.075], count = 22, own = {}) => ({
    title,
    usual: { wide: 0.5, high: 0.13 },
    recipe: {
      body: { ...VESSELS.bowl.recipe.body, outline: TRAY, of: 'cloth', color: WICKER, thick: 0.012, wear: 0.4 },
      heap: { part: spread, on: 'body.inside', ...FITTED, things: [{ title, recipe: { one: { part: roundFood, color, ...own } } }], lay: 'heaped', count, told: { detail: 1, wide, high } }, // prettier-ignore
    },
  }),
  grain = (title, color, cloth = 0x9a8a68) => ({
    title,
    usual: { wide: 0.38, long: 0.4 },
    recipe: { sack: { part: sack, open: true, grain: color, cloth } },
  }),
  folded = (title, colors) => ({ ...SMALL.foldedCloth, title, usual: { wide: 0.5, deep: 0.4, high: 0.26, lengths: 5, colors } }),
  loaves = {
    title: 'Flat loaves',
    usual: { wide: 0.5, deep: 0.5 },
    recipe: { loaves: { part: spread, things: [{ title: 'Flat loaf', recipe: { one: { part: roundFood, color: BREAD, hollow: 0, stalk: false, blush: 1.15 } } }], lay: 'heaped', count: 9, wide: 0.5, deep: 0.5, told: { detail: 1, wide: 0.26, high: 0.06 } } }, // prettier-ignore
  },
  copper = (row, own) => ({ ...row, usual: { ...row.usual, color: COPPER, ...own } });

const POMEGRANATES = heap('Tray of pomegranates', POMEGRANATE, [0.1, 0.09], 16),
  LEMONS = heap('Tray of lemons', LEMON),
  FIGS = heap('Tray of figs', FIG, [0.055, 0.05], 30),
  OLIVES = heap('Tray of olives', OLIVE, [0.04, 0.035], 44, { stalk: false, hollow: 0 }),
  CABBAGES = heap('Tray of cabbages', CABBAGE, [0.2, 0.17], 6, { stalk: false, hollow: 0, blush: 1.4 }),
  LEEKS = heap('Tray of greens', LEEK, [0.07, 0.14], 20, { stalk: false, hollow: 0, blush: 1.5 });

/**
 * What each trade has: `counter`, the things on its counter in turn, how many; `before`, what stands on the ground at the stall by its name in `THINGS`, with words.
 * @type {Readonly<Record<string, { counter: object[], count: number, before: { thing: string, words?: object }[] }>>}
 */
export const MARKET_GOODS = Object.freeze({
  fruit: { counter: [POMEGRANATES, LEMONS, FIGS, STREET.fruitBox], count: 4, before: [{ thing: 'basket' }, { thing: 'fruitBox' }] },
  greens: { counter: [CABBAGES, LEEKS, heap('Tray of onions', 0xa87a3c, [0.07, 0.07], 24), LEEKS], count: 4, before: [{ thing: 'basket' }, { thing: 'basket' }] },
  bread: { counter: [loaves, loaves, loaves], count: 4, before: [{ thing: 'basket' }] },
  fish: { counter: [{ title: 'Fish in a row', usual: { wide: 0.9, deep: 0.5 }, recipe: { fish: { part: spread, things: [SMALL.fish], lay: 'courses', count: 14, wide: 0.9, deep: 0.5, turned: 0.2, told: { detail: 1 } } } }], count: 2, before: [{ thing: 'basket' }, { thing: 'bucket' }] },
  spices: { counter: [grain('Sack of saffron', SAFFRON), grain('Sack of sumac', SUMAC), grain('Sack of henna', HENNA), grain('Sack of pepper', PEPPER), OLIVES], count: 5, before: [{ thing: 'openSack', words: { grain: CHICKPEA } }, { thing: 'openSack', words: { grain: SUMAC } }] },
  cloth: { counter: [folded('Folded wool', [0x69352c, 0x7f7462, 0x35405a, 0x86704a, 0x573a42]), folded('Folded linen', [0xc9bda0, 0xb9ad92, 0x9a8f7a, 0xcfc4ac, 0xa89a7c])], count: 4, before: [{ thing: 'bundle' }] },
  pots: { counter: [STREET.jar, VESSELS.jug, VESSELS.bowl, STREET.jar, VESSELS.jug], count: 7, before: [{ thing: 'jars' }, { thing: 'amphora' }] },
  copper: { counter: [copper(STREET.cauldron, { wide: 0.36, high: 0.28 }), copper(VESSELS.jug), copper(VESSELS.bowl, { wide: 0.34 })], count: 5, before: [{ thing: 'cauldron', words: { color: COPPER, wide: 0.6, high: 0.46 } }] },
  corn: { counter: [grain('Sack of chickpeas', CHICKPEA), grain('Sack of lentils', 0x7a5a3a), grain('Sack of rice', 0xc8bfa4)], count: 5, before: [{ thing: 'sack' }, { thing: 'openSack' }, { thing: 'sack' }] },
}); // prettier-ignore

// Goods laid out on a cloth on the ground, by whoever has no stall.
const laidOut = (title, things, count, cloth) => ({
  title,
  usual: { wide: 1.7, deep: 1.2 },
  bars: false,
  recipe: {
    cloth: { part: tableCloth, drop: 0, wide: 1.7, deep: 1.2, cloth },
    goods: { part: spread, things, lay: 'strewn', count, wide: 1.45, deep: 0.85, turned: 0.8, told: { detail: 1 } },
  },
});

/**
 * What has a name of its own there: goods laid out on the ground by somebody without a stall, and where whoever lets goods in or out takes the toll.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const STALLS = {
  laidFruit: laidOut('Fruit on a cloth on the ground', [POMEGRANATES, LEMONS, FIGS], 5, 0x8d7d5e),
  laidPots: laidOut('Pots on a cloth on the ground', [STREET.jar, VESSELS.jug, VESSELS.bowl], 9, 0x7c7058),
  laidGreens: laidOut('Greens on a cloth on the ground', [CABBAGES, LEEKS], 5, 0x9a8c6e),
  tollTable: {
    title: 'Table where the toll is taken',
    usual: { wide: 1.7, deep: 0.8, high: 0.76 },
    recipe: {
      ...FURNITURE.trestleTable.recipe,
      cloth: { part: tableCloth, on: 'board.top', drop: 0.2, wide: 1.2, deep: 0.8, cloth: 0x5a4a38 },
      things: {
        part: spread,
        on: 'board.top',
        ...FITTED,
        things: [SMALL.scales, SMALL.openBook, VESSELS.inkwell, STREET.coffer],
        count: 4,
        gap: 0.09,
        turned: 0.3,
      },
    },
  },
};
