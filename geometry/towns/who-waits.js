/**
 * Who stands waiting in a street: a queue along a line, where some talk to the next and some look at their phones; the one who sells at a cart and those who buy.
 * Places for `fillCityStreets` (`seats` of its walkers). Worker-safe.
 *
 * ```js
 * import { atCart, waitingLine } from 'roamwright/geometry/towns/who-waits.js';
 *
 * const staying = [
 *   ...waitingLine([[0, 0], [0, 12], [2, 12], [2, 0]]), // before a ticket booth at 0, 0, once round
 *   ...waitingLine([[20, 0], [20, 3], [24, 7]], { count: 9, pairs: 0.4, wander: 0.5, thins: 0.6 }), // at a kiosk nobody has put ropes before
 *   ...atCart({ x: 8, z: 3, yaw: 0.4 }),
 * ];
 * ```
 *
 * @level part
 * @need a queue, or people at a stall
 * @module
 */
import { createHash } from '../../math/numbers/random.js';

export { waitingLine } from '../people/waiting-line.js';

/**
 * @param {{ x: number, z: number, yaw: number }} cart The cart, as `placeThings` stands it.
 * @param {object} [o]
 * @param {number[]} [o.buyers=[0.3, -0.5]] How far aside of its middle each stands who buys, metres, one behind the other.
 * @param {number} [o.seed=0] How they stand.
 * @returns {{ x: number, z: number, yaw: number, role: string }[]} The seller first.
 */
export function atCart({ x, z, yaw }, { buyers = [0.3, -0.5], seed = 0 } = {}) {
  const hash = createHash(seed + 41),
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return [
    { x: x - sin * 0.95, z: z - cos * 0.95, yaw, role: 'sell' },
    ...buyers.map((aside, i) => ({
      ...{ x: x + sin * (1.15 + i * 0.4) + cos * aside, z: z + cos * (1.15 + i * 0.4) - sin * aside },
      ...{ yaw: yaw + Math.PI + 0.2 * (hash(i, 3) - 0.5), role: 'buy' },
    })),
  ];
}
