/**
 * Work of straight bars and lines that cross into figures: a lattice screen of one leaf or of many that fold, and a round of stars for a wall.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { frettedScreen, starRoundel } from 'roamwright/geometry/props/star-work.js';
 *
 * const into = new GeometryBuilder();
 * frettedScreen(into, { wide: 4, high: 1.6, leaves: 4, fold: 0.3 }); // stands folded, and by itself
 * frettedScreen(into, { wide: 0.6, high: 0.9, pattern: 'diamond', each: 0.12 }); // the grille of a confessional
 * frettedScreen(into, { wide: 2, high: 2, pattern: 'square', each: 0.25, foot: 0 }); // what a rose climbs up
 * starRoundel(into, { wide: 1.2, points: 16, skip: 6 }); // its back at the wall, its middle at the joint
 * ```
 *
 * @level part
 * @need a lattice or fretted screen, a folding screen, a grille of stars, or a round of stars on a wall
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, standing, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { WOODEN } from './plank-top.js';
import { writeShared } from './shared-corners.js';
import { sidesFor } from '../meshes/round-sides.js';

const SQUARE = Math.SQRT1_2 / 2, // half the side of the upright square whose corners lie as far out as those of the one on its corner
  ringOf = corners => corners.map((corner, i) => [corner, corners[(i + 1) % corners.length]]),
  LOW = 0.5 - SQUARE,
  HIGH = 0.5 + SQUARE;

/** The bars of one cell, `[from, to]` as shares of it. */
const CELLS = {
  star: [
    ...ringOf([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]), // prettier-ignore
    ...ringOf([[LOW, LOW], [HIGH, LOW], [HIGH, HIGH], [LOW, HIGH]]), // prettier-ignore
    [
      [0, 0],
      [LOW, LOW],
    ],
    [
      [1, 0],
      [HIGH, LOW],
    ],
    [
      [1, 1],
      [HIGH, HIGH],
    ],
    [[0, 1], [LOW, HIGH]], // prettier-ignore
  ],
  diamond: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]], // prettier-ignore
  square: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]], // prettier-ignore
};

// Bars between points of one plane, all of one tone: where two cross, neither is seen before the other.
function lattice(builder, bars, { broad, thick, edges }, color) {
  const [corners, triangles] = [[], []],
    half = broad / 2,
    four = (points, [nx, ny, nz], tone) => {
      const at = corners.length;
      for (const point of points) corners.push([...point, nx, ny, nz, tone]);
      triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
    };
  for (const [[ax, ay], [bx, by]] of bars) {
    const long = Math.hypot(bx - ax, by - ay),
      [sx, sy] = [(-(by - ay) / long) * half, ((bx - ax) / long) * half],
      z = thick / 2,
      flat = [
        [ax - sx, ay - sy],
        [bx - sx, by - sy],
        [bx + sx, by + sy],
        [ax + sx, ay + sy],
      ];
    four(flat.map(([x, y]) => [x, y, z]), [0, 0, 1], 1); // prettier-ignore
    four(flat.toReversed().map(([x, y]) => [x, y, -z]), [0, 0, -1], 1); // prettier-ignore
    if (edges)
      for (const [from, to, way] of [
        [flat[0], flat[1], -1],
        [flat[2], flat[3], 1],
      ])
        four([[...from, -z], [...to, -z], [...to, z], [...from, z]], [(sx / half) * way, (sy / half) * way, 0], 0.8); // prettier-ignore
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * A screen of bars in frames, its leaves side by side and turned one against the next by `fold`. Whole figures only: `each` gives way a little.
 * Joints: `leaves`, the middle of each at its foot; `top`, the middle of its upper edge.
 */
export const frettedScreen = definePart(
  'frettedScreen',
  {
    wide: [2, 0.1, 60, 'm'], // as it stands, folded
    high: [1.6, 0.1, 12, 'm'],
    leaves: [1, 1, 80],
    fold: [0, 0, 1.3, 'radians'], // of each leaf, out of the line they stand in
    pattern: ['star'], // 'diamond' or 'square'
    each: [0.34, 0.03, 3, 'm'], // the breadth of one figure
    broad: [0.022, 0.002, 0.3, 'm'], // of a bar
    thick: [0.016, 0.002, 0.3, 'm'],
    frame: [0.05, 0.005, 0.5, 'm'],
    foot: [0.18, 0, 4, 'm'], // the height of the closed board under the bars; 0 for none
    ...WOODEN,
  },
  (into, own) => {
    const { wide, high, leaves, fold, pattern, each, broad, thick, frame, foot, wood, detail } = own,
      cell = CELLS[pattern],
      run = wide / leaves,
      leaf = run / Math.cos(fold);
    if (!cell) throw new Error(`A screen's pattern is ${Object.keys(CELLS).join(', ')}, not "${pattern}".`);
    const low = foot ? foot + frame : frame,
      field = [leaf - frame * 2, high - frame - low];
    if (Math.min(...field) <= 0) throw new Error(`A leaf ${leaf.toFixed(2)} by ${high} m has no room for bars in a frame of ${frame} m.`);
    const [columns, rows] = field.map(size => Math.max(1, Math.round(size / each))),
      [across, up] = [field[0] / columns, field[1] / rows],
      bars = [];
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++)
        for (const bar of cell) {
          // the grid's first lines are the frame's own
          if (pattern === 'square' && ((bar[1][0] && !row) || (bar[1][1] && !column))) continue;
          bars.push(bar.map(([x, y]) => [-field[0] / 2 + (column + x) * across, low + (row + y) * up]));
        }
    const placeOf = i => [(i + 0.5) * run - wide / 2, 0, 0, fold * (i % 2 ? 1 : -1)];
    within(into, 'wood', own, builder => {
      const bench = joinersBench(builder, own, wood);
      for (let i = 0; i < leaves; i++)
        within(builder, 'wood', { at: standing(...placeOf(i)) }, () => {
          const x = leaf / 2 - frame / 2,
            deep = Math.max(thick * 1.6, frame * 0.6),
            rail = y => bench.board([-x + frame / 2, y, 0], [x - frame / 2, y, 0], frame, deep, { across: [0, 1, 0] });
          for (const side of [-x, x]) bench.board([side, 0, 0], [side, high, 0], frame - 0.002, deep);
          rail(high - frame / 2);
          rail(low - frame / 2);
          if (foot)
            bench.board([-x + frame / 2, foot / 2, 0], [x - frame / 2, foot / 2, 0], foot, deep * 0.5, { across: [0, 1, 0], tone: 0.94 });
          lattice(builder, bars, { broad, thick, edges: !detail }, C(wood));
        });
    });
    return {
      leaves: Array.from({ length: leaves }, (_, i) => {
        const [x, y, z, turn] = placeOf(i);
        return standAt(own, [x, y, z], leaf, frame, { turn, high });
      }),
      top: standAt(own, [0, high, 0], wide, frame),
    };
  },
);

/** A round on a wall with a star of straight lines in it, and nothing written: its middle at the joint, its back at the wall. Joint: `face`. */
export const starRoundel = definePart(
  'starRoundel',
  {
    wide: [1.2, 0.05, 20, 'm'],
    points: [16, 3, 48],
    skip: [6, 1, 23], // each point is joined to the one so many further on
    rings: [2, 0, 6], // that run round inside its rim
    thick: [0.035, 0.004, 0.5, 'm'],
    line: [0.018, 0.001, 0.3, 'm'],
    of: ['wood'],
    color: [0x2c4a43],
    figure: [0xc4a264],
  },
  (into, own) => {
    const { wide, points, skip, rings, thick, line, of, color, figure, detail } = own,
      radius = wide / 2,
      sides = Math.max(24, sidesFor(radius, detail)),
      round = (at, count = sides) =>
        Array.from({ length: count }, (_, i) => [Math.sin((i / count) * TAU) * at, Math.cos((i / count) * TAU) * at]),
      shape = { closed: true, over: thick + line * 0.4, solid: !detail };
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        rim = round(radius);
      corners.push([0, 0, thick, 0, 0, 1, 1]);
      for (const [x, y] of rim)
        corners.push([x, y, thick, 0, 0, 1, 1], [x, y, thick, x / radius, y / radius, 0, 0.8], [x, y, 0, x / radius, y / radius, 0, 0.7]);
      for (let i = 0; i < sides; i++) {
        const [a, b] = [1 + i * 3, 1 + ((i + 1) % sides) * 3]; // clockwise, as it is seen
        triangles.push(0, b, a, a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
      }
      writeShared(builder, corners, triangles, C(color));
    });
    within(into, 'polished', own, builder => {
      const gold = C(figure),
        inner = radius - line * (1 + rings * 2.4),
        tips = round(inner, points);
      paintedLine(builder, round(radius - line / 2), { ...shape, wide: line }, gold);
      for (let i = 0; i < rings; i++) paintedLine(builder, round(radius - line * (2.4 + i * 2.4)), { ...shape, wide: line * 0.5 }, gold);
      for (let i = 0; i < points; i++)
        paintedLine(builder, [tips[i], tips[(i + skip) % points]], { ...shape, closed: false, wide: line * 0.7 }, gold);
    });
    return { face: standAt(own, [0, 0, thick], wide * 0.7, undefined, { high: wide * 0.7 }) };
  },
);
