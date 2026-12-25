/**
 * Which node of a drawn graph is under the pointer.
 *
 * ```js
 * import { nodeAtPoint } from 'roamwright/runtime/graph/graph-pick.js';
 *
 * const drawn = { x: [0, 40], y: [0, 0], radius: [6, 6], shown: [1, 1] };
 * nodeAtPoint(drawn, { x: 0, y: 0, scale: 1, fitScale: 1 }, { px: 142, py: 50, width: 200, height: 100 }); // 1
 * ```
 *
 * @module
 * @level page
 * @need to know what in a drawing was pressed
 */

import { screenRadius } from './graph-camera.js';

const NEAR_PIXELS = 6; // a pointer this close to a node's rim is on it

/**
 * The node under a point of the view: the nearest whose disc, widened by a few pixels for a finger, holds it.
 *
 * @param {{ x: ArrayLike<number>, y: ArrayLike<number>, radius: ArrayLike<number>, shown: ArrayLike<number> }} drawn The nodes'
 *   positions, radii at the fitted view and which are shown (1).
 * @param {{ x: number, y: number, scale: number, fitScale: number }} camera
 * @param {object} options
 * @param {number} options.px The point, in CSS pixels from the view's left.
 * @param {number} options.py From its top.
 * @param {number} options.width The view's width.
 * @param {number} options.height Its height.
 * @param {number} [options.reach=NEAR_PIXELS] Extra pixels round each disc.
 * @returns {number} The node's index, or -1.
 */
export function nodeAtPoint(drawn, camera, { px, py, width, height, reach = NEAR_PIXELS }) {
  const wx = camera.x + (px - width / 2) / camera.scale,
    wy = camera.y + (py - height / 2) / camera.scale;
  let best = -1,
    bestGap = Infinity;
  for (let i = 0; i < drawn.x.length; i++) {
    if (!drawn.shown[i]) continue;
    const distance = Math.hypot(drawn.x[i] - wx, drawn.y[i] - wy) * camera.scale;
    const gap = distance - screenRadius(drawn.radius[i], camera);
    if (gap < reach && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  }
  return best;
}
