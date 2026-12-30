/**
 * A row of columns under a beam along any line, bent as it likes: before the front of a house with a roof back to its wall, or free in a square as a screen. Columns
 * stand one by one or in pairs, and others, slender, may stand at a gap before a door. The beam may project beyond the end columns. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layColonnade } from 'roamwright/geometry/premises/colonnade.js';
 *
 * const faces = new CityFaces();
 * const made = layColonnade({ line: [[0, 0], [8, 1], [14, 5]], high: 4.6, every: 4, overhang: 1, pair: 0.85, column: { kind: 'square', broad: 0.55 } });
 * made.build(faces);
 * ```
 *
 * @level part
 * @need a portico, a colonnade or a curved screen of columns
 * @module
 */
import { OPEN_SKY, SURFACE, stuffSeed } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { wornSquare } from './level-decks.js';
import { WORN, buildBlock } from './level-faces.js';

const COLUMN = Object.freeze({ kind: 'square', broad: 0.5 }),
  FLUTES = 16,
  KINDS = ['square', 'round', 'fluted', 'slant'];

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az),
  use = (faces, { surface = 'stone', colour = 0xcdbfa4, wear = 0.35, slab }) =>
    faces.use(SURFACE[surface], C(colour), wear, stuffSeed({ surface, slab }, 11));

// The outline of a column, counter-clockwise; `[ax, az]` the way of the line it stands in.
function outlineOf({ x, z, kind, broad, ax, az, deep = broad, slant = Math.PI / 4 }) {
  const half = broad / 2;
  if (kind === 'slant' || kind === 'square') {
    const skew = kind === 'slant' ? Math.tan(slant) : 0;
    return cleanOutline(
      wornSquare(broad, kind === 'slant' ? deep : broad).map(([u, v]) => {
        const along = u + skew * v;
        return [x + ax * along - az * v, z + az * along + ax * v];
      }),
    );
  }
  const sides = kind === 'fluted' ? FLUTES * 2 : 24;
  return cleanOutline(
    Array.from({ length: sides }, (_, i) => {
      const radius = kind === 'fluted' && i % 2 ? half * 0.88 : half,
        angle = (i / sides) * Math.PI * 2;
      return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
    }),
  );
}

/**
 * @param {object} row
 * @param {number[][]} row.line `[[x, z], ...]`, the middle of the columns.
 * @param {number} [row.foot=0] The height they stand on, metres. @param {number} [row.high=4] From there to the beam's underside.
 * @param {number} [row.every=4] Metres from one, or from one pair, to the next.
 * @param {number} [row.overhang=0] Metres of beam beyond the end columns at either end, measured along its centre line.
 * @param {number} [row.pair=0] How far the two of a pair stand apart along the line; 0 for single columns.
 * @param {{ kind?: 'square' | 'round' | 'fluted' | 'slant', broad?: number, deep?: number, slant?: number }} [row.column] A `slant` one is a pier `broad` along the line and `deep` across it, turned
 *   aside by `slant` radians.
 * @param {{ high?: number, deep?: number }} [row.beam]
 * @param {{ high?: number, surface?: string, colour?: number, wear?: number }} [row.dado] The columns' lower part, up to `high`, where it is painted or clad otherwise.
 * @param {'wall' | number | null} [row.roof=null] A flat roof on the beam: back to the wall, or so many metres that way.
 * @param {{ near: number[], wide?: number, columns?: { kind?: string, broad?: number, many?: number } }} [row.gap] Where other columns stand, evenly over its breadth: before a door.
 * @param {string} [row.surface='stone'] @param {number} [row.colour] sRGB. @param {number} [row.wear=0.35]
 * @param {(point: number[]) => number[] | null} [row.wallAt] The nearest place of the wall behind it, for its roof.
 * @returns {{ columns: object[], solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }} `columns` with their
 *   `x`, `z`, `kind` and `broad`.
 */
export function layColonnade(row) {
  const { line, foot = 0, high = 4, every = 4, pair = 0, overhang = 0, roof = null, gap = null, dado = null, wallAt = () => null } = row,
    painted = foot + (dado?.high ?? 1.05),
    column = { ...COLUMN, ...row.column },
    beam = { high: 0.7, deep: column.broad * 1.4, ...row.beam },
    long = [0];
  for (const { kind } of [column, gap?.columns ?? {}])
    if (kind && !KINDS.includes(kind)) throw new TypeError(`A column is ${KINDS.join(', ')} (it is "${kind}")`);
  for (let i = 1; i < line.length; i++) long.push(long[i - 1] + farFrom(line[i - 1], line[i]));
  const whole = long.at(-1),
    span = whole - 2 * overhang;
  if (overhang < 0 || (overhang && span < 2 * (pair + column.broad)))
    throw new RangeError('The overhang must leave room for both end supports');
  const at = u => {
      let i = 1;
      while (i + 1 < line.length && u > long[i]) i++;
      const [a, b] = [line[i - 1], line[i]],
        share = (u - long[i - 1]) / (long[i] - long[i - 1]),
        [ax, az] = [(b[0] - a[0]) / (long[i] - long[i - 1]), (b[1] - a[1]) / (long[i] - long[i - 1])];
      return { x: a[0] + (b[0] - a[0]) * share, z: a[1] + (b[1] - a[1]) * share, ax, az };
    },
    count = Math.max(1, Math.round(span / every)),
    middleOfGap = gap && line.slice(1).reduce((best, _, i) => {
      const [a, b] = [line[i], line[i + 1]],
        length = long[i + 1] - long[i],
        u = Math.max(0, Math.min(length, ((gap.near[0] - a[0]) * (b[0] - a[0]) + (gap.near[1] - a[1]) * (b[1] - a[1])) / length)),
        { x, z } = at(long[i] + u),
        off = farFrom([x, z], gap.near);
      return !best || off < best.off ? { off, u: long[i] + u } : best;
    }, null)?.u, // prettier-ignore
    half = (gap?.wide ?? 4) / 2,
    inset = overhang + pair / 2 + column.broad / 2,
    places = Array.from({ length: count + 1 }, (_, i) => inset + ((whole - inset * 2) * i) / count)
      .flatMap(u => (pair ? [u - pair / 2, u + pair / 2] : [u]))
      .filter(u => middleOfGap === null || Math.abs(u - middleOfGap) > half),
    columns = places.map(u => ({ ...at(u), ...column }));
  if (gap) {
    const { many = 2, ...look } = gap.columns ?? {};
    for (let i = 0; i < many; i++) {
      const u = middleOfGap + (many > 1 ? half * ((i / (many - 1)) * 2 - 1) : 0);
      if (u > 0 && u < whole) columns.push({ ...at(u), ...column, ...look });
    }
  }
  // the beam's two edges, mitred at the bends
  const normals = line.slice(1).map((b, i) => {
      const a = line[i],
        length = farFrom(a, b);
      return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    }),
    edge = side =>
      line.map(([x, z], i) => {
        const [p, q] = [normals[Math.max(0, i - 1)], normals[Math.min(normals.length - 1, i)]],
          [mx, mz] = [p[0] + q[0], p[1] + q[1]],
          reach = ((beam.deep / 2) * side * 2) / (mx * mx + mz * mz);
        return [x + mx * reach, z + mz * reach];
      }),
    [left, right] = [edge(-1), edge(1)],
    [low, top] = [foot + high, foot + high + beam.high],
    blocks = left.slice(1).map((_, i) => cleanOutline([left[i], left[i + 1], right[i + 1], right[i]])),
    roofs = [];
  if (roof !== null) {
    const back = point => {
      const wall = wallAt(point);
      if (!wall || roof === 'wall') return wall;
      const off = farFrom(point, wall) || 1;
      return [point[0] + ((wall[0] - point[0]) * roof) / off, point[1] + ((wall[1] - point[1]) * roof) / off];
    };
    const steps = Math.max(1, Math.round(whole / 2)),
      rows = Array.from({ length: steps + 1 }, (_, i) => at((whole * i) / steps)).map(({ x, z }) => [[x, z], back([x, z])]);
    for (let i = 0; i < steps; i++) {
      const [[a, a2], [b, b2]] = [rows[i], rows[i + 1]];
      if (a2 && b2 && farFrom(a, a2) + farFrom(b, b2) > 0.4) roofs.push(cleanOutline([a, b, b2, a2]));
    }
  }
  return {
    columns,
    solids: [
      ...columns.map(each => ({ points: outlineOf(each.kind === 'slant' ? each : { ...each, kind: 'square' }), y0: foot, y1: low })),
      ...blocks.map(points => ({ points, y0: low, y1: top, floor: true })),
      ...roofs.filter(points => points.length > 2).map(points => ({ points, y0: top - 0.25, y1: top - 0.05, floor: true })),
    ],
    build(faces) {
      use(faces, row);
      for (const each of columns) {
        const { x, z, ax, az, kind, broad } = each,
          outline = outlineOf(each);
        buildBlock(faces, outline, [dado ? painted : foot, low]);
        if (dado) {
          use(faces, { surface: row.surface, wear: row.wear, ...dado });
          buildBlock(faces, outline, [foot, painted]);
          use(faces, row);
        }
        // a plain foot and a plain head
        if (kind !== 'square' && kind !== 'slant') for (const [from, to] of [[foot, foot + 0.12], [low - 0.12, low]]) buildBlock(faces, outlineOf({ x, z, ax, az, kind: 'square', broad: broad * 1.15 }), [from, to], { worn: WORN }); // prettier-ignore
      }
      for (const outline of blocks) buildBlock(faces, outline, [low, top], { worn: WORN });
      for (const outline of roofs) if (outline.length > 2) buildBlock(faces, outline, [top - 0.25, top - 0.05]);
      faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    },
  };
}
