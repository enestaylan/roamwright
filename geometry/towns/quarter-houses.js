/**
 * What the houses of a quarter owe each other, however it was planned: no two neighbours alike, and no two shops side by side that sell
 * the same. Worker-safe.
 *
 * ```js
 * const { houses } = planQuarter({ seed: 7 });
 * dealShops(houses, mulberry32(5), { trades: SQUARE_TRADES, places: ['TIMES', 'GRAND'], apart: 26 }); // each house now has its `trades`, for `buildHouse`
 * ```
 *
 * @level part
 * @need shops along my streets of which no two neighbours sell the same, with signs in my own words
 * @module
 */

import { shopsOf } from './city-shops.js';
import { dealTrades } from './shop-trades.js';

/**
 * Whether two neighbours would look like one another: the same way of building in nearly the same colour, or the same height.
 *
 * @param {{ look: object, height: number } | null} one A house with its look (`houseLook`).
 * @param {{ look: object, height: number } | null} other Its neighbour.
 * @returns {boolean} False where there is no neighbour.
 */
export function alike(one, other) {
  if (!one || !other) return false;
  const [a, b] = [one.look, other.look],
    apart = a.dress.wall.colour.reduce((sum, n, i) => sum + Math.abs(n - b.dress.wall.colour[i]), 0);
  return (a.name === b.name && apart < 0.16) || Math.abs(one.height - other.height) < 0.7;
}

/**
 * Gives every shop of a quarter its trade: its neighbours round the corner and over the way sell something else. A house that has its
 * `trades` keeps them. The old signs painted on bare walls (`painted`) are of the same words.
 *
 * @param {object[]} houses Descriptions for `buildHouse` with their looks; their `trades`, and `painted` where the options give trades, are filled in.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @param {Parameters<typeof dealTrades>[2]} [options] What shops sell here and what their signs say.
 */
export function dealShops(houses, random, options) {
  // what is painted on a bare wall speaks the tongue of the shops
  if (options?.trades) for (const house of houses) house.painted ??= options.trades;
  const units = houses
    .filter(house => !house.trades)
    .flatMap(house =>
      shopsOf(house).flatMap(({ side, frame, units }) => {
        const deals = ((house.trades ??= house.footprint.map(() => []))[side] = []);
        return units.map(({ u0, u1 }) => ({ x: frame.x + (frame.ax * (u0 + u1)) / 2, z: frame.z + (frame.az * (u0 + u1)) / 2, deals }));
      }),
    );
  dealTrades(units, random, options).forEach((deal, i) => units[i].deals.push(deal));
}
