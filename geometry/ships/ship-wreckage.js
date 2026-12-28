/**
 * What a broken ship leaves on a shore: beams, planks and ribs, each worn, a little sprung and splintered where it gave way. Plain
 * arrays, for workers and the page alike.
 *
 * ```js
 * brokenTimber(into, [0, 0.1, 0], [3.2, 0.3, 0.8], { breadth: 0.22, depth: 0.14, colour: [0.1, 0.08, 0.06], seed: 4 });
 * ```
 *
 * @level part
 * @need timbers of a wreck on a shore
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { sweepTimber } from './ship-timber.js';

const SPLINTERS = 5, // the long shreds a timber breaks off in
  chance = createHash(613);

/**
 * One loose timber from a wreck.
 *
 * @param {import('../builder/builder.js').GB} builder - A timber builder, or any other.
 * @param {number[]} from - The middle of one end, metres.
 * @param {number[]} to - The other end, where it broke.
 * @param {object} timber
 * @param {number} timber.breadth - Metres across it, level.
 * @param {number} timber.depth - Metres through it.
 * @param {number[]} timber.colour - Linear [r, g, b].
 * @param {number} [timber.bend=0.02] - How far its middle is sprung up out of the straight, as a share of its length: 0.2 for a rib.
 * @param {number} [timber.splinters=5] - How many splinters it broke into; 0 ends it square, for one seen from afar at a fraction of the weight.
 * @param {number} [timber.seed=0] - Any number: how it splintered.
 */
export function brokenTimber(builder, from, to, { breadth, depth, colour, bend = 0.02, splinters = SPLINTERS, seed = 0 }) {
  const run = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    length = Math.hypot(...run),
    level = Math.hypot(run[0], run[2]) || 1,
    side = [-run[2] / level, 0, run[0] / level],
    sprung = bend * length,
    at = share => [from[0] + run[0] * share, from[1] + run[1] * share + sprung * 4 * share * (1 - share), from[2] + run[2] * share],
    broken = splinters ? 1 - Math.min(0.3, (breadth * 2.2) / length) : 1; // where it begins to part
  const steps = bend > 0.05 ? 9 : bend ? 3 : 1, // a rib curves; a beam is only sprung
    path = Array.from({ length: steps + 1 }, (_, step) => at((step / steps) * broken));
  sweepTimber(builder, path, { breadth, depth, side, colour });
  for (let k = 0; k < splinters; k++) {
    const across = ((k + 0.5) / splinters - 0.5) * breadth * 0.92,
      up = (chance(k, seed, 1) - 0.5) * depth * 0.5,
      reach = lerp(broken, 1.02, 0.25 + 0.75 * chance(k, seed, 2)),
      point = (share, spread) => at(share).map((value, axis) => value + side[axis] * across * spread + (axis === 1 ? up * spread : 0));
    sweepTimber(builder, [point(broken - 0.03, 1), point(lerp(broken, reach, 0.55), 1.05), point(reach, 1.2)], {
      breadth: share => (breadth / splinters) * (1.15 - 0.95 * share),
      depth: share => depth * (0.5 - 0.42 * share),
      side,
      colour: dim(colour, 1.25 + 0.3 * chance(k, seed, 3)), // the heart of the wood shows pale where it tore
    });
  }
}
