/**
 * Sheet metal and tube: plates folded into cases, and pipes bent to a line with their corners rounded. What a kitchen, a laboratory, a
 * locker, a rack or a steel chair is made from. All of one piece is of one tone, as rolled metal is, and not board by board as wood.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { C } from 'roamwright/geometry/builder/primitives.js';
 * import { metalBench } from 'roamwright/geometry/props/sheet-metal.js';
 *
 * const { casing, tube } = metalBench(new GeometryBuilder(), { seed: 1, detail: 0 }, 0xb4b8ba);
 * casing([-0.3, 0, -0.3], [0.3, 0.85, 0.3]); // a case of sheet steel
 * tube([[-0.3, 0.9, 0.3], [-0.3, 1, 0.4], [0.3, 1, 0.4], [0.3, 0.9, 0.3]], { thick: 0.025, bend: 0.04 }); // a rail before it
 * ```
 *
 * @level matter
 * @need a case of sheet metal, a pipe bent to a line, for a kitchen, a laboratory, a rack or a chair of my own
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { bentPath } from '../shapes/bent-path.js';
import { timber } from './timber.js';
import { bentRod } from './turned.js';

/** Brushed steel, a painted steel frame and black rubber, 0xrrggbb: what the parts of a kitchen and a laboratory are unless told. */
export const STEEL = 0xaeb3b5,
  RUBBER = 0x1c1d1e;

const EASE = 0.0015, // metres a folded edge is rounded by
  STRAY = 0.05, // how far the tone of one piece may be from another's, all told
  WHITEST = 0.95, // white paint, with what a plate's tone wanders along it on top
  BENDS = [4, 2, 1], // straight pieces to a quarter turn of a pipe: near, across a room, far
  FACES_ROUND = [10, 6, 4]; // of a pipe: near, across a room, far

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  length = a => Math.hypot(a[0], a[1], a[2]);

// A way that lies along no stretch of a line: square to the plane it is bent in, or to a straight one.
function beside(points) {
  const first = unit(minus(points[1], points[0]));
  for (let i = 2; i < points.length; i++) {
    const across = cross(first, unit(minus(points[i], points[i - 1])));
    if (length(across) > 0.05) return unit(across);
  }
  return Math.abs(first[0]) < 0.7 ? [1, 0, 0] : [0, 0, 1];
}

/**
 * A metalworker's bench: cuts plates, folds cases and bends pipes of one metal.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of the metal.
 * @param {{ seed: number, detail: number }} own What the part was told.
 * @param {number} color The metal or its paint, 0xrrggbb.
 * @returns {{ plate: Function, casing: Function, tube: Function, chance: () => number }} `plate(from, to, wide, thick, more)` lays a plate as
 *   `timber` takes it; `casing(low, high, more)` a case between two corners, `more.against` the sides that nobody sees; `tube(points,
 *   { thick, bend, closed, sunk })` a pipe. `more.tone` is how bright a piece is beside the rest, `chance` the part's own stream.
 */
export function metalBench(builder, { seed, detail }, color) {
  const chance = mulberry32(seed),
    metal = C(color),
    toned = tone => {
      const own = tone * (1 - STRAY / 2 + STRAY * chance());
      return metal.map(value => Math.min(WHITEST, value * own));
    },
    plate = (from, to, wide, thick, { tone = 1, ease = detail ? 0 : EASE, end = 1, ...more } = {}) =>
      timber(builder, from, to, { wide, thick, ease, end, step: Infinity, ...more }, toned(tone));
  return {
    chance,
    plate,
    casing(low, high, more) {
      const [x, z] = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
      plate([x, low[1], z], [x, high[1], z], high[0] - low[0], high[2] - low[2], more);
    },
    tube(points, { thick = 0.025, bend = 0, closed = false, sunk = false, tone = 1 } = {}) {
      const line = bend ? bentPath(points, { radius: bend, steps: BENDS[detail], closed }) : points;
      bentRod(builder, line, { thick, across: beside(points), sides: FACES_ROUND[detail], closed, sunk }, toned(tone));
    },
  };
}
