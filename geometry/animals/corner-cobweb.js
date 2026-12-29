/**
 * A fan of silk spokes and broken ring threads in a wall-to-ceiling corner.
 *
 * ```js
 * buildCornerCobweb(into, 0, 2.6, 1.8, { scale: 0.8 });
 * ```
 *
 * @level part
 * @need a cobweb in the corner of an old room
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { stick } from '../builder/primitives.js';

/**
 * Adds a corner cobweb to a geometry builder. The corner runs along X, with the web reaching down and away from the wall.
 * @param {GB} builder Builder for the silk threads.
 * @param {number} x Anchor along the corner in metres.
 * @param {number} y Ceiling height in metres.
 * @param {number} z Wall position in metres.
 * @param {object} [options]
 * @param {1 | -1} [options.wallSign=1] Wall side: +1 extends inward along -Z, -1 extends inward along +Z.
 * @param {() => number} [options.random] Seeded draws for the spoke lengths and offsets.
 * @param {number[]} [options.silk] Linear RGB of the thread.
 * @param {number} [options.scale=1] Size multiplier for the web and its thread thickness.
 */
export function buildCornerCobweb(builder, x, y, z, { wallSign = 1, random = mulberry32(7), silk = [0.55, 0.55, 0.52], scale = 1 } = {}) {
  const gaps = 5;
  const quarterTurn = Math.PI / 2;
  const anchor = [x, y, z];
  for (let i = 0; i <= gaps; i++) {
    const angle = (i / gaps) * quarterTurn;
    const reach = (0.5 + random() * 0.35) * scale;
    const offset = (random() - 0.5) * 0.5 * scale;
    stick(builder, anchor, [x + offset, y - Math.sin(angle) * reach, z - wallSign * Math.cos(angle) * reach], 0.003 * scale, silk);
  }
  for (const radius of [0.2 * scale, 0.36 * scale]) {
    for (let i = 0; i < gaps; i++) {
      const start = (i / gaps) * quarterTurn;
      const end = ((i + 1) / gaps) * quarterTurn;
      stick(
        builder,
        [x, y - Math.sin(start) * radius, z - wallSign * Math.cos(start) * radius],
        [x + 0.03 * scale, y - Math.sin(end) * radius, z - wallSign * Math.cos(end) * radius],
        0.0025 * scale,
        silk,
      );
    }
  }
}
