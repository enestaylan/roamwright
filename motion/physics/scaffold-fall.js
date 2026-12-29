/**
 * A scaffold that comes down: a platform on its legs that goes over its ladder's foot.
 *
 * ```js
 * const fall = createScaffoldFall(1.35);
 * const lean = fall.at(0.8); // radians, so long after it began
 * ```
 *
 * @level part
 * @need a scaffold that collapses
 * @module
 */
import { createTopple } from './topple.js';

const OUT_OF_BALANCE = 0.08, // radians its deck is past the ladder's foot as nothing holds it any more
  SHOVED = 0.7, // radians a second it goes over with, by what kicked it away
  SPRINGS = 0.16; // timber springs more than stone

/**
 * How a timber platform goes over its ladder's foot: slowly, then faster, into the ground, up a little and still, in the time its height
 * gives it (motion/physics/topple.js). It has no clock of its own, so it can be replayed or read at any moment.
 * @param {number} restAngle Tilt at which it lies on the ground, radians (`buildTimberScaffold` gives it).
 * @param {number} [height=1.8] Metres to its deck.
 * @returns {{ at: (seconds: number) => number, strikes: number, speed: number, seconds: number }} `at`: its tilt, radians, so long after
 *   it is let go; `strikes`: when it meets the ground, seconds; `speed`: metres a second its deck has then; `seconds`: when it lies still.
 */
export function createScaffoldFall(restAngle, height = 1.8) {
  const over = createTopple({ height, from: OUT_OF_BALANCE, to: restAngle + OUT_OF_BALANCE, push: SHOVED, springs: SPRINGS });
  return { ...over, at: seconds => over.at(seconds) - OUT_OF_BALANCE };
}
