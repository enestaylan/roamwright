/**
 * Whether one can step from one place to another straight on, looked at all the way and not only where one comes to stand: a net, a rail or a pane between the two bars it, however thin.
 *
 * ```js
 * const net = createPrismField([{ points: [[2, -3], [2, 3], [2.02, 3], [2.02, -3]], y0: 0, y1: 2 }]),
 *   isFree = (x, z) => net.clear(x, z, 0, 0.1);
 * isOpenBetween({ x: 1, z: 0 }, { x: 3, z: 0 }, isFree); // false, though there is room at both
 * ```
 *
 * @level part
 * @need somebody who is moved or steps aside and must not come out behind a thin wall
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

const FELT = 0.05; // metres between two places looked at

/**
 * Whoever stands in something may come out of it.
 *
 * @param {{ x: number, z: number }} from Metres.
 * @param {{ x: number, z: number }} to
 * @param {(x: number, z: number) => boolean} isFree Whether there is room at a place, with some centimetres to each side.
 * @returns {boolean}
 */
export function isOpenBetween(from, to, isFree) {
  const many = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / FELT));
  let isOut = false;
  for (let n = 0; n <= many; n++) {
    const isClear = isFree(lerp(from.x, to.x, n / many), lerp(from.z, to.z, n / many));
    if (isOut && !isClear) return false;
    isOut ||= isClear;
  }
  return true;
}
