/**
 * A beast roasting whole on a spit: two forked uprights, the skewer laid across them, and the carcass on it. Stand it over a hearth
 * (`stoneRing`, `hearthRing`) with a fire's coals under it.
 *
 * ```js
 * import { spitRoast } from 'roamwright/geometry/props/spit-roast.js';
 *
 * spitRoast(into, { x: -2.8, z: -1.6, shapes: createUnitShapes() });
 * ```
 *
 * @level part
 * @need meat for many, cooked over an open fire
 * @module
 */
import { C, TRS, stick } from '../builder/primitives.js';

/**
 * Sets it up along x on level ground.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {object} spit
 * @param {number} [spit.x=0] - Its middle, metres.
 * @param {number} [spit.y=0] - The ground's height there.
 * @param {number} [spit.z=0]
 * @param {number} [spit.wide=2] - Between the uprights.
 * @param {number} [spit.high=1] - From the ground to the forks.
 * @param {number} [spit.size=1] - The beast, times a small goat's.
 * @param {boolean} [spit.eaten=false] - A hind leg is gone from it.
 * @param {number} [spit.wood=0x4a3826] - The uprights, as 0xrrggbb.
 * @param {number} [spit.skewer=0x6a5a48]
 * @param {number | number[]} [spit.meat=0x5a3020] - 0xrrggbb, or red, green and blue as they are drawn.
 * @param {object} spit.shapes - The unit shapes it is made of (`createUnitShapes`).
 */
export function spitRoast(
  builder,
  { x = 0, y = 0, z = 0, wide = 2, high = 1, size = 1, eaten = false, wood = 0x4a3826, skewer = 0x6a5a48, meat = 0x5a3020, shapes },
) {
  const post = C(wood),
    flesh = Array.isArray(meat) ? meat : C(meat),
    rod = y + high + 0.02;
  for (const side of [-1, 1]) {
    const foot = x + (side * wide) / 2;
    stick(builder, [foot, y, z], [foot, y + high, z], 0.035, post);
    for (const lean of [side, -side]) stick(builder, [foot, y + high - 0.05, z], [foot + lean * 0.12, y + high + 0.15, z], 0.025, post);
  }
  stick(builder, [x - wide / 2 - 0.25, rod, z], [x + wide / 2 + 0.25, rod, z], 0.03, C(skewer));
  builder.add(shapes.sph, flesh, TRS(x, rod - 0.04, z, 0.62 * size, 0.26 * size, 0.28 * size));
  builder.add(shapes.sph, flesh, TRS(x + 0.4 * size, rod - 0.08, z, 0.2 * size, 0.16 * size, 0.2 * size)); // the neck
  for (const side of eaten ? [1] : [1, -1])
    stick(
      builder,
      [x - 0.2 * size, rod - 0.06, z + side * 0.1 * size],
      [x - 0.42 * size, rod - 0.06 - 0.26 * size, z + side * 0.16 * size],
      0.05 * size,
      flesh,
    );
}
