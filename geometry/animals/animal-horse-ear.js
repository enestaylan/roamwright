/**
 * A horse's ear: a sheet of gristle rolled near to a tube where it stands on the head, opening as it rises into a long leaf that is
 * broadest two fifths of the way up and draws in to a point bent towards the other ear's. Its edges are folded thin, its inside is
 * full of soft pale hair that hides the dark of its depth.
 *
 * @level part
 * @module
 */

import { hashNumber } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { drawStrand } from './creature-hair.js';
import { joinRows, shadeRows } from './creature-patch.js';

const GRID = [
    [4, 3],
    [5, 4],
    [10, 8],
  ], // rows and columns by the detail
  HAIRS = [0, 0, 18],
  // up the ear: half the arc its section goes round, radians, and half its breadth as a share of its greatest
  SHAPE = [
    [0, 2.75, 0.34],
    [0.14, 2.5, 0.64],
    [0.28, 2.0, 0.92],
    [0.42, 1.62, 1],
    [0.6, 1.36, 0.88],
    [0.78, 1.15, 0.6],
    [0.91, 1.0, 0.32],
    [1, 0.9, 0.03],
  ],
  SUNK = 0.16; // how much of it stands in the head

function shapeAt(t) {
  let i = 0;
  while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < t) i++;
  const [a, b] = [SHAPE[i], SHAPE[i + 1]],
    f = sstep(0, 1, (t - a[0]) / (b[0] - a[0])) * 0.4 + 0.6 * ((t - a[0]) / (b[0] - a[0]));
  return [lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}

/**
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} options In the lengths of the builder's frame.
 * @param {number[]} options.base The middle of its root, on the head.
 * @param {number[]} options.up A unit direction along it,
 * @param {number[]} options.front one its opening faces, square to that,
 * @param {number[]} options.inward and one towards the other ear, square to both.
 * @param {number} options.height
 * @param {number} options.width Its greatest breadth.
 * @param {number[]} options.outer The colours of its back,
 * @param {number[]} options.rim of its edges and its tip,
 * @param {number[]} options.inner of the hair in it,
 * @param {number[]} options.deep and of its depth.
 * @param {number} options.tag The tag of its hair.
 * @param {number} options.loose The tag of long hair.
 * @param {number} options.bone
 * @param {number} options.way 1 or -1: 1 where front × up is `inward`.
 * @param {number} detail The detail.
 */
function horseEar(builder, options, detail) {
  const { base, up, front, inward, height, width, outer, rim, inner, deep, tag, loose, bone, way } = options,
    [rows, cols] = GRID[detail],
    // a point of the sheet: t up it, s across it from -1 to 1 towards the other ear, `within` the back of it
    at = (t, s, within) => {
      const [arc, wide] = shapeAt(t),
        half = (wide * width) / 2,
        radius = half / Math.sin(Math.min(arc, Math.PI / 2)) - within,
        a = s * arc,
        // it leans out as it leaves the head and its tip bends in and forward again
        lean = 0.17 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.24 * t ** 3,
        ahead =
          (radius + within) * (1 - 0.35 * t) -
          radius * Math.cos(a) -
          0.3 * width * (1 - t) ** 5 +
          height * (0.05 * t * t - 0.1 * Math.sin(Math.PI * t) * 0.5);
      return [0, 1, 2].map(
        c =>
          base[c] + up[c] * height * (t * (1 + SUNK) - SUNK) + inward[c] * (radius * Math.sin(a) - lean * height * 0.55) + front[c] * ahead,
      );
    },
    thick = (t, s) => 0.06 * width * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - t ** 3);
  for (const face of [1, -1]) {
    const grid = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: cols + 1 }, (_, j) => {
        const t = 1 - (1 - i / rows) ** 1.15,
          s = (2 * j) / cols - 1,
          edge = Math.max(sstep(0.72, 1, Math.abs(s)), sstep(0.8, 1, t)),
          hollow = sstep(0.62, 0.1, t) * (1 - s * s),
          colour = face > 0 ? mixed(mixed(inner, deep, hollow), rim, 0.8 * edge) : mixed(outer, rim, 0.75 * edge);
        return [at(t, s, face > 0 ? thick(t, s) : 0), up, colour, tag];
      }),
    );
    shadeRows(grid, false, -way * face);
    joinRows(builder, grid, false, -way * face, [bone, bone, 1]);
  }
  // soft hair from both edges across the opening
  builder.tv = loose;
  for (let i = 0; i < HAIRS[detail]; i++) {
    const chance = k => hashNumber(i * 6.1 + k * 2.3 + 11),
      s = (i % 2 ? 1 : -1) * lerp(0.5, 0.96, chance(1)),
      t = lerp(0.14, 0.62, i / HAIRS[detail]),
      root = at(t, s, 0.05 * width),
      across = at(Math.min(1, t + (lerp(0.48, 0.86, chance(2)) * width) / height), s * lerp(0.05, 0.8, chance(3)), 0.14 * width),
      points = [0, 0.5, 1].map(u => mixed(root, across, u).map((v, c) => v + front[c] * width * 0.16 * Math.sin(Math.PI * u * 0.7)));
    drawStrand(
      builder,
      { points, outs: points.map(() => front) },
      {
        half: width * lerp(0.018, 0.034, chance(4)),
        colour: u => inner.map(v => v * lerp(0.75, 1.25, u)),
        bind: () => [bone, 1, bone, 0, 0, 0],
        soft: 0.6,
      },
    );
  }
}

export { horseEar };
