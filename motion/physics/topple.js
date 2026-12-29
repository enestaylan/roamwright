/**
 * A standing thing that goes over about its foot by its own weight: a gate off its hinges, a statue, a tower, a scaffold. It hardly moves
 * at first, gathers speed as it leans, and strikes at the speed its height gives it: nobody says how long that takes.
 * No Three.js; metres, seconds and radians.
 *
 * ```js
 * const statue = createTopple({ height: 4 });
 * const lean = statue.at(1.5);
 * ```
 *
 * @level matter
 * @need a statue, a tower or a gate that tips over
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { GRAVITY } from './free-fall.js';

const SLICE = 1 / 240, // seconds of one step
  LONGEST = 40, // seconds after which a thing that will not go over is given up
  RESTS = 0.02; // radians a second under which it springs up no more

/**
 * How hard a standing thing is turned over by its weight, at a lean: a rod or a slab about its foot.
 * @param {number} height Metres from its foot to its top.
 * @param {number} lean Radians out of balance.
 * @returns {number} Radians a second squared.
 */
export const toppling = (height, lean) => ((1.5 * GRAVITY) / height) * Math.sin(lean);

/**
 * Works out once how a thing goes over, for a scene that plays it, winds it back or asks when it strikes.
 * @param {object} options
 * @param {number} options.height Metres from the foot it turns about to its top.
 * @param {number} [options.from=0.04] Radians it is out of balance as it is let go.
 * @param {number} [options.to=1.5707963267948966] The lean at which it meets what stops it, radians.
 * @param {number} [options.push=0] Radians a second it is sent over with.
 * @param {number} [options.springs=0.12] The share of its speed it comes back up with as it strikes.
 * @returns {{ at: (seconds: number) => number, strikes: number, speed: number, seconds: number }} `at`: its lean at a time after it is
 *   let go; `strikes`: when it first meets the ground, seconds; `speed`: metres a second its top has then; `seconds`: when it lies still.
 */
export function createTopple({ height, from = 0.04, to = Math.PI / 2, push = 0, springs = 0.12 }) {
  const leans = [from];
  let lean = from,
    turn = push,
    strikes = NaN,
    speed = 0;
  while (leans.length < LONGEST / SLICE) {
    turn += toppling(height, lean) * SLICE;
    lean += turn * SLICE;
    if (lean >= to) {
      if (Number.isNaN(strikes)) {
        strikes = leans.length * SLICE;
        speed = turn * height;
      }
      lean = to;
      turn *= -springs;
      if (turn > -RESTS) break;
    }
    leans.push(lean);
  }
  leans.push(lean);
  const table = Float32Array.from(leans),
    last = table.length - 1;
  return {
    at(seconds) {
      const place = Math.min(last, Math.max(0, seconds / SLICE)),
        before = Math.floor(place);
      return lerp(table[before], table[Math.min(last, before + 1)], place - before);
    },
    strikes,
    speed,
    seconds: last * SLICE,
  };
}
