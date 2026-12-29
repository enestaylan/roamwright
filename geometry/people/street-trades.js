/**
 * Those whose work is in the streets of today, as looks beside the everyday ones (looks-today.js): a waiter with a tray, sellers in their aprons' colours, a
 * player with a long-necked lute, one in a cap and one in a scarf, and anglers with their rods. They are met only where a world puts them, by the part they have there: a seat whose `role`
 * is `serve`, `sell`, `play` or `fish` (`createOpenWalkers`' `seats`).
 *
 * ```js
 * import { tradesOf } from 'roamwright/geometry/people/street-trades.js';
 *
 * const trades = tradesOf('waiter', 'lute player'); // for `createStreetLife({ characters: trades, ... })`
 * const seats = [{ x: 4, z: 2, yaw: 0, role: 'serve' }, { x: 9, z: -3, yaw: 1.2, role: 'play' }];
 * const mine = { ...trades[1], name: 'my player', has: [['lute', 0x3a2a1c], ['cap', 0x7a2f2a]] }; // another player, by a row of one's own
 * ```
 *
 * @level part
 * @need a waiter with a tray, a street seller, a street musician or an angler among a town's people
 * @module
 */

import { shoes, wear } from './looks-today.js';

const [INK, WHITE, WALNUT, MAPLE, SILVER, DENIM] = [0x1d1f24, 0xd9d8d2, 0x6b3a1e, 0xa8642c, 0xb4b6b8, 0x2f3d55];

/** The rows ({@link geometry/people/looks-today!TodayLook}), each with the one part it is met in. */
export const STREET_TRADES = Object.freeze([
  {
    name: 'waiter',
    does: ['serve'],
    waist: 0.016,
    hairStyle: 'combed',
    age: 0.3,
    wears: [shoes('oxford', INK), wear('jeans', INK), wear('buttoned shirt', WHITE)],
    has: [['tray', SILVER]],
  },
  {
    name: 'seller in a cap',
    does: ['sell'],
    waist: 0.02,
    hairStyle: 'crew',
    beard: 'short',
    age: 0.6,
    w: 1.06,
    wears: [shoes('sneaker', INK), wear('jeans', DENIM), wear('jersey', 0x7d2320)],
    has: [['flat cap', 0x55503f]],
  },
  {
    name: 'lute player',
    does: ['play'],
    waist: 0.016,
    hairStyle: 'curls',
    beard: 'short',
    age: 0.35,
    wears: [shoes('boot', 0x3a281c), wear('jeans', DENIM), wear('buttoned shirt', 0x5a6a5c)],
    has: [['lute', WALNUT]],
  },
  {
    name: 'old lute player',
    does: ['play'],
    waist: 0.02,
    grey: true,
    hairStyle: 'short',
    age: 0.85,
    wears: [shoes('oxford', 0x2a1d15), wear('jeans', INK), wear('jersey', 0x3f4a58)],
    has: [
      ['lute', MAPLE],
      ['flat cap', 0x33353a],
    ],
  },
  {
    name: 'angler in a cap',
    does: ['fish'],
    waist: 0.022,
    grey: true,
    beard: 'short',
    hairStyle: 'short',
    age: 0.7,
    w: 1.05,
    wears: [shoes('boot', 0x2a2420), wear('trousers', 0x4a4a42, { cloth: 'linen' }), wear('jersey', 0x3a4a3c)],
    has: [
      ['fishing rod', 0x24282c],
      ['flat cap', 0x4a4438],
    ],
  },
  {
    name: 'young angler',
    does: ['fish'],
    waist: 0.012,
    hairStyle: 'crew',
    age: 0.2,
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('hoodie', 0x33507a)],
    has: [['fishing rod', 0x5a2a20]],
  },
  {
    name: 'angler in a knitted cap',
    does: ['fish'],
    waist: 0.026,
    beard: 'short',
    hairStyle: 'combed',
    age: 0.5,
    w: 1.08,
    wears: [shoes('boot', INK), wear('jeans', INK), wear('jersey', 0x6a2a26)],
    has: [
      ['fishing rod', 0x2c3f52],
      ['knitted cap', 0x22262c],
    ],
  },
]);

/**
 * Some of them.
 *
 * @param {...string} names Which, all where none is named.
 * @returns {object[]} For `characters` of `createStreetLife` or `todaysCrowd`.
 */
export function tradesOf(...names) {
  const known = STREET_TRADES.map(({ name }) => name),
    strange = names.find(name => !known.includes(name));
  if (strange) throw new RangeError(`Unknown trade "${strange}". Expected one of: ${known.join(', ')}`);
  return STREET_TRADES.filter(({ name }) => !names.length || names.includes(name));
}
