/**
 * A door's leaf of planks bound with black iron, hung in a doorway a world builds. Worker-safe.
 *
 * ```js
 * const { strappedDoor } = createDoorProps({ shapes: createUnitShapes(), hash: createHash(3) });
 * ```
 *
 * @level part
 * @need a heavy plank door with iron bands
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C, TRS } from '../builder/primitives.js';

const OAK = 0x2e241c;

/**
 * The door props, bound to a world's shapes and hash.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.hash - The world's hash (`createHash`), which shades each plank.
 * @returns {{strappedDoor: Function}} `strappedDoor(builder, R, x, z, width, height, colour)`: the leaf into one builder, its hinge at
 * (x, z) of the builder's frame (the west jamb), metres; `colour` of its planks, sRGB hex, dark oak unless told.
 */
export function createDoorProps({ shapes: U, hash: hash2 }) {
  // The door's leaf into builder b, its hinge at (x, z) of b's frame (the west jamb): planks bound with black iron.
  function strappedDoor(b, rng, x, z, w, h, colour = OAK) {
    const oak = C(colour, 0.06, rng),
      iron = [0.03, 0.03, 0.034];
    for (let p = 0; p < 5; p++) b.box(x + (p + 0.5) * (w / 5), 0, z, w / 5 - 0.012, h, 0.12, dim(oak, 0.8 + 0.3 * hash2(p, 5, 974)));
    for (const y of [0.35, h / 2, h - 0.35]) b.box(x + w / 2, y, z + 0.07, w - 0.06, 0.12, 0.03, iron);
    const latchX = x + w - 0.22,
      wornIron = [0.16, 0.15, 0.13];
    b.add(U.cyl6, iron, TRS(latchX, 1.15, z + 0.1, 0.16, 0.05, 0.16, 0, Math.PI / 2));
    b.box(latchX - 0.07, 1.15, z + 0.15, 0.21, 0.035, 0.055, wornIron);
  }
  return { strappedDoor };
}
