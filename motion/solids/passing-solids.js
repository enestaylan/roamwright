/**
 * Walls that are there for a time only: of a camp that is struck, a barricade, a town before it burned. While they are not, nobody walks into them, and
 * they stay in the space's list of what stops a visitor, so that nothing has to be looked for when they come back.
 *
 * ```js
 * import { createPassingSolids } from 'roamwright/motion/solids/passing-solids.js';
 *
 * const colliders = [];
 * const walls = createPassingSolids(box => colliders.push(box));
 * walls.file([{ x: 4, z: 0, hx: 3, hz: 0.4, rot: 0.2 }]);
 * walls.show(false); // struck
 * ```
 *
 * @level part
 * @need walls that stop a visitor only while the camp or the barricade stands
 * @module
 */
const GONE = -1e6; // half a breadth in which nothing can be

/**
 * @param {(box: { x: number, z: number, hx: number, hz: number, c: number, s: number }) => void} add Files one with the space.
 * @returns {{ file: (boxes: Array<{ x: number, z: number, hx: number, hz: number, rot?: number }>) => void, show: (isThere: boolean) => void }} `file` adds
 *   walls, now or later, half their breadth and depth and their turn in radians; `show` says whether all of them stand.
 */
export function createPassingSolids(add) {
  const filed = [];
  let isThere = true;
  return {
    file(boxes) {
      for (const { x, z, hx, hz, rot = 0 } of boxes) {
        const box = { x, z, hx: isThere ? hx : GONE, hz, c: Math.cos(rot), s: Math.sin(rot) };
        add(box);
        filed.push({ box, wide: hx });
      }
    },
    show(now) {
      isThere = now;
      for (const { box, wide } of filed) box.hx = now ? wide : GONE;
    },
  };
}
