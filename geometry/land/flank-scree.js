/**
 * Broken rock heaped against the faces of a range, as steep as it lies.
 *
 * @level part
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';

/** How much farther a neighbour across the corner of a cell is than one beside it. */
export const DIAGONAL = Math.SQRT2;

/**
 * Heaps the fallen rock against the faces: from as far up each as it reaches, at the slope loose rock lies at, down to the ground,
 * and there on in low fans, so that the foot of a mountain runs out into the plain. More of it lies under a gully's mouth than under a
 * buttress, since the gully is the lower and the heap goes on up into it.
 *
 * @param {object} land
 * @param {Float32Array} land.heights The grid's heights, metres, which are changed.
 * @param {number} land.width Points to a row of the grid.
 * @param {ArrayLike<number>} land.points Which of them are cut.
 * @param {ArrayLike<number>} land.share How much of a flank each point is, 0 to 1.
 * @param {ArrayLike<number>} land.low The lowest ground near each, metres.
 * @param {ArrayLike<number>} land.mask How far each may be changed, 0 to 1.
 * @param {typeof import('./carved-flanks.js').CARVED_FLANKS.scree} scree How the rock lies, as `CARVED_FLANKS` tells it.
 * @param {number} scree.reach The share of the face's height it reaches up.
 * @param {number} scree.most The most it does so, metres.
 * @param {number} scree.lies How steep it lies, metres up for each across.
 * @param {number[]} scree.fans The same three of the low fans before it: their height as a share of the scree's, the most in metres, and their slope.
 * @param {object} grid How the grid lies.
 * @param {number} grid.spacing Metres between two points.
 * @param {number[]} grid.origin `[x, z]` of the first, metres.
 * @param {Function} grid.noise Smooth noise of a place, 0 to 1.
 */
export function layScree({ heights, width, points, share, low, mask }, scree, grid) {
  const { reach, most, lies, fans } = scree,
    { spacing, origin, noise } = grid,
    [part, highest, gentle] = fans,
    heap = new Float32Array(heights.length).fill(-Infinity),
    fan = heap.slice();
  for (const k of points) {
    const x = origin[0] + (k % width) * spacing,
      z = origin[1] + Math.floor(k / width) * spacing,
      up = Math.min(most, reach * (heights[k] - low[k])) * share[k];
    heap[k] = low[k] + up * (0.08 + 1.1 * sstep(0.3, 0.8, noise(x / 130, z / 130, 21)));
    fan[k] = low[k] + Math.min(highest, part * up) * (0.1 + 0.9 * sstep(0.35, 0.7, noise(x / 240, z / 240, 22)));
  }
  layHeap(heap, width, low, most, lies * spacing);
  layHeap(fan, width, low, highest, gentle * spacing);
  for (let k = 0; k < heights.length; k++) {
    const over = Math.max(heap[k], fan[k]) - heights[k];
    if (over > 0 && mask[k] > 0) heights[k] += over * Math.min(1, mask[k]);
  }
}

// Spreads a heap to all it reaches: down by `across` metres from one point to the next, and never over `most` metres above the ground.
function layHeap(heap, width, low, most, across) {
  const corner = across * DIAGONAL,
    lay = (k, near, fall) => {
      const height = Math.min(heap[near] - fall, low[k] + most);
      if (height > heap[k]) heap[k] = height;
    };
  for (let j = 1; j < width - 1; j++)
    for (let k = j * width + 1; k < (j + 1) * width - 1; k++) {
      (lay(k, k - 1, across), lay(k, k - width, across), lay(k, k - width - 1, corner), lay(k, k - width + 1, corner));
    }
  for (let j = width - 2; j > 0; j--)
    for (let k = (j + 1) * width - 2; k > j * width; k--) {
      (lay(k, k + 1, across), lay(k, k + width, across), lay(k, k + width + 1, corner), lay(k, k + width - 1, corner));
    }
}
