/**
 * A bay of a timber shed or hall, to be set one after another.
 *
 * ```js
 * const kit = { wood: into, cloth: into, roof: into };
 * for (let z = 0; z < 12; z += 4) buildTimberBay(kit, { z0: z, z1: z + 4, width: 6, floor: 0.3, eaves: 2.6, rise: 1.4, front: z === 0, rear: z === 8 }, mulberry32(z + 1));
 * ```
 *
 * @level part
 * @need a shed or a hall of timber, as long as I like
 * @module
 */

import { C, stick } from '../builder/primitives.js';

/**
 * Adds a pitched-roof timber bay with plank or cloth infill to a building kit.
 * Bays end on cross-frames and can be joined lengthwise. The roof and walls
 * leave the end at +z open unless a wall is requested there.
 *
 * @param {{wood: object, cloth: object, roof: object}} kit Building kit builders.
 * @param {object} options Dimensions in metres, `z0`, `z1`, `width`, `floor`, `eaves`, `rise`.
 * @param {boolean} [options.front] Whether the end at `z1` has a wall.
 * @param {boolean} [options.rear] And the one at `z0`.
 * @param {() => number} random Seeded colour variation.
 */
export function buildTimberBay(kit, { z0, z1, width, floor, eaves, rise, front = false, rear = false }, random) {
  const half = width / 2,
    middle = (z0 + z1) / 2,
    length = z1 - z0,
    top = floor + eaves,
    roofAngle = Math.atan2(rise, half),
    oak = () => C(0x584232, 0.16, random);
  for (const side of [-1, 1]) {
    const x = half * side;
    for (const z of [z0, z1]) {
      kit.wood.box(x, floor - 1.8, z, 0.2, eaves + 1.8, 0.24, oak());
      stick(kit.wood, [x, top, z], [0, top + rise, z], 0.15, oak());
    }
    kit.wood.box(x, top - 0.15, middle, 0.14, 0.16, length, oak());
    kit.wood.box(x, floor - 0.2, middle, 0.23, 0.19, length, oak());
    stick(kit.wood, [x, floor + 0.3, z0], [x, top - 0.1, z1], 0.12, oak());
    const strips = Math.ceil(length / 0.75);
    for (let i = 0; i < strips; i++) {
      const z = z0 + ((i + 0.5) * length) / strips;
      kit.cloth.box(x + side * 0.13, floor + 0.08, z, 0.035, eaves - 0.27, length / strips + 0.015, C(0xa78d65, 0.1, random));
      kit.roof.box(
        side * (half / 2 + 0.04),
        top + rise / 2,
        z,
        Math.hypot(half, rise) + 0.35,
        0.1,
        length / strips + 0.08,
        C(0x887751, 0.13, random),
        0,
        0,
        -side * roofAngle,
      );
    }
  }
  for (const z of [z0, z1]) kit.wood.box(0, top - 0.14, z, width, 0.18, 0.16, oak());
  for (const [z, close] of [
    [z0, front],
    [z1, rear],
  ]) {
    if (!close) continue;
    for (let x = -half + 0.25; x < half; x += 0.5) {
      if (Math.abs(x) < 0.95) continue; // Leave the door or rent in the cloth open.
      kit.cloth.box(x, floor + 0.08, z, 0.52, eaves - 0.28, 0.035, C(0xa78d65, 0.1, random));
    }
  }
  for (let x = -half + 0.14; x < half; x += 0.28) kit.wood.box(x, floor - 0.08, middle, 0.27, 0.08, length, oak());
}
