/**
 * How high one stands where there may be floors over the ground: bridges, quays, stairs, platforms.
 *
 * ```js
 * const decks = [{ x: 0, z: 0, hx: 3, hz: 7, y: 3, k: 0, c: 1, s: 0 }]; // a bridge three metres up
 * const heightAt = createDeckSurface(decks, groundAt, { x0: -20, z0: -20, size: 40, cellSize: 4 });
 * heightAt(1, -2); // 3
 * ```
 *
 * @level matter
 * @need the height one stands at on bridges, quays and stairs over the ground
 * @module
 */

import { deckHeight } from '../../math/land/row-height.js';

const highest = (decks, from, x, z) => {
  let best = from;
  for (let i = 0; i < decks.length; i++) best = Math.max(best, deckHeight(decks[i], x, z));
  return best;
};

/**
 * Return a height query over an append-only list of decks in deckTop format.
 * Supply the terrain height function, the square's minimum x and z, its size, and
 * its cell size in world units. The grid rounds up to whole cells. Queries outside
 * it return the terrain height. A deck marked `moving: true` is sampled at its
 * live position instead of filed into its first cell.
 *
 * @param {object} options
 * @param {number} options.x0 The square's least x, metres.
 * @param {number} options.z0 Its least z.
 * @param {number} options.cellSize The side of one cell, metres: about as large as a deck.
 */
export function createDeckSurface(decks, terrain, { x0, z0, size, cellSize }) {
  if (!(Number.isFinite(size) && size > 0 && Number.isFinite(cellSize) && cellSize > 0))
    throw new RangeError('Surface and cell sizes must be positive and finite');
  const side = Math.ceil(size / cellSize),
    count = side * side,
    indices = count <= 65535 ? new Uint16Array(count) : new Uint32Array(count),
    lists = [],
    moving = [];
  let filed = 0;
  const cell = distance => Math.min(side - 1, Math.max(0, Math.floor(distance / cellSize)));

  function fileNewDecks() {
    while (filed < decks.length) {
      const deck = decks[filed++];
      if (deck.moving) {
        moving.push(deck);
        continue;
      }
      const radius = Math.hypot(deck.hx, deck.hz);
      for (let row = cell(deck.z - radius - z0); row <= cell(deck.z + radius - z0); row++)
        for (let column = cell(deck.x - radius - x0); column <= cell(deck.x + radius - x0); column++) {
          const key = row * side + column;
          if (!indices[key]) indices[key] = lists.push([]);
          lists[indices[key] - 1].push(deck);
        }
    }
  }

  return (x, z) => {
    if (filed < decks.length) fileNewDecks();
    const i = Math.floor((x - x0) / cellSize),
      j = Math.floor((z - z0) / cellSize),
      ground = terrain(x, z);
    if (i < 0 || j < 0 || i >= side || j >= side) return ground;
    const index = indices[j * side + i];
    const fixed = index ? highest(lists[index - 1], ground, x, z) : ground;
    return moving.length ? highest(moving, fixed, x, z) : fixed;
  };
}
