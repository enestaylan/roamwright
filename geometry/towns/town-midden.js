/**
 * A town's midden: heaps of ash and tipped earth, sherds and bones strewn over them.
 *
 * @level part
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';

/**
 * Tips a midden about the origin of two builders, some 12 m across.
 *
 * @param {{ stone: import('../builder/builder.js').GB, cloth: import('../builder/builder.js').GB }} builders The heaps go to `stone`, what lies on them to `cloth`.
 * @param {() => number} random Draws from 0 to 1.
 * @param {object} options
 * @param {Record<string, import('three').BufferGeometry>} options.shapes Unit shapes (`createUnitShapes`).
 * @param {Function} options.transform Makes a matrix, as `TRS` of the builder's primitives.
 * @param {{ ash: number[], tipped: number[], bone: number[], sherd: number[] }} options.tones Linear colours.
 */
export function tipMidden(builders, random, { shapes, transform, tones }) {
  for (let i = 0; i < 5; i++) {
    const a = random() * TAU,
      r = random() * 3.6,
      s = 2.4 + random() * 2.8;
    builders.stone.add(
      shapes.sph,
      dim(i % 2 ? tones.ash : tones.tipped, 0.82 + random() * 0.36),
      transform(Math.cos(a) * r, -0.12 * s, Math.sin(a) * r, s, s * 0.36, s * 0.8, random() * TAU),
    );
  }
  for (let i = 0; i < 34; i++) {
    const a = random() * TAU,
      radius = Math.sqrt(random()) * 6,
      y = 0.5 * Math.max(0, 1 - radius / 4.5),
      isBone = i % 4 === 0;
    if (isBone)
      builders.cloth.add(
        shapes.cyl6,
        dim(tones.bone, 0.85 + random() * 0.25),
        transform(Math.cos(a) * radius, y + 0.04, Math.sin(a) * radius, 0.05, 0.3 + random() * 0.25, 0.05, random() * TAU, Math.PI / 2),
      );
    else
      builders.cloth.box(
        Math.cos(a) * radius,
        y + 0.03,
        Math.sin(a) * radius,
        0.1 + random() * 0.2,
        0.03,
        0.08 + random() * 0.16,
        dim(tones.sherd, 0.75 + random() * 0.5),
        random() * TAU,
        (random() - 0.5) * 0.5,
      );
  }
}
