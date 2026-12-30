/**
 * A sheet of cloth with what is sewn on it: its borders end where they are told to, a device lies on it with clean edges however few folds
 * the sheet is made of, both faces are drawn, and each corner tells the wind how it is held. Hangings, banners and flags are written with it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { FIGURES, clothSheet, sewnOn, threads } from 'roamwright/geometry/props/cloth-sheet.js';
 *
 * const into = new GeometryBuilder();
 * const outline = FIGURES.star({ wide: 0.5, high: 0.5, points: 6, inner: 0.6 });
 * clothSheet(into, {
 *   across: threads(8), down: threads(6),
 *   at: (u, v) => [2 * u, 1 - v, 0],
 *   color: () => [0.05, 0.1, 0.2],
 *   figures: sewnOn([{ outline, at: [0.5, 0.5], color: 0xf1e5bd }], 2, 1),
 * });
 * ```
 *
 * @level matter
 * @need a sheet of cloth with a star, a crescent or a figure of my own sewn on it
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { writeShared } from './shared-corners.js';

const PROUD = 0.005, // metres a device stands off its cloth
  TRIM = 0xb08d4a, // a device's colour, where none is said
  WHITE = [1, 1, 1],
  AROUND = [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
  ]; // the corners of a cell, to the right and down // prettier-ignore

/**
 * Outlines for a device on a cloth, by name: points in metres about its own middle, x across and y down the cloth. Each is told how `wide` and
 * how `high` it is. A star has `points` tips starting at `first` radians clockwise from the right. On a star or lune, `inner` is the fraction of the
 * outer radius left at the valleys or used to cut the disc. The cutting disc lies `offset` metres to the right. The two circles must cross.
 * @type {Object<string, (figure: { wide: number, high: number, points?: number, first?: number, inner?: number, offset?: number }) => number[][]>}
 */
export const FIGURES = Object.freeze({
  disc: ({ wide, high }) => ring(24, a => [(Math.sin(a) * wide) / 2, (Math.cos(a) * high) / 2]),
  diamond: ({ wide, high }) => [[0, -high / 2], [-wide / 2, 0], [0, high / 2], [wide / 2, 0]], // prettier-ignore
  bar: ({ wide, high }) => [[-wide / 2, -high / 2], [-wide / 2, high / 2], [wide / 2, high / 2], [wide / 2, -high / 2]], // prettier-ignore
  cross({ wide, high }) {
    const arm = Math.min(wide, high) * 0.13,
      [x, y] = [wide / 2, high / 2];
    return [[-arm, -y], [-arm, -arm], [-x, -arm], [-x, arm], [-arm, arm], [-arm, y], [arm, y], [arm, arm], [x, arm], [x, -arm], [arm, -arm], [arm, -y]]; // prettier-ignore
  },
  chevron: ({ wide, high }) => [[0, -high / 2], [-wide / 2, high / 6], [-wide / 2, high / 2], [0, -high / 6], [wide / 2, high / 2], [wide / 2, high / 6]], // prettier-ignore
  star: ({ wide, high, points = 5, first = -Math.PI / 2, inner = 0.42 }) =>
    Array.from({ length: points * 2 }, (_, i) => {
      const angle = first + (i * Math.PI) / points,
        out = i % 2 ? inner : 1;
      return [(Math.cos(angle) * out * wide) / 2, (Math.sin(angle) * out * high) / 2];
    }),
  lune({ wide, high, inner = 0.9, offset = wide / 6 }) {
    const radius = wide / 2,
      cut = radius * inner;
    if (!(Math.abs(radius - cut) < offset && offset < radius + cut)) throw new RangeError('The two circles of a lune must cross.');
    const meet = (radius ** 2 - cut ** 2 + offset ** 2) / (2 * offset),
      outerAngle = Math.acos(meet / radius),
      innerAngle = Math.acos((meet - offset) / cut),
      point = (x, r, a) => [x + Math.cos(a) * r, Math.sin(a) * r * (high / wide)];
    // Both tips belong to the outside arc. Return along the cut without repeating either tip.
    return [
      ...ring(25, (_, i) => point(0, radius, outerAngle + (i / 24) * 2 * (Math.PI - outerAngle))),
      ...ring(19, (_, i) => point(offset, cut, TAU - innerAngle - ((i + 1) / 20) * 2 * (Math.PI - innerAngle))),
    ];
  },
  crescent: ({ wide, high }) => [
    ...ring(17, (_, i) => {
      const a = -0.5 + (i / 16) * (Math.PI + 1);
      return [(Math.cos(a) * wide) / 2, (Math.sin(a) * high) / 2];
    }),
    ...ring(17, (_, i) => {
      const a = Math.PI + 0.72 - (i / 16) * (Math.PI + 1.44);
      return [Math.cos(a) * wide * 0.37, (Math.sin(a) * high) / 2 - high * 0.14];
    }),
  ],
});

const ring = (count, at) => Array.from({ length: count }, (_, i) => at((i / count) * TAU, i));

/**
 * What is sewn or painted on a cloth, as {@link clothSheet} takes it.
 *
 * @param {object[] | null} figures `{ shape, wide, high, points, first, inner, offset, at, turn, color, both }`: a `shape` by its name in {@link FIGURES}, or an `outline` of its own in
 *   metres about its middle, which lies `at` a share across and down. `turn` is clockwise in radians about that middle.
 * @param {number} wide Metres across the cloth.
 * @param {number} long Metres down it.
 * @returns {{ outline: number[][], color: number[], both?: boolean }[]} The outlines in shares of it.
 */
export const sewnOn = (figures, wide, long) =>
  (figures ?? []).map(
    ({ shape, outline, at: [u, v] = [0.5, 0.42], turn = 0, color = TRIM, both, wide: across = 0.4, high = across, ...details }) => {
      const pattern = outline ?? FIGURES[shape]?.({ wide: across, high, ...details }) ?? unknown(shape),
        c = Math.cos(turn),
        s = Math.sin(turn);
      // Turn the pattern in metres, before fitting it to a cloth that can be much longer than it is wide.
      return {
        outline: pattern.map(([x, y]) => [u + (c * x - s * y) / wide, v + (s * x + c * y) / long]),
        color: C(color),
        both,
      };
    },
  );
function unknown(shape) {
  throw new Error(`No figure is called "${shape}". Take one of ${Object.keys(FIGURES).join(', ')}, or give an \`outline\`.`);
}

/**
 * Where the threads of a sheet run: so many even steps from 0 to 1, with the edges of its borders among them, each once.
 *
 * @param {number} steps How many.
 * @param {number[]} [edges] Shares from 0 to 1 that must be among them.
 * @returns {number[]} From 0 to 1, rising.
 */
export function threads(steps, edges = []) {
  const near = 0.35 / steps,
    kept = edges.filter(edge => edge > 1e-6 && edge < 1 - 1e-6),
    even = Array.from({ length: steps + 1 }, (_, i) => i / steps).filter(
      (u, i) => i === 0 || i === steps || kept.every(edge => Math.abs(edge - u) > near),
    );
  return [...even, ...kept].sort((a, b) => a - b);
}

/**
 * Lays a sheet.
 *
 * @param {import('../builder/builder.js').GB} builder Where it goes; one that keeps tags (`clothBuilder`) lets the wind move it.
 * @param {object} sheet
 * @param {number[]} sheet.across Where its threads run across it, from 0 to 1 ({@link threads}).
 * @param {number[]} sheet.down And down it.
 * @param {(u: number, v: number) => number[]} sheet.at Its place by share across and down, `[x, y, z]` metres.
 * @param {(u: number, v: number) => number[]} sheet.color Its linear colour by place, taken in the middle of each cell between threads.
 * @param {(u: number, v: number) => number} [sheet.tone] How bright it is where two threads cross: how its dye has gone.
 * @param {(u: number, v: number) => number[]} [sheet.lining] The colour of its back; as its front, if not said.
 * @param {(u: number, v: number, side: number) => number} [sheet.tag] How it is held there (`clothTag`), for its front (1) and its back (-1).
 * @param {{ outline: number[][], color: number[], both?: boolean }[]} [sheet.figures] What is sewn on it, one over another: outlines in shares across and down it,
 *   and linear colours. On its front alone unless `both`.
 */
export function clothSheet(builder, { across, down, at, color, tone = () => 1, lining = color, tag = () => 0, figures = [] }) {
  const columns = across.length,
    places = down.flatMap(v => across.map(u => at(u, v))),
    facing = places.map((_, i) => faceAt(places, columns, i)),
    corners = [],
    triangles = [],
    seen = new Map(),
    put = (side, dyed, { u, v, place, n, off = 0 }) => {
      const key = `${side} ${dyed.join()} ${off} ${u} ${v}`;
      if (!seen.has(key)) {
        seen.set(key, corners.length);
        const out = off * side;
        corners.push([...place.map((value, k) => value + n[k] * out), n[0] * side, n[1] * side, n[2] * side, dim(dyed, tone(u, v)), tag(u, v, side)]); // prettier-ignore
      }
      return seen.get(key);
    },
    face = (side, spots, dyed) => {
      const known = spots.map(spot => put(side, dyed, spot));
      for (let k = 2; k < known.length; k++) triangles.push(known[0], known[side < 0 ? k : k - 1], known[side < 0 ? k - 1 : k]);
    };
  for (let row = 0; row + 1 < down.length; row++)
    for (let column = 0; column + 1 < columns; column++) {
      const cell = AROUND.map(([right, below]) => {
          const i = (row + below) * columns + column + right;
          return { u: across[column + right], v: down[row + below], place: places[i], n: facing[i] };
        }),
        middle = [(cell[0].u + cell[2].u) / 2, (cell[0].v + cell[2].v) / 2];
      face(1, cell, color(...middle));
      face(-1, cell, lining(...middle));
      // what is sewn on is cut along the threads, so that it lies in the folds and moves with them
      figures.forEach(({ outline, color: dyed, both }, order) => {
        for (const piece of piecesIn(outline, cell[0], cell[2])) {
          const spots = piece.map(([u, v]) => laidOn(cell, u, v, PROUD * (1 + order * 0.6)));
          face(1, spots, dyed);
          if (both) face(-1, spots, dyed);
        }
      });
    }
  writeShared(builder, corners, triangles, WHITE);
}

// Which way the front of a sheet looks where two of its threads cross: square to its neighbours along both.
function faceAt(places, columns, i) {
  const column = i % columns,
    [tx, ty, tz] = less(places[column < columns - 1 ? i + 1 : i], places[column ? i - 1 : i]),
    [sx, sy, sz] = less(places[i + columns < places.length ? i + columns : i], places[i >= columns ? i - columns : i]);
  return unit([sy * tz - sz * ty, sz * tx - sx * tz, sx * ty - sy * tx]);
}
const less = (to, from) => to.map((value, k) => value - from[k]);

// A place inside a cell, on the cloth that is drawn between its four corners and a little off it.
function laidOn(cell, u, v, off) {
  const right = (u - cell[0].u) / (cell[2].u - cell[0].u),
    below = (v - cell[0].v) / (cell[2].v - cell[0].v),
    shares = AROUND.map(([x, y]) => (x ? right : 1 - right) * (y ? below : 1 - below)),
    mixed = of => [0, 1, 2].map(k => shares.reduce((sum, share, i) => sum + share * cell[i][of][k], 0));
  return { u, v, place: mixed('place'), n: unit(mixed('n')), off };
}

// The pieces of an outline that lie in the cell from `least` to `most`, each without a hollow, wound as the cell is.
function piecesIn(outline, least, most) {
  const between = outline.map(([, y]) => y).filter(y => y > least.v && y < most.v),
    heights = [least.v, ...between, most.v].sort((a, b) => a - b),
    made = [];
  for (let i = 1; i < heights.length; i++) {
    const [top, foot] = [heights[i - 1], heights[i]],
      middle = (top + foot) / 2;
    if (foot - top < 1e-6) continue;
    // where the sides of the outline cross this band, from left to right, two and two
    const sides = outline
      .map((from, k) => [from, outline[(k + 1) % outline.length]])
      .filter(([from, to]) => from[1] > middle !== to[1] > middle)
      .map(([from, to]) => [top, middle, foot].map(y => from[0] + ((to[0] - from[0]) * (y - from[1])) / (to[1] - from[1])))
      .sort((one, other) => one[1] - other[1]);
    for (let k = 0; k + 1 < sides.length; k += 2) {
      const [left, right] = [sides[k], sides[k + 1]],
        band = [[left[0], top], [left[2], foot], [right[2], foot], [right[0], top]], // prettier-ignore
        piece = cutAt(cutAt(band, u => u - least.u), u => most.u - u); // prettier-ignore
      if (piece.length > 2) made.push(piece);
    }
  }
  return made;
}

// What is left of a piece where `inside` is not under nought.
function cutAt(piece, inside) {
  return piece.flatMap((from, k) => {
    const to = piece[(k + 1) % piece.length],
      [here, next] = [inside(from[0]), inside(to[0])],
      crossed = here < 0 !== next < 0 ? [from.map((value, i) => value + ((to[i] - value) * here) / (here - next))] : [];
    return here < 0 ? crossed : [from, ...crossed];
  });
}
