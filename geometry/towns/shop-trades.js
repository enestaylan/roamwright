/**
 * What shops sell and what they call themselves: a sign says what stands on the shelves, and no two shops close to one another sell the
 * same. Worker-safe.
 *
 * ```js
 * const shops = Array.from({ length: 6 }, (_, i) => ({ x: i * 7, z: 0 }));
 * const trades = dealTrades(shops, mulberry32(4), { trades: SQUARE_TRADES }); // what each sells, and its sign
 * ```
 *
 * @level part
 * @need shops with names and goods that fit, no two alike next to one another
 * @module
 */
import { segmentDistance } from '../ground/path-field.js';

/** The goods a shop can show, as the numbers the shader of its window tells them apart by (`rendering/towns/city-shop-shader.js`). */
export const GOODS = Object.freeze({
  ...{ clothes: 0, grocer: 1, books: 2, bottles: 3, crockery: 4, bread: 5, flowers: 6, shoes: 7, lamps: 8, instruments: 9 },
  // what is sold where visitors come
  ...{ gifts: 10, sweets: 11, gadgets: 12, meals: 13, scents: 14, bags: 15, toys: 16 },
});

/** How many kinds of goods there are: what the shader divides a window's number by. */
export const GOODS_KINDS = Object.keys(GOODS).length;

/**
 * The number of a shop's window, of a byte's room: its goods, and which of the shops with such goods it is. The remainder by {@link GOODS_KINDS} is the goods again.
 *
 * @param {keyof typeof GOODS} goods What it shows.
 * @param {number} own 0 to 1, below 1: the shop's own chance.
 * @returns {number} 0 to 255.
 */
export const windowNumber = (goods, own) => GOODS[goods] + GOODS_KINDS * Math.floor(own * Math.floor(256 / GOODS_KINDS));

/**
 * A trade: what is sold, and the words that may stand for it on a sign, in Latin capitals (`sign-letters.js`).
 * @typedef {{ goods: keyof typeof GOODS, words: readonly string[], window?: readonly string[] }} ShopTrade `window`: what may shine in
 *   tubes behind its glass; every other shop of the trade has one.
 */

/** The trades of a town where English is spoken. No maker's or chain's name. @type {readonly ShopTrade[]} */
export const SHOP_TRADES = Object.freeze([
  { goods: 'clothes', words: ['TAILOR', 'FASHION', 'DRESSES', 'COATS'] },
  { goods: 'grocer', words: ['GROCER', 'FRUIT', 'DELI'] },
  { goods: 'books', words: ['BOOKS', 'BOOKSHOP'] },
  { goods: 'bottles', words: ['WINES', 'CELLAR'] },
  { goods: 'crockery', words: ['POTTERY', 'CERAMICS', 'CHINA'] },
  { goods: 'bread', words: ['BAKERY', 'BREAD', 'CAKES'] },
  { goods: 'flowers', words: ['FLOWERS', 'FLORIST'] },
  { goods: 'shoes', words: ['SHOES', 'BOOTS'] },
  { goods: 'lamps', words: ['LAMPS', 'LIGHTING'] },
  { goods: 'instruments', words: ['MUSIC', 'GUITARS', 'STRINGS'] },
]);

/** The trades of a square that visitors come to from far away, by night as by day: for `dealTrades`' `trades`. @type {readonly ShopTrade[]} */
export const SQUARE_TRADES = Object.freeze([
  { goods: 'gifts', words: ['GIFTS', 'SOUVENIRS', 'KEEPSAKES'], window: ['OPEN', '3 FOR 10', 'SALE'] },
  { goods: 'meals', words: ['PIZZA', 'BURGERS', 'PRETZELS', 'DINER'], window: ['OPEN', '24 HOURS', 'HOT', 'EAT'] },
  { goods: 'gadgets', words: ['PHONES', 'CAMERAS', 'WATCHES'], window: ['NEW', 'REPAIRS', 'OPEN'] },
  { goods: 'sweets', words: ['CANDY', 'SWEETS', 'CHOCOLATE'], window: ['CANDY', 'YUM', 'OPEN'] },
  { goods: 'shoes', words: ['SNEAKERS', 'SHOES'], window: ['NEW', 'SALE', 'RUN'] },
  { goods: 'toys', words: ['TOYS', 'GAMES'], window: ['PLAY', 'FUN'] },
  { goods: 'clothes', words: ['JEANS', 'JACKETS', 'HATS'], window: ['SALE', 'NEW YORK'] },
  { goods: 'scents', words: ['PERFUME', 'BEAUTY'], window: ['BEAUTY', 'NEW'] },
  { goods: 'bags', words: ['LUGGAGE', 'BAGS'], window: ['SALE', 'OPEN'] },
  { goods: 'bread', words: ['BAGELS', 'DOUGHNUTS'], window: ['HOT', 'FRESH', 'OPEN'] },
  { goods: 'grocer', words: ['DELI', 'JUICE'], window: ['OPEN', '24 HOURS', 'ATM'] },
]);

/** The words that may stand before a trade's. */
export const SHOP_PLACES = Object.freeze('OLD NEW PARK RIVER NORTH MARKET CORNER GARDEN BRIDGE HARBOUR STATION CENTRAL'.split(' '));

const APART = 45; // metres within which no two shops sell the same, where there are trades enough
const SHINING = 0.6; // of the shops whose trade has words for it, so many have them in tubes in the window
const TRIES = 12; // so often a shop looks for another sign where one like it hangs already
const PLACED = 0.55; // the share of signs with a word before the trade

/**
 * One shop's trade: what stands on its shelves and what stands over its door.
 * @typedef {{ goods: keyof typeof GOODS, sign: string, badge: string, window?: string }} ShopDeal `sign` what is written over it, '' for nothing; `badge`: the letter on the sign that hangs over the
 *   pavement, '' for no such sign; `window`: what shines in tubes behind the glass.
 */

/**
 * A street known for one trade: of the coppersmiths, of the instrument makers, of the booksellers.
 * @typedef {object} KnownStreet
 * @property {number[][]} line Its middle, `[x, z]`, metres. @property {keyof typeof GOODS} goods What most sell there.
 * @property {number} [reach=12] How far from the line its shops stand. @property {number} [share=0.75] How many of them sell it.
 */

const isBeside = (line, reach, x, z) => line.some((end, i) => i > 0 && segmentDistance(x, z, line[i - 1], end) < reach);

/**
 * Gives one shop its name.
 *
 * @param {ShopTrade} trade What it sells.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @param {readonly string[]} [places=SHOP_PLACES] Words that may stand before the trade; none for the trade alone.
 * @returns {ShopDeal} Its goods and its signs.
 */
export function nameShop({ goods, words, window }, random, places = SHOP_PLACES) {
  const word = words[Math.floor(random() * words.length)],
    place = random() < PLACED && places.length ? places[Math.floor(random() * places.length)] + ' ' : '';
  return {
    ...{ goods, sign: place + word, badge: word[0] },
    ...(window && random() < SHINING && { window: window[Math.floor(random() * window.length)] }),
  };
}

/**
 * Deals trades out to the shops of a town: each gets one that nobody near it has, or the one whose nearest shop is farthest, and a sign of its own as far as the words go.
 *
 * @param {readonly { x: number, z: number }[]} shops Where they are, metres.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @param {object} [options]
 * @param {readonly ShopTrade[]} [options.trades=SHOP_TRADES] What may be sold: a town where another tongue is spoken gives its own words.
 * @param {readonly string[]} [options.places=SHOP_PLACES] What may stand before a trade ({@link nameShop}).
 * @param {number} [options.apart=45] Metres within which no two sell the same.
 * @param {readonly KnownStreet[]} [options.known=[]] Streets known for one trade, where neighbours sell the same.
 * @returns {ShopDeal[]} One for each, in their order.
 */
export function dealTrades(shops, random, { trades = SHOP_TRADES, places = SHOP_PLACES, apart = APART, known = [] } = {}) {
  const dealt = [],
    signs = new Set();
  // no sign hangs twice in a town as long as there are other words for it
  function name(trade) {
    let deal = nameShop(trade, random, places);
    for (let i = 0; i < TRIES && signs.has(deal.sign); i++) deal = nameShop(trade, random, places);
    signs.add(deal.sign);
    return deal;
  }
  return shops.map(({ x, z }) => {
    const street = known.find(({ line, reach = 12 }) => isBeside(line, reach, x, z));
    if (street && random() < (street.share ?? 0.75)) {
      const kept = trades.findIndex(({ goods }) => goods === street.goods);
      if (kept < 0)
        throw new RangeError(
          `A street is known for "${street.goods}", which no trade sells: ${trades.map(({ goods }) => goods).join(', ')}`,
        );
      dealt.push({ x, z, trade: kept });
      return name(trades[kept]);
    }
    const nearest = trades.map(() => Infinity);
    for (const other of dealt) nearest[other.trade] = Math.min(nearest[other.trade], Math.hypot(other.x - x, other.z - z));
    const free = nearest.flatMap((away, trade) => (away > apart ? [trade] : [])),
      trade = free.length ? free[Math.floor(random() * free.length)] : nearest.indexOf(Math.max(...nearest));
    dealt.push({ x, z, trade });
    return name(trades[trade]);
  });
}
