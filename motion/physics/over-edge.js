/**
 * A heavy thing that slides over an edge: a wagon off a bridge, a boulder off a ledge, a chest off a deck. It creeps, gathers speed, tips about
 * the edge as its middle passes it, and falls with the speed and the turn it has by then.
 * No Three.js; metres, seconds and radians.
 *
 * ```js
 * import { createEdgeFall } from 'roamwright/motion/physics/over-edge.js';
 *
 * const wagon = createEdgeFall({ reach: 2.9, slides: 3.6 }),
 *   way = { out: 0, down: 0, turned: 0 };
 * wagon.at(5, way);
 * console.log(way.down > 1); // true: half a second into its fall
 * ```
 *
 * @level part
 * @need a wagon, a rock or a crate that slides off a bridge, a cliff or a deck
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { GRAVITY } from './free-fall.js';

/**
 * Works out how it goes over.
 *
 * @param {object} [options]
 * @param {number} [options.reach=2] How far it slides before its middle is over the edge.
 * @param {number} [options.slides=3] How long that takes it: faster and faster, from rest.
 * @param {number} [options.tips=0.9] How long it tips about the edge before it leaves it.
 * @param {number} [options.turning=1] How hard its weight turns it over there, radians a second squared.
 * @returns {{ at: (seconds: number, to?: { out: number, down: number, turned: number }) => { out: number, down: number, turned: number }, falls: number }}
 *   `at`: how far it has gone out over the edge, how far down, and how far it has turned over, so long after it is let go; `falls`: when it leaves
 *   the edge.
 */
export function createEdgeFall({ reach = 2, slides = 3, tips = 0.9, turning = 1 } = {}) {
  const pull = (2 * reach) / slides ** 2,
    leaves = slides + tips;
  return {
    falls: leaves,
    at(seconds, to = { out: 0, down: 0, turned: 0 }) {
      const held = clamp(seconds, 0, leaves),
        tipping = Math.max(0, held - slides),
        falling = Math.max(0, seconds - leaves),
        speed = pull * held,
        spin = turning * tipping,
        turned = 0.5 * spin * tipping,
        out = 0.5 * pull * held * held,
        past = Math.max(0, out - reach),
        sinks = speed * Math.sin(turned) + past * Math.cos(turned) * spin;
      to.down = past * Math.sin(turned) + sinks * falling + 0.5 * GRAVITY * falling * falling;
      to.out = out + speed * falling;
      to.turned = turned + spin * falling;
      return to;
    },
  };
}
