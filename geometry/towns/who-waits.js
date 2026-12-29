/**
 * Who stands waiting in a street: a queue along a line, where some talk to the next and some look at their phones; the one who sells at a cart and those who buy.
 * Places for `fillCityStreets` (`seats` of its walkers). Worker-safe.
 *
 * ```js
 * import { atCart, waitingLine } from 'roamwright/geometry/towns/who-waits.js';
 *
 * const staying = [
 *   ...waitingLine([[0, 0], [0, 12], [2, 12], [2, 0]]), // before a ticket booth at 0, 0, once round
 *   ...atCart({ x: 8, z: 3, yaw: 0.4 }),
 * ];
 * ```
 *
 * @level part
 * @need a queue, or people at a stall
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { placesAlong } from '../../math/plane/along-line.js';

/**
 * @param {number[][]} line Where they stand, `[x, z]` metres; the first is served first, and all look that way.
 * @param {object} [o]
 * @param {number} [o.apart=0.72] Metres from one to the next, on the whole.
 * @param {number} [o.talking=0.35] How many have turned to a neighbour, 0 to 1. @param {number} [o.phoning=0.4] How many of the others look at a phone.
 * @param {number} [o.seed=41] Who does what.
 * @returns {{ x: number, z: number, yaw: number, role: string }[]}
 */
export function waitingLine(line, { apart = 0.72, talking = 0.35, phoning = 0.4, seed = 41 } = {}) {
  const hash = createHash(seed);
  return placesAlong(line, i => apart * (0.8 + 0.5 * hash(i, 21)), 0.4).map(({ x, z, yaw }, own) => {
    const talks = hash(own, 23) < talking,
      side = hash(own, 29);
    return {
      ...{ x: x + (hash(own, 25) - 0.5) * 0.3, z: z + (hash(own, 27) - 0.5) * 0.3 },
      yaw: yaw + (talks ? (side < 0.5 ? 1.2 : -1.2) : (side - 0.5) * 0.5),
      role: talks ? 'talk' : hash(own, 31) < phoning ? 'phone' : 'wait',
    };
  });
}

/**
 * @param {{ x: number, z: number, yaw: number }} cart The cart, as `placeThings` stands it.
 * @param {object} [o]
 * @param {number[]} [o.buyers=[0.3, -0.5]] How far aside of its middle each stands who buys, metres, one behind the other.
 * @param {number} [o.queue=0] Metres of a line of people behind them, along the kerb the cart stands at.
 * @param {number} [o.seed=0] How they stand.
 * @returns {{ x: number, z: number, yaw: number, role: string }[]} The seller first.
 */
export function atCart({ x, z, yaw }, { buyers = [0.3, -0.5], queue = 0, seed = 0 } = {}) {
  const hash = createHash(seed + 41),
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    at = (aside, out) => [x + sin * out + cos * aside, z + cos * out - sin * aside];
  return [
    { x: x - sin * 0.95, z: z - cos * 0.95, yaw, role: 'sell' },
    ...buyers.map((aside, i) => ({
      ...{ x: x + sin * (1.15 + i * 0.4) + cos * aside, z: z + cos * (1.15 + i * 0.4) - sin * aside },
      ...{ yaw: yaw + Math.PI + 0.2 * (hash(i, 3) - 0.5), role: 'buy' },
    })),
    ...(queue ? waitingLine([at(-1.3, 1.6), at(-1.3 - queue, 2 + queue * 0.12)], { seed }) : []),
  ];
}
