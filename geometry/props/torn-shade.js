/**
 * A torn shade: a hunched hood, flared shoulders and a mantle that tears into points behind, its sleeves streaming. A ghost, a wraith, a shadow that
 * runs before an army. `shadeKnot` is several of them close together that shear away from one another at the hem, one shape for a stream of hundreds
 * (`createGroundStream`). It faces +z, its foot at the origin, about 2 m high. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shadeKnot } from 'roamwright/geometry/props/torn-shade.js';
 *
 * const shades = new GeometryBuilder();
 * shadeKnot(shades, { members: [[0, 0, 1], [1.8, 4, 0.83]], tones: { hem: 0xdfe5ea, fold: 0xb9c2ca, dark: 0x929da8 } }); // pale ones
 * console.log(shades.count / 3); // corners
 * ```
 *
 * @level part
 * @need ghosts, wraiths or shadows that run over the ground
 * @module
 */
import { C } from '../builder/primitives.js';

const AROUND = 10, // corners round a fold of the mantle
  // each fold from the face back: how far ahead its middle is, how high, its half breadth and its half height, metres
  FOLDS = [
    [0.82, 1.74, 0.16, 0.29],
    [0.64, 1.79, 0.28, 0.39],
    [0.28, 1.66, 0.21, 0.44],
    [0.07, 1.26, 0.67, 0.58],
    [-0.59, 1.04, 0.46, 0.74],
    [-1.35, 0.69, 0.52, 0.57],
    [-2, 0.67, 0.54, 0.42],
  ],
  // a sleeve's corners: aside, up, up again on the side it reaches with, ahead, and whether it is of the lighter cloth
  SLEEVE = [
    [0.27, 1.58, 0, 0.05, true],
    [0.32, 0.81, 0, -0.63, false],
    [0.94, 1.01, 0, 0.51, false],
    [0.87, 1.26, 0, 0.59, true],
    [0.66, 1.38, 0.32, 1.57, false],
    [1.28, 0.41, 0, -1.74, true],
    [0.98, 0.6, 0, -2.85, false],
    [0.41, 1.62, 0, -2.66, true],
  ],
  SLEEVE_FACES = [0, 1, 2, 0, 2, 3, 2, 3, 4, 1, 2, 5, 0, 3, 6, 0, 1, 7],
  TONES = { hem: 0x403a4d, fold: 0x211f2c, dark: 0x07060c, sleeve: 0x252131, cuff: 0x0a0912 };

/**
 * Lays several of them into one shape.
 *
 * @param {import('../builder/builder.js').GB} builder The builder they go into.
 * @param {object} [options]
 * @param {Array<[number, number, number]>} [options.members] Each `[aside, back, size]`: metres to its left, metres behind, and its size beside the
 *   first's 1. One alone unless told.
 * @param {{ hem?: number, fold?: number, dark?: number, sleeve?: number, cuff?: number }} [options.tones] sRGB hex: the torn points, the backs of
 *   the folds, what is under them, and the two sides of the sleeves. Night-dark unless told.
 */
export function shadeKnot(builder, { members = [[0, 0, 1]], tones = {} } = {}) {
  const paints = Object.fromEntries(Object.entries({ ...TONES, ...tones }).map(([name, hex]) => [name, C(hex)])),
    base = builder.count / 3,
    corners = [],
    middle = (members.length - 1) / 2;
  members.forEach(([aside, back, size], n) => {
    const own = n - middle, // what makes one tear otherwise than the next
      strand = (x, y, z, color) => builder.raw(aside + size * x, size * y, size * z - back, 0, 1, 0, ...color);
    FOLDS.forEach(([z, y, wide, high], j) => {
      for (let i = 0; i < AROUND; i++) {
        const angle = (i * Math.PI * 2) / AROUND,
          torn = j === FOLDS.length - 1 && i % 2 ? 2.9 + 1.4 * Math.sin(i * 4 + own) : 0,
          x = Math.cos(angle) * wide + torn * 0.21 * Math.cos(angle * 3) + 0.12 * Math.sin(j + own),
          lift = Math.sin(angle) * high + torn * (i === 3 ? 0.27 : -0.08);
        strand(x, y + lift, z - torn, paints[torn ? 'hem' : lift > 0.32 && j ? 'fold' : 'dark']);
        if (!j) continue;
        const at = builder.count / 3 - 1 - base,
          next = i === AROUND - 1 ? at - AROUND + 1 : at + 1;
        corners.push(at - AROUND, at, next, next, next - AROUND, at - AROUND);
      }
    });
    for (const side of [-1, 1]) {
      const first = builder.count / 3 - base;
      for (const [x, y, reach, z, light] of SLEEVE) strand(side * x, y + side * reach, z, paints[light ? 'sleeve' : 'cuff']);
      corners.push(...SLEEVE_FACES.map(corner => first + corner));
    }
  });
  builder.triangles(base, corners);
}
