/**
 * A slide of rock come down against a cliff or a wall, a low hill of blocks highest at its back; with a mouth cleared into its front, where one
 * is wanted, and the blocks that were thrown out of it lying where they rolled.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { rockSlide } from 'roamwright/geometry/land/rock-slide.js';
 *
 * rockSlide(into, {
 *   z: 9,
 *   half: 7.5,
 *   deep: 5.5,
 *   high: 4.2,
 *   mouth: { wide: 1.7, high: 2.3, deep: 3.2 },
 *   color: 0xa88a64,
 *   random: mulberry32(1407),
 *   shapes: createUnitShapes(),
 * });
 * ```
 *
 * @level part
 * @need a cliff or a mine that has come down, and the way dug into it
 * @module
 */
import { C, TRS } from '../builder/primitives.js';

const AROUND = 6, // radians: any turn at all
  DARK = [0.03, 0.025, 0.02];

/**
 * Piles it up. Its back is toward +z and its mouth opens toward -z; the ground it lies on is level, at y 0.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {object} slide
 * @param {number} slide.z - Where its middle is, metres along z.
 * @param {number} slide.half - Half its width.
 * @param {number} slide.deep - From its foot to its back.
 * @param {number} slide.high - Its height at the back, about.
 * @param {number} [slide.blocks=70] - How many it is made of.
 * @param {{ wide: number, high: number, deep: number } | null} [slide.mouth=null] - The hole cleared into its front, metres.
 * @param {number} [slide.thrown=16] - Blocks lying before a mouth, thrown out of it.
 * @param {number} slide.color - The rock's, as 0xrrggbb.
 * @param {() => number} slide.random - Numbers from 0 to 1.
 * @param {object} slide.shapes - The unit shapes it is made of (`createUnitShapes`).
 * @param {import('../builder/builder.js').GeometryBuilder} [slide.dark=builder] - What the darkness in the mouth is added to.
 */
export function rockSlide(
  builder,
  { z: middle, half, deep, high, blocks = 70, mouth = null, thrown = 16, color, random, shapes, dark = builder },
) {
  const shade = () => C(color, 0.12, random),
    front = middle - deep * 0.5;
  for (let i = 0; i < blocks; i++) {
    const across = (random() * 2 - 1) * half,
      back = (random() * 2 - 1) * deep * 0.5,
      tall = high * (1 - Math.min(1, Math.abs(across) / half)) * (0.45 + (0.5 + back / deep) * 0.7),
      z = middle + back;
    if (mouth && Math.abs(across) < mouth.wide * 0.9 && z < front + mouth.deep + 0.8 && tall > 0.4) continue; // the way in is clear
    const size = 1.2 + random() * 2.4,
      y = Math.max(0, tall - size * 0.5);
    builder.add(
      shapes.rock,
      shade(),
      TRS(across, y, z, size, Math.max(0.6, size * 0.7), size * (0.8 + random() * 0.4), random() * AROUND, random() * 0.4),
    );
  }
  if (!mouth) return;
  // two jambs of piled blocks, a slab over them with more upon it, and the dark behind
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++)
      builder.add(
        shapes.rock,
        shade(),
        TRS(side * (mouth.wide / 2 + 0.55), k * 0.8, front + 0.4 + random() * 0.4, 1.2, 0.9, 1.3, random() * AROUND),
      );
  builder.add(shapes.rock, shade(), TRS(0, mouth.high, front + 0.6, mouth.wide + 2.2, 0.9, 1.6, 0.05));
  for (let k = 0; k < 5; k++)
    builder.add(
      shapes.rock,
      shade(),
      TRS((random() - 0.5) * 3, mouth.high + 0.6 + random() * 0.6, front + 1.2 + k * 0.5, 1.8, 1, 1.6, random() * AROUND),
    );
  dark.box(0, 0.02, front + mouth.deep / 2 + 0.4, mouth.wide, mouth.high - 0.1, mouth.deep, DARK);
  for (let i = 0; i < thrown; i++) {
    const bearing = (random() - 0.5) * 2.2,
      far = 3 + random() * 9,
      size = 0.5 + random() * 0.8,
      [x, z] = [Math.sin(bearing) * far, front - Math.cos(bearing) * far];
    builder.add(shapes.rock, shade(), TRS(x, size * 0.25, z, size, size * 0.7, size * 0.9, random() * AROUND, random()));
  }
}
