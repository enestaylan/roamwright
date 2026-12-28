/**
 * Ovens of clay: a potter's kiln, a round shell with its fire hole and an open top, and the low domed oven a household bakes its bread in.
 *
 * ```js
 * import { GB } from 'roamwright/geometry/builder/builder.js';
 * import { buildClayKiln, buildClayOven } from 'roamwright/geometry/towns/clay-kiln.js';
 *
 * const rubble = new GB(),
 *   soot = new GB();
 * buildClayKiln({ rubble }, { radius: 2, height: 2.5 });
 * buildClayOven({ clay: rubble, soot }, { x: 6, z: 2, colour: [0.5, 0.36, 0.22] });
 * ```
 *
 * @level whole
 * @need a potter's kiln, or a bread oven in a yard
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const OVEN = { sunk: 0.1, mouth: [0.55, 0.5, 0.2], sill: 0.15, soot: [0.04, 0.035, 0.03] }; // metres into the ground; its mouth's sides, metres, how high it is, its linear colour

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

/**
 * Builds a domed oven with its dark mouth toward +z, for bread, in the frame its builders stand in.
 *
 * @param {{ clay: import('../builder/builder.js').GB, soot: import('../builder/builder.js').GB }} kit What its shell and its mouth go into.
 * @param {object} [o]
 * @param {number} [o.x=0] Its middle, metres.
 * @param {number} [o.z=0]
 * @param {number} [o.width=1.9] Metres across it.
 * @param {number} [o.height=2.6] Metres of the whole dome's upright measure.
 * @param {number[]} [o.colour=[0.32, 0.17, 0.09]] The clay, linear.
 */
export function buildClayOven({ clay, soot }, { x = 0, z = 0, width = 1.9, height = 2.6, colour = [0.32, 0.17, 0.09] } = {}) {
  const [wide, tall, deep] = OVEN.mouth;
  clay.add(defaultUnitShapes().dome, colour, TRS(x, -OVEN.sunk, z, width, height, width));
  soot.box(x, OVEN.sill, z + width / 2 - deep / 4, wide, tall, deep, OVEN.soot);
}
