/**
 * A row of columns under a beam along any line, bent as it likes: before the front of a house with a roof back to its wall, or free in a square as a screen. Columns
 * stand one by one or in pairs, on plinths and under broader heads if told, and others, slender, may stand at a gap before a door; the roof may lie on joists
 * behind a deep eave. The beam may project beyond the end columns. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layColonnade } from 'roamwright/geometry/premises/colonnade.js';
 *
 * const faces = new CityFaces();
 * const made = layColonnade({ line: [[0, 0], [8, 1], [14, 5]], high: 4.6, every: 4, overhang: 1, pair: 0.85, column: { kind: 'square', broad: 0.55 } });
 * made.build(faces);
 * layColonnade({ line: [[0, 0], [1, 0]], column: { kind: 'fluted', broad: 1, engaged: true, flutes: 28 }, beam: null }).build(faces);
 * ```
 *
 * @level part
 * @need a portico, a colonnade or a curved screen of columns
 * @module
 */
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { wornSquare } from './level-decks.js';
import { WORN, buildBlock } from './level-faces.js';

const COLUMN = Object.freeze({ kind: 'square', broad: 0.5 }),
  FLUTES = 16,
  ROOF = 0.2, // metres, how thick the roof is
  COVER = 0.03, // metres of it that are its covering, if it has one
  JOIST_OVER = 0.06, // metres from the beam's underside up to a joist's
  KINDS = ['square', 'round', 'fluted', 'slant'];

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az),
  use = (faces, { surface = 'stone', colour = 0xcdbfa4, wear = 0.35, slab }) =>
    faces.use(SURFACE[surface], C(colour), wear, stuffSeed({ surface, slab }, 11));

// The outline of a column, counter-clockwise; `[ax, az]` the way of the line it stands in.
function outlineOf({ x, z, kind, broad, ax, az, deep = broad, slant = Math.PI / 4, engaged = false, flutes = FLUTES }) {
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
  // An engaged shaft ends on the wall line. Only the half in front of it takes room.
  if (kind === 'fluted' && (!Number.isInteger(flutes) || flutes < 4 || flutes % 2))
    throw new RangeError('A fluted shaft needs an even count of at least four flutes');
  const sides = kind === 'fluted' ? flutes * 2 : 24;
  if (engaged) {
    const halfSides = sides / 2;
    return cleanOutline(
      Array.from({ length: halfSides + 1 }, (_, i) => {
        const angle = (Math.PI * i) / halfSides,
          r = kind === 'fluted' && i % 2 ? half * 0.92 : half,
          u = -Math.cos(angle) * r,
          v = Math.sin(angle) * r;
        return [x + ax * u - az * v, z + az * u + ax * v];
      }),
    );
  }
  return cleanOutline(
    Array.from({ length: sides }, (_, i) => {
      const radius = kind === 'fluted' && i % 2 ? half * 0.88 : half,
        angle = (i / sides) * Math.PI * 2;
      return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
    }),
  );
}

// The same line so many metres to its left, mitred at the bends.
function offsetOf(line, off) {
  const normals = line.slice(1).map((b, i) => {
    const a = line[i],
      length = farFrom(a, b);
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
  });
  return line.map(([x, z], i) => {
    const [p, q] = [normals[Math.max(0, i - 1)], normals[Math.min(normals.length - 1, i)]],
      [mx, mz] = [p[0] + q[0], p[1] + q[1]],
      reach = (off * 2) / (mx * mx + mz * mz);
    return [x + mx * reach, z + mz * reach];
  });
}

/**
 * @param {object} row
 * @param {number[][]} row.line `[[x, z], ...]`, the middle of the columns.
 * @param {number} [row.foot=0] The height they stand on, metres. @param {number} [row.high=4] From there to the beam's underside.
 * @param {number} [row.every=4] Metres from one, or from one pair, to the next.
 * @param {number} [row.overhang=0] Metres of beam beyond the end columns at either end, measured along its centre line.
 * @param {number} [row.pair=0] How far the two of a pair stand apart along the line; 0 for single columns.
 * @param {{ kind?: 'square' | 'round' | 'fluted' | 'slant', broad?: number, deep?: number, slant?: number, engaged?: boolean, flutes?: number }} [row.column] A `slant` one is a pier `broad` along the line and `deep` across it, turned
 *   aside by `slant` radians. Round and fluted shafts may be `engaged`: half columns on the +z side of a line running along +x.
 *   Give an even `flutes` count around the whole shaft. A line just one column wide holds a single column.
 * @param {{ high: number, out: number }} [row.plinth] The block a column, or a pair, stands on: how high, and how far it reaches out on every side.
 * @param {{ high: number, out: number }} [row.head] The columns' upper part, a square block broader by `out` on every side.
 * @param {{ kind?: string, broad?: number, out?: number }} [row.between] A third shaft between the two of a pair, `out` metres before their line.
 * @param {{ high: number, broad?: number, surface?: string, colour?: number, wear?: number }} [row.post] What stands on a column's or a pair's head and carries the beam.
 * @param {{ high?: number, deep?: number, surface?: string, colour?: number, wear?: number } | null} [row.beam] Null for shafts alone. With its own stuff, if told, are the eave, the joists and the roof too.
 * @param {{ out: number, clear?: number }} [row.eave] A broad edge round the beam, reaching so many metres before the line. It ends at the gap, `clear` metres (0) farther to either side.
 * @param {{ every?: number, wide?: number, high?: number }} [row.joists] From the beam back to the wall, under the roof, which then lies on them.
 * @param {{ surface?: string, colour?: number, wear?: number }} [row.roofing] What lies on that roof, if it is not the stuff of its underside.
 * @param {{ wide?: number, high?: number }} [row.ties] Beams on to the wall from the back edge of a roof that ends before it, one behind every stand, with open sky between them.
 * @param {{ high?: number, surface?: string, colour?: number, wear?: number }} [row.dado] The columns' lower part, up to `high`, where it is painted or clad otherwise.
 * @param {'wall' | number | null} [row.roof=null] A flat roof on the beam: back to the wall, or so many metres that way.
 * @param {{ near: number[], wide?: number, columns?: { kind?: string, broad?: number, many?: number } }} [row.gap] Where other columns stand, evenly over its breadth: before a door.
 * @param {string} [row.surface='stone'] @param {number} [row.colour] sRGB. @param {number} [row.wear=0.35]
 * @param {(point: number[]) => number[] | null} [row.wallAt] The nearest place of the wall behind it, for its roof.
 * @returns {{ columns: object[], solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }} `columns` with their
 *   `x`, `z`, `kind` and `broad`.
 */
export function layColonnade(row) {
  const {
      line,
      foot = 0,
      high = 4,
      every = 4,
      pair = 0,
      overhang = 0,
      roof = null,
      gap = null,
      dado = null,
      plinth = null,
      head = null,
      between = null,
      post = null,
      eave = null,
      joists = null,
      ties = null,
      roofing = null,
      wallAt = () => null,
    } = row,
    painted = foot + (dado?.high ?? 1.05),
    column = { ...COLUMN, ...row.column },
    beam = { high: 0.7, deep: column.broad * 1.4, ...row.beam },
    long = [0];
  for (const { kind } of [column, gap?.columns ?? {}, between ?? {}])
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
    isClear = u => middleOfGap === null || Math.abs(u - middleOfGap) > half,
    stands =
      span <= pair + column.broad + 1e-6
        ? [whole / 2]
        : Array.from({ length: count + 1 }, (_, i) => inset + ((whole - inset * 2) * i) / count),
    places = stands.flatMap(u => (pair ? [u - pair / 2, u + pair / 2] : [u])).filter(isClear),
    columns = places.map(u => ({ ...at(u), ...column })),
    // which side of the line lies away from the wall
    middle = at(whole / 2),
    behind = wallAt([middle.x, middle.z]),
    front = behind && (behind[0] - middle.x) * -middle.az + (behind[1] - middle.z) * middle.ax > 0 ? -1 : 1,
    // the plinths, the third shafts and the posts: one to a column or to a pair
    clusters = stands.filter(isClear).map(u => ({ ...at(u), long: pair + column.broad })),
    thirds = between && pair ? clusters.map(({ x, z, ax, az }) => ({ x: x - az * front * (between.out ?? 0), z: z + ax * front * (between.out ?? 0), ax, az, ...column, ...between })) : [], // prettier-ignore
    capital = foot + high - (post?.high ?? 0), // where the columns end
    neck = capital - (head?.high ?? 0);
  if (gap) {
    const { many = 2, ...look } = gap.columns ?? {};
    for (let i = 0; i < many; i++) {
      const u = middleOfGap + (many > 1 ? half * ((i / (many - 1)) * 2 - 1) : 0);
      if (u > 0 && u < whole) columns.push({ ...at(u), ...column, ...look, isPlain: true });
    }
  }
  // the beam's two edges, mitred at the bends
  const offset = off => offsetOf(line, off),
    edge = side => offset((beam.deep / 2) * side),
    [left, right] = [edge(-1), edge(1)],
    isRing = farFrom(line[0], line.at(-1)) < 0.01,
    [low, top] = [foot + high, foot + high + beam.high],
    // a beam that comes round to its start is laid piece by piece, any other in one, without a seam
    blocks = row.beam === null ? [] : isRing ? left.slice(1).map((_, i) => cleanOutline([left[i], left[i + 1], right[i + 1], right[i]])) : [cleanOutline([...left, ...right.reverse()])], // prettier-ignore
    // the eave holds the beam's front half within it, so that no two of their faces lie in one plane
    reaches = middleOfGap === null ? [[0, whole]] : [[0, middleOfGap - half - (eave?.clear ?? 0)], [middleOfGap + half + (eave?.clear ?? 0), whole]], // prettier-ignore
    eaves = !eave ? [] : reaches.filter(([from, to]) => to - from > 0.2).map(([from, to]) => {
      const part = [from, ...long.filter(u => u > from + 0.01 && u < to - 0.01), to].map(u => [at(u).x, at(u).z]);
      return cleanOutline([...part, ...offsetOf(part, eave.out * front).reverse()]);
    }), // prettier-ignore
    roofs = [],
    tied = [],
    laths = [];
  let roofTop = top - 0.05;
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
    if (joists) {
      const { every: apart = 0.7, wide = 0.12, high: tall = 0.3 } = joists,
        many = Math.max(1, Math.round((whole - wide * 2) / apart));
      roofTop = Math.min(roofTop, low + JOIST_OVER + tall + ROOF);
      for (let i = 0; i <= many; i++) {
        const { x, z } = at(wide + ((whole - wide * 2) * i) / many),
          wall = back([x, z]),
          off = wall ? farFrom([x, z], wall) : 0;
        if (off < beam.deep / 2 + 0.1) continue;
        const [dx, dz] = [((wall[0] - x) / off) * (wide / 2), ((wall[1] - z) / off) * (wide / 2)];
        laths.push(cleanOutline([[x - dz, z + dx], [x + dz, z - dx], [wall[0] + dz, wall[1] - dx], [wall[0] - dz, wall[1] + dx]])); // prettier-ignore
      }
    }
    if (ties && roof !== 'wall')
      for (const { x, z } of clusters) {
        const [from, to] = [back([x, z]), wallAt([x, z])],
          off = from && to ? farFrom(from, to) : 0;
        if (off < 0.1) continue;
        const [dx, dz] = [(to[0] - from[0]) / off, (to[1] - from[1]) / off],
          half = (ties.wide ?? 0.3) / 2,
          foot = [from[0] - dx * 0.05, from[1] - dz * 0.05]; // a little into the roof, that no gap shows between them
        tied.push(cleanOutline([[foot[0] - dz * half, foot[1] + dx * half], [foot[0] + dz * half, foot[1] - dx * half], [to[0] + dz * half, to[1] - dx * half], [to[0] - dz * half, to[1] + dx * half]])); // prettier-ignore
      }
  }
  const square = ({ x, z, ax, az }, wide, deep = wide) => cleanOutline(wornSquare(wide, deep).map(([u, v]) => [x + ax * u - az * v, z + az * u + ax * v])), // prettier-ignore
    base = foot + (plinth?.high ?? 0),
    plinths = plinth ? clusters.map(each => square(each, each.long + plinth.out * 2, column.broad + plinth.out * 2)) : [],
    posts = post ? clusters.map(each => square(each, post.broad ?? column.broad)) : [],
    shafts = [...columns, ...thirds];
  return {
    columns,
    solids: [
      ...shafts.map(each => ({
        points: outlineOf(each.engaged ? { ...each, kind: 'round' } : each.kind === 'slant' ? each : { ...each, kind: 'square' }),
        y0: foot,
        y1: each.isPlain ? low : capital,
      })),
      ...plinths.map(points => ({ points, y0: foot, y1: base, floor: true })),
      ...posts.map(points => ({ points, y0: capital, y1: low })),
      ...blocks.map(points => ({ points, y0: low, y1: top, floor: true })),
      ...roofs.filter(points => points.length > 2).map(points => ({ points, y0: roofTop - ROOF, y1: roofTop, floor: true })),
    ],
    build(faces) {
      use(faces, row);
      for (const outline of plinths) buildBlock(faces, outline, [foot, base], { worn: WORN });
      for (const each of shafts) {
        const { x, z, ax, az, kind, broad, isPlain = false } = each,
          outline = outlineOf(each),
          isThird = thirds.includes(each),
          [from, to] = isPlain ? [foot, low] : [base, neck];
        buildBlock(faces, outline, [dado ? painted : from, to]);
        if (dado) {
          use(faces, { surface: row.surface, wear: row.wear, ...dado });
          buildBlock(faces, outline, [from, painted]);
          use(faces, row);
        }
        // the head of a third shaft reaches a little over and under those beside it, for they run into each other
        if (head && !isPlain) buildBlock(faces, square(each, broad + head.out * 2), isThird ? [neck - 0.04, capital + 0.04] : [neck, capital], { worn: WORN }); // prettier-ignore
        // a plain foot and a plain head
        if (!each.engaged && kind !== 'square' && kind !== 'slant') for (const [isMade, y0, y1] of [[isPlain || !plinth, from, from + 0.12], [isPlain || !(head || post), to - 0.12, to]]) if (isMade) buildBlock(faces, outlineOf({ x, z, ax, az, kind: 'square', broad: broad * 1.15 }), [y0, y1], { worn: WORN }); // prettier-ignore
      }
      if (post) use(faces, { surface: row.surface, colour: row.colour, wear: row.wear, ...post });
      for (const outline of posts) buildBlock(faces, outline, [capital, low], { worn: WORN });
      use(faces, { surface: row.surface, colour: row.colour, wear: row.wear, ...beam });
      for (const outline of blocks) buildBlock(faces, outline, [low, top], { worn: WORN });
      for (const outline of eaves) buildBlock(faces, outline, [low - 0.04, top + 0.04], { worn: WORN });
      for (const outline of laths) buildBlock(faces, outline, [low + JOIST_OVER, roofTop - ROOF + 0.02]);
      for (const outline of roofs)
        if (outline.length > 2) buildBlock(faces, outline, [roofTop - ROOF, roofing ? roofTop - COVER : roofTop]);
      for (const outline of tied) buildBlock(faces, outline, [roofTop - 0.02 - (ties.high ?? 0.4), roofTop - 0.02], { worn: WORN });
      if (roofing) {
        use(faces, roofing);
        for (const outline of roofs) if (outline.length > 2) buildBlock(faces, outline, [roofTop - COVER, roofTop]);
      }
      faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    },
  };
}
