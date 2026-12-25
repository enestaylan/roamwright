/**
 * A rock with a level top to sit, stand or lay something on, cut from any stone's shape.
 *
 * ```js
 * import { levelStone } from 'roamwright/geometry/stones/level-stone.js';
 *
 * const seat = levelStone(geometry, { size: [2, 2.6, 1.8], over: -0.4, top: 0.6 });
 * ```
 *
 * @level matter
 * @need a rock with a level top, to sit on or to lay something on
 * @module
 */
import { Vector3 } from 'three';

/**
 * Cuts it.
 *
 * @param {import('three').BufferGeometry} stone - A stone of unit size about its middle; left as it is.
 * @param {object} cut
 * @param {[number, number, number]} cut.size - What it is stretched to along x, y and z, metres.
 * @param {number} cut.top - The height of its level top, metres.
 * @param {number} [cut.over=0] - The height of its middle: below 0 it is mostly in the ground.
 * @returns {import('three').BufferGeometry} The rock, its feet about the origin.
 */
export function levelStone(stone, { size: [sx, sy, sz], top, over = 0 }) {
  const geometry = stone.clone(),
    { position, normal } = geometry.attributes,
    n = new Vector3();
  for (let v = 0; v < position.count; v++) {
    const y = position.getY(v) * sy + over;
    position.setXYZ(v, position.getX(v) * sx, Math.min(y, top), position.getZ(v) * sz);
    if (y >= top) normal.setXYZ(v, 0, 1, 0);
    else {
      n.set(normal.getX(v) / sx, normal.getY(v) / sy, normal.getZ(v) / sz).normalize();
      normal.setXYZ(v, n.x, n.y, n.z);
    }
  }
  return geometry;
}
