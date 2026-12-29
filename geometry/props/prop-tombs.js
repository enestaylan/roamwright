/**
 * The dead and what holds them, for any graveyard: a house tomb under its dome, and a skeleton lying in its grave, whole or pulled
 * apart. Built into a builder's `stone` (tomb) or any builder (bones), at a point and a bearing of the builder's own. Worker-safe.
 *
 * ```js
 * const tombs = createTombProps({ shapes: createUnitShapes() });
 * ```
 *
 * @level place
 * @need a graveyard: a tomb with a dome, a skeleton in an open grave
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';

/**
 * The tomb props, bound to a world's shapes.
 * @param {object} options
 * @param {object} options.shapes - The unit shapes (`createUnitShapes`).
 * @returns {object} `houseTomb(builders, random, x, y, z, side, yaw, hue)`, a tomb `side` metres a side (its stone sRGB `hue`, a pale
 * limestone if not given), and `skeleton(builder, random, x, y, z, yaw, scatter)`, `scatter` (0..1) how far it is pulled apart.
 */
export function createTombProps({ shapes }) {
  const BONE = [0.8, 0.76, 0.64], // old bone, bleached and dusty
    LIMESTONE = 0xd8cbaa; // a pale limestone

  // A house tomb: a cube of stone `size` metres on a side under a cracked dome, a dark door between two pilasters, at (x, y, z)
  // facing yaw.
  function houseTomb(builders, rng, x, y, z, size, yaw, hue = LIMESTONE) {
    const stone = C(hue, 0.08, rng),
      cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      at = (u, v) => [x + u * cos + v * sin, z - u * sin + v * cos];
    builders.stone.box(x, y, z, size, size * 0.9, size, stone, yaw);
    builders.stone.box(x, y + size * 0.9, z, size * 1.08, 0.14, size * 1.08, dim(stone, 0.9), yaw);
    builders.stone.add(shapes.sph, dim(stone, 0.86 + rng() * 0.1), TRS(x, y + size * 0.9, z, size * 0.86, size * 0.62, size * 0.86, yaw));
    const [dx, dz] = at(0, size / 2 + 0.01);
    builders.stone.box(dx, y, dz, size * 0.3, size * 0.56, 0.06, [0.02, 0.018, 0.016], yaw);
    for (const side of [-1, 1]) {
      const [px, pz] = at(side * size * 0.24, size / 2 + 0.05);
      builders.stone.box(px, y, pz, size * 0.1, size * 0.7, 0.12, dim(stone, 1.08), yaw);
    }
    const [lx, lz] = at(0, size / 2 + 0.06);
    builders.stone.box(lx, y + size * 0.6, lz, size * 0.62, size * 0.1, 0.14, dim(stone, 1.05), yaw);
  }

  // A skeleton lying on its back at (x, y, z), its head towards yaw (0: towards -z): skull and jaw, the spine, ribs curving
  // round from it, the pelvis, arms at its sides, legs and feet. `scatter` (0..1) is how far wind, dogs and diggers have pulled
  // it apart: each bone is moved up to that many metres and turned.
  function skeleton(builder, rng, x, y, z, yaw, scatter = 0) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      shade = () => dim(BONE, 0.88 + rng() * 0.18),
      // how far a bone has been pulled aside, across and along the body: up to `scatter`, any way
      pull = () => {
        const a = rng() * TAU,
          l = scatter * rng();
        return [Math.cos(a) * l, Math.sin(a) * l];
      },
      // a point `side` metres across the body and `along` metres from the crown towards the feet, `up` over the ground
      at = (side, along, up, [du, dw] = pull()) => {
        const u = side + du,
          w = along + dw;
        return [x + u * cos + w * sin, y + up, z - u * sin + w * cos];
      },
      bone = (s0, a0, s1, a1, r) => {
        const off = pull();
        stick(builder, at(s0, a0, r, off), at(s1, a1, r, off), r, shade());
      };
    builder.add(shapes.sph, shade(), TRS(...at(0, 0.11, 0.08), 0.17, 0.15, 0.21, yaw + (rng() - 0.5) * scatter * 3));
    builder.box(...at(0, 0.24, 0.02), 0.11, 0.05, 0.08, shade(), yaw);
    for (let i = 0; i < 6; i++) builder.box(...at(0, 0.3 + i * 0.093, 0.03), 0.05, 0.045, 0.07, shade(), yaw); // the spine
    for (let i = 0; i < 6; i++) {
      // each rib from the spine out to the side, sweeping back towards the feet
      const along = 0.36 + i * 0.045;
      for (const s of [-1, 1]) bone(0.02 * s, along, 0.15 * s, along + 0.07, 0.012);
    }
    builder.add(shapes.sph, shade(), TRS(...at(0, 0.88, 0.04), 0.3, 0.09, 0.17, yaw));
    for (const s of [-1, 1]) {
      bone(0.2 * s, 0.33, 0.23 * s, 0.62, 0.022); // the upper arm
      bone(0.23 * s, 0.63, 0.21 * s, 0.88, 0.017); // the forearm
      bone(0.09 * s, 0.92, 0.11 * s, 1.36, 0.028); // the thigh
      bone(0.11 * s, 1.38, 0.12 * s, 1.74, 0.022); // the shin
      builder.box(...at(0.12 * s, 1.8, 0.02), 0.07, 0.03, 0.17, shade(), yaw);
    }
  }
  return { houseTomb, skeleton };
}
