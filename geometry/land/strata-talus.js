/**
 * Where the stones that fell from a cliff lie.
 *
 * ```js
 * const grid = { x0: -100, z0: -100, spacing: 10, stride: 21 }, // a point every 10 m
 *   cover = new Uint8Array(21 * 21).fill(200); // how much has fallen there, to 255
 * const stones = planTalusStones({ size: 200, grid, cover, ground: groundAt, random: mulberry32(5) }); // rows by square and kind
 * ```
 *
 * @level part
 * @need fallen stones on the slopes of a land, thick under its cliffs
 * @module
 */

import { lerp, TAU } from '../../math/numbers/scalar.js';
import { nearestGridIndex } from './grid-sample.js';

/**
 * The stones of a talus, the broken stone fallen from cliffs and lying in fans at their feet: how far apart the places
 * looked at are, the stones' sizes, and how the fans' cover (0..255, as a ground's bake marks it) makes a stone likely.
 */
export const TALUS_STONES = Object.freeze({
  /** Metres between two places looked at, on a lattice over the land. */
  step: 1.6,
  /** Metres along a side of the cells the stones are gathered into, one pair of meshes to a cell. */
  cell: 128,
  /** Metres across a stone, the least and the most. */
  stone: [0.14, 0.95],
  /** Metres across a block the size of a cart, the least and the most. */
  block: [1.1, 2.6],
  /** Metres across from which a stone is a block. */
  blockFrom: 1.1,
  /** The share of the stones that are blocks. */
  blocksShare: 0.025,
  /** How likely the thickest cover makes a stone (its square is taken first). */
  thick: 0.85,
  /** The cover a lattice point needs for a stone to be considered there at all. */
  least: 8,
});

/**
 * Plan the stones of a talus over a land: mostly a hand to an arm across, with now and then a block the size of a cart, thickest
 * close under the face and thinning down the fan. A lattice over the land is walked; where the ground's bake marks a fan at the
 * lattice point, a stone may lie near it. Pure arithmetic, for the page or a worker.
 *
 * @param {object} options
 * @param {number} options.size - The land's size in metres; it is centred on the origin.
 * @param {{ x0: number, z0: number, spacing: number, stride: number }} options.grid - The ground's grid, as `grid-sample.js`
 *   reads it; the fans' cover has one value to its point.
 * @param {ArrayLike<number>} options.cover - How far each point of the grid lies in a fan of fallen stone, 0..255.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number, cell: number) => boolean} [options.clear] - Whether a stone may lie at a place, which lies in
 *   the grid's cell `cell`: the caller keeps them off its roads and rivers and off the rock itself.
 * @param {Function} [options.random=Math.random] - A repeatable stream.
 * @param {Partial<typeof TALUS_STONES>} [options.shape] - Changes to {@link TALUS_STONES}.
 * @returns {Map<string, number[]>} By cell and kind (`'x:z:stone'`, `'x:z:block'`; x and z the cell's place in cells of the
 *   land), each a list of rows `[x, y, z, size, turn, tiltX, tiltZ, shade, cell]`: the stone's middle in metres, its size in
 *   metres, its turn and tilts in radians, its shade, and the ground's cell it lies in (for the caller's tint).
 */
export function planTalusStones({ size, grid, cover, ground, clear = () => true, random = Math.random, shape = {} }) {
  const { step, cell, stone, block, blockFrom, blocksShare, thick, least } = { ...TALUS_STONES, ...shape };
  const half = size / 2,
    last = grid.stride - 1,
    count = Math.floor(size / step),
    cells = new Map();
  for (let j = 0; j < count; j++)
    for (let i = 0; i < count; i++) {
      const gi = Math.floor((i * step) / grid.spacing),
        gj = Math.floor((j * step) / grid.spacing);
      if (gi > last || gj > last || cover[gj * grid.stride + gi] < least) continue;
      const x = (i + random()) * step - half,
        z = (j + random()) * step - half,
        k = nearestGridIndex(grid, x, z),
        t = cover[k] / 255;
      if (random() > t * t * thick || !clear(x, z, k)) continue;
      const isBlock = random() < blocksShare,
        s = isBlock ? lerp(block[0], block[1], random()) : lerp(stone[0], stone[1], random() ** 2.2) * (0.7 + 0.5 * t);
      const key = Math.floor(x / cell) + ':' + Math.floor(z / cell) + (s >= blockFrom ? ':block' : ':stone');
      let list = cells.get(key);
      if (!list) cells.set(key, (list = []));
      const shade = 0.85 + random() * 0.3;
      list.push([x, ground(x, z) - s * 0.18, z, s, random() * TAU, (random() - 0.5) * 0.8, (random() - 0.5) * 0.8, shade, k]);
    }
  return cells;
}
