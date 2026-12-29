/**
 * A bench, a stall or a pair of binoculars at the edge of a terrace, moved back until it stands on it whole, with room for the feet of whoever uses it.
 *
 * ```js
 * import { offBrink } from 'roamwright/geometry/ground/off-brink.js';
 *
 * const terrace = [[0, 0], [10, 0], [10, 6], [0, 6]];
 * console.log(offBrink(terrace, { x: 5, z: 5.5, yaw: 0 }, { before: 1.1, half: 0.9 })); // { x: 5, z: 4.7 }: it looks out over the edge at z 6
 * ```
 *
 * @level part
 * @need a bench at the edge of a terrace, with its feet and yours on the ground
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const STEP = 0.2; // metres it goes back at a time

/**
 * @param {number[][]} outline The terrace's, `[x, z]`. What stands outside it is left where it is.
 * @param {{ x: number, z: number, yaw: number }} place Its middle, metres, and the way it looks, radians, 0 to +z.
 * @param {object} room
 * @param {number} room.before Metres of ground needed before its middle. @param {number} room.half And to either side of it.
 * @param {number} [room.most=3] Metres it goes back at the most.
 * @returns {{ x: number, z: number }}
 */
export function offBrink(outline, { x, z, yaw }, { before, half, most = 3 }) {
  if (!insidePolygon(outline, x, z)) return { x, z };
  const [ax, az] = [Math.sin(yaw), Math.cos(yaw)],
    isOver = far => [-half, 0, half].some(aside => !insidePolygon(outline, x + ax * far + az * aside, z + az * far - ax * aside));
  let back = 0;
  while (back < most && isOver(before - back)) back += STEP;
  return { x: x - ax * back, z: z - az * back };
}
