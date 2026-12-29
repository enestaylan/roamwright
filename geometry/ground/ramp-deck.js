/**
 * A sloping way that is walked on, as the deck a space keeps of it: a ramp to a wall's walk, a gangway, a bridge's rise.
 * Worker-safe.
 *
 * ```js
 * const decks = []; // the floors of the space, which its walkers stand on
 * addRampDeck(decks, (u, v) => [u, v], { u0: 0, v0: 0, u1: 8, v1: 0, y0: 0, y1: 2.4, width: 2 });
 * ```
 *
 * @level part
 * @need a ramp or a gangway that can be walked up
 * @module
 */

/**
 * Appends a sloped walkable deck from `(u0, v0)` at height `y0` to `(u1, v1)` at height `y1` in a town frame.
 * @param {object[]} decks - Space deck array to push into.
 * @param {(u: number, v: number) => [number, number]} world - Maps town `(u, v)` to world `[x, z]`.
 * @param {object} options
 * @param {number} options.u0 - Start U in metres.
 * @param {number} options.v0 - Start V in metres.
 * @param {number} options.u1 - End U in metres.
 * @param {number} options.v1 - End V in metres.
 * @param {number} options.y0 - Start elevation in metres.
 * @param {number} options.y1 - End elevation in metres.
 * @param {number} options.width - Walkable deck width in metres.
 * @param {number} [options.endOverlap=0] - Extend each end of the walkable bounds, in metres.
 * @returns {void}
 */
export function addRampDeck(decks, world, { u0, v0, u1, v1, y0, y1, width, endOverlap = 0 }) {
  const [x0, z0] = world(u0, v0);
  const [x1, z1] = world(u1, v1);
  const run = Math.hypot(x1 - x0, z1 - z0);
  decks.push({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    hx: width / 2,
    hz: run / 2 + endOverlap,
    c: (z1 - z0) / run, // local Z runs up the slope
    s: (x1 - x0) / run,
    y: (y0 + y1) / 2,
    k: (y1 - y0) / run,
  });
}
