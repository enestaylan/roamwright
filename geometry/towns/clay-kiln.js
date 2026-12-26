/**
 * A potter's kiln: a round clay shell with its fire hole and an open top.
 *
 * @level whole
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Build a weathered clay updraft kiln in local coordinates, with its stokehole
 * facing +z and flue open overhead. Width, height and the linear clay colour
 * describe the finished shell; its inner surface is soot-dark.
 *
 * @param {import('../builder/builder.js').GB} kit The builder it goes into.
 * @param {object} [o]
 * @param {number} [o.radius=2] Metres from its middle to its wall.
 */
export function buildClayKiln(kit, { radius = 2, height = 2.5, colour = [0.32, 0.17, 0.09] } = {}) {
  const shape = (u, v, inner) => {
    const opening = 0.36 * Math.max(0, 1 - (v / 0.4) ** 3);
    const a = opening + u * (TAU - 2 * opening);
    const r = radius * (1.02 - 0.84 * v * v) * (1 + 0.04 * Math.sin(5 * a + v * 2) + 0.024 * Math.cos(a * 9)) - (inner ? 0.21 : 0);
    return [r * Math.sin(a), -0.45 + (height + 0.45) * v, r * Math.cos(a)];
  };
  for (const inner of [false, true])
    sampleSurface(
      kit.rubble,
      30,
      14,
      (u, v) => shape(u, v, inner),
      (u, v) => dim(colour, inner ? 0.16 : 0.84 + 0.17 * Math.sin(u * 17 + v * 9)),
      { flip: !inner, blend: true },
    );
  for (const u of [0, 1]) sampleSurface(kit.rubble, 1, 6, (thick, v) => shape(u, v * 0.4, thick), dim(colour, 0.56), { back: true });
  sampleSurface(kit.rubble, 30, 1, (u, inner) => shape(u, 1, inner), dim(colour, 0.37), { back: true });
}
