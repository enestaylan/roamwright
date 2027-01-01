/**
 * Sawn wood: a board or a post between two points, and a flat piece of any outline. Their edges are eased as a plane or long use leaves
 * them, their cut ends are darker than their sides, and their tone runs a little unevenly from end to end. A forged iron strap and a dressed
 * stone slab are made the same way.
 *
 * ```js
 * timber(into, [0, 0, 0], [0, 2.4, 0], { wide: 0.14, thick: 0.14 }, [0.36, 0.25, 0.15]);
 * ```
 *
 * @level matter
 * @need planks, posts and boards that look sawn, with darker ends
 * @module
 */
import { writeShared } from './shared-corners.js';
import { cross, unit } from '../../math/numbers/vectors.js';

const END_GRAIN = 0.74, // how bright a sawn end is beside the board's side
  UNEVEN = 0.05, // how far a board's tone wanders along it, either way
  FACING = 0.97, // how nearly a face must look the way another piece lies to be hidden by it
  NOTHING = [];

// Round a board, seen from its end: which corner of the section each edge point lies at, and which way it faces.
const SECTION = [
    [1, -1, 0],
    [1, 1, 0],
    [1, 1, 1],
    [-1, 1, 1],
    [-1, 1, 0],
    [-1, -1, 0],
    [-1, -1, 1],
    [1, -1, 1],
  ],
  CORNER_OF = [0, 1, 1, 2, 2, 3, 3, 0],
  CAP = [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ];

// A tone for a place along a board, the same each time for the same board.
const unevenAt = (seed, i) => {
  const wave = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return 1 + UNEVEN * 2 * (wave - Math.floor(wave) - 0.5);
};

/**
 * Lays one board, post or strap from one point to another.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[]} from The middle of one end, `[x, y, z]` metres.
 * @param {number[]} to The middle of the other.
 * @param {object} shape
 * @param {number} shape.wide Metres along `across`.
 * @param {number} shape.thick Metres the other way.
 * @param {number[]} [shape.across] Which way its breadth lies; x if not said, or z for a board that runs along x.
 * @param {number} [shape.ease=0.004] Metres its edges are taken off by; 0 leaves them sharp, for one seen from far off.
 * @param {number[]} [shape.tones=[1, 1]] How bright it is at its start and its end: a leg is dark at the foot.
 * @param {Array<number[]>} [shape.worn] Places along it where it is worn: `[share of its length, how thick it still is, how bright]`.
 * @param {number} [shape.step=0.5] Metres between the places its tone and its light are taken at; Infinity for its ends alone.
 * @param {number | number[]} [shape.end] How bright its cut ends are, or their own linear colour (the pages of a book in its covers).
 * @param {number[][]} [shape.against] The ways, as unit vectors, in which it lies against another piece: nothing is seen of it there, so no
 *   face is drawn. A leg under a top is against `[0, 1, 0]`, a rail between two legs against both ways of its run.
 * @param {number} [shape.seed=1] Which board.
 * @param {number[]} color Linear colour.
 */
export function timber(
  builder,
  from,
  to,
  { wide, thick, across, ease = 0.004, tones = [1, 1], worn = [], step = 0.5, end = END_GRAIN, against = NOTHING, seed = 1 },
  color,
) {
  const run = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    long = Math.hypot(run[0], run[1], run[2]),
    way = unit(run),
    lies = across ?? (Math.abs(way[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]),
    down = unit(cross(way, lies)), // through its thickness
    side = cross(down, way), // across its breadth
    soft = Math.min(ease, wide * 0.3, thick * 0.3, long * 0.3), // a sheet that lies flat is as long as it is thick
    corners = [],
    triangles = [],
    hidden = (x, y, z) => against.some(([ax, ay, az]) => ax * x + ay * y + az * z > FACING),
    // the faces along it, in the order SECTION goes round them, and its two ends
    shut = [hidden(...side), hidden(...down), hidden(-side[0], -side[1], -side[2]), hidden(-down[0], -down[1], -down[2])],
    started = hidden(-way[0], -way[1], -way[2]),
    ended = hidden(...way),
    first = started ? 0 : soft, // an end that is seen is eased, so its sides stop short of it
    reach = long - first - (ended ? 0 : soft);
  const put = (along, breadth, depth, normal, tone) =>
    corners.push([
      from[0] + way[0] * along + side[0] * breadth + down[0] * depth,
      from[1] + way[1] * along + side[1] * breadth + down[1] * depth,
      from[2] + way[2] * along + side[2] * breadth + down[2] * depth,
      ...normal,
      tone,
    ]);

  const parts = Math.max(1, Math.round(long / step)),
    even = Array.from({ length: parts + 1 }, (_, i) => [i / parts, 1, 1]).filter(([share]) => !worn.some(([at]) => at === share)),
    places = [...even, ...worn].sort((a, b) => a[0] - b[0]);
  // an edge is eased where both its faces are seen; towards a hidden one the board goes on to the piece it lies against
  const easedAcross = a => (shut[a > 0 ? 0 : 2] ? 0 : soft),
    easedThrough = b => (shut[b > 0 ? 1 : 3] ? 0 : soft),
    unseen = SECTION.map((_, i) => shut[i >> 1] || (i & 1 && (!soft || shut[((i >> 1) + 1) % 4])));
  for (const [i, [share, left, bright]] of places.entries()) {
    const along = first + reach * share,
      tone = (tones[0] + (tones[1] - tones[0]) * share) * bright * unevenAt(seed, i),
      halfWide = (wide / 2) * (1 - (1 - left) * 0.35),
      halfThick = (thick / 2) * left;
    for (const [a, b, turned] of SECTION)
      if (turned) put(along, a * (halfWide - easedAcross(a)), b * halfThick, [down[0] * b, down[1] * b, down[2] * b], tone);
      else put(along, a * halfWide, b * (halfThick - easedThrough(b)), [side[0] * a, side[1] * a, side[2] * a], tone);
  }
  const rings = places.length;
  for (let ring = 0; ring < rings - 1; ring++)
    for (let i = 0; i < 8; i++) {
      if (unseen[i]) continue;
      const here = ring * 8 + i,
        next = ring * 8 + ((i + 1) % 8);
      triangles.push(here, next, next + 8, here, next + 8, here + 8);
    }
  for (const last of [false, true]) {
    if (last ? ended : started) continue;
    const cap = corners.length,
      ring = last ? (rings - 1) * 8 : 0,
      facing = last ? way : [-way[0], -way[1], -way[2]],
      tone = end.length ? end : tones[last ? 1 : 0] * end,
      left = places.at(last ? -1 : 0)[1], // a tapered leg's foot is as slim as the leg is there
      halfWide = (wide / 2) * (1 - (1 - left) * 0.35),
      halfThick = (thick / 2) * left,
      triangle = (a, b, c) => (last ? triangles.push(a, b, c) : triangles.push(a, c, b));
    for (const [a, b] of CAP) put(last ? long : 0, a * (halfWide - easedAcross(a)), b * (halfThick - easedThrough(b)), facing, tone);
    triangle(cap, cap + 1, cap + 2);
    triangle(cap, cap + 2, cap + 3);
    if (soft)
      for (let i = 0; i < 8; i++) {
        if (unseen[i]) continue;
        const next = (i + 1) % 8,
          corner = cap + CORNER_OF[i],
          nextCorner = cap + CORNER_OF[next];
        triangle(ring + i, ring + next, nextCorner);
        if (corner !== nextCorner) triangle(ring + i, nextCorner, corner);
      }
  }
  const own = builder.tv;
  builder.tv = builder.tagAlong?.(way) ?? own; // a street's material turns the grain of a board that lies
  writeShared(builder, corners, triangles, color);
  builder.tv = own;
}

/**
 * Lays one timber that grew or was hewn bent: a brace, a cruck, a boat's rib. It bends smoothly through its points, in the light too.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} points Its middle line, `[x, y, z]` metres, from one end to the other.
 * @param {object} shape
 * @param {number} shape.wide Metres along `across`.
 * @param {number} shape.thick Metres the other way.
 * @param {number[]} shape.across Which way its breadth lies, a unit vector square to all of its run.
 * @param {number} [shape.ease=0.01] Metres its edges are taken off by.
 * @param {number} [shape.end] How bright its cut ends are.
 * @param {number} [shape.seed=1] Which timber.
 * @param {number[]} color Linear colour.
 */
export function bentTimber(builder, points, { wide, thick, across, ease = 0.01, end = END_GRAIN, seed = 1 }, color) {
  const soft = Math.min(ease, wide * 0.3, thick * 0.3),
    corners = [],
    triangles = [],
    ringOf = (place, a, b) => place.map((value, k) => value + across[k] * a + down[k] * b);
  let down;
  for (const [i, point] of points.entries()) {
    const way = unit(points[Math.min(i + 1, points.length - 1)].map((value, k) => value - points[Math.max(i - 1, 0)][k])),
      tone = unevenAt(seed, i);
    down = unit(cross(way, across));
    for (const [a, b, turned] of SECTION)
      corners.push([
        ...ringOf(point, a * (wide / 2 - (turned ? soft : 0)), b * (thick / 2 - (turned ? 0 : soft))),
        ...(turned ? down.map(value => value * b) : across.map(value => value * a)),
        tone,
      ]);
    if (i && i < points.length - 1) continue;
    const first = corners.length,
      facing = i ? way : way.map(value => -value);
    for (const [a, b] of SECTION.map(([a, b, turned]) => [a * (wide / 2 - (turned ? soft : 0)), b * (thick / 2 - (turned ? 0 : soft))]))
      corners.push([...ringOf(point, a, b), ...facing, end]);
    for (let k = 1; k < 7; k++) triangles.push(first, ...(i ? [first + k, first + k + 1] : [first + k + 1, first + k]));
  }
  // the first ring has its cut end after it
  const ring = i => (i ? i * 8 + 8 : 0);
  for (let i = 0; i < points.length - 1; i++)
    for (let k = 0; k < 8; k++) {
      const next = (k + 1) % 8;
      triangles.push(ring(i) + k, ring(i) + next, ring(i + 1) + next, ring(i) + k, ring(i + 1) + next, ring(i + 1) + k);
    }
  const own = builder.tv;
  builder.tv = builder.tagAlong?.(unit(points.at(-1).map((value, k) => value - points[0][k]))) ?? own;
  writeShared(builder, corners, triangles, color);
  builder.tv = own;
}

/**
 * A flat piece with any outline that nowhere bends inward: the seat of a stool, a plank cut to a round top, a slab of stone, a broken board.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} outline Its corners from above, `[x, z]` metres, in the order that turns from +z to +x.
 * @param {object} shape
 * @param {number} shape.low The height of its underside, metres.
 * @param {number} shape.high The height of its top.
 * @param {number} [shape.ease=0.004] Metres its edges are taken off by.
 * @param {number} [shape.tone=1] How bright it is.
 * @param {number} [shape.round=0] 1 where its rim is one round edge and light runs smoothly along it, 0 where it has corners.
 * @param {number} [shape.dished=0] Metres its middle is sat or trodden down.
 * @param {number[]} [shape.rim] Linear colour around the edge, as for the band between two panels of upholstery.
 * @param {boolean} [shape.easedUnder=true] Its lower edge is eased too; not so for a seat, whose underside nobody looks at.
 * @param {number[]} color Linear colour.
 */
export function flatPiece(builder, outline, { low, high, ease = 0.004, tone = 1, round = 0, dished = 0, easedUnder = true, rim }, color) {
  const n = outline.length,
    soft = Math.min(ease, (high - low) * 0.3),
    edge = rim ? rim.map(channel => channel * tone * 0.92) : tone * 0.92,
    corners = [],
    triangles = [],
    outward = outline.map(([x, z], i) => {
      const [nextX, nextZ] = outline[(i + 1) % n],
        long = Math.hypot(nextX - x, nextZ - z) || 1;
      return [-(nextZ - z) / long, (nextX - x) / long];
    }),
    // how far a corner moves in when both its sides move in by `soft`
    inset = outline.map(([x, z], i) => {
      const [ax, az] = outward[(i + n - 1) % n],
        [bx, bz] = outward[i],
        share = soft / Math.max(0.3, 1 + ax * bx + az * bz);
      return [x - (ax + bx) * share, z - (az + bz) * share];
    });
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n,
      at = corners.length;
    for (const [corner, neighbour] of [
      [i, (i + n - 1) % n],
      [next, next],
    ]) {
      const [ownX, ownZ] = outward[i],
        [nearX, nearZ] = outward[neighbour],
        nx = ownX + (nearX - ownX) * 0.5 * round,
        nz = ownZ + (nearZ - ownZ) * 0.5 * round,
        long = Math.hypot(nx, nz) || 1;
      for (const y of [low + (easedUnder ? soft : 0), high - soft])
        corners.push([outline[corner][0], y, outline[corner][1], nx / long, 0, nz / long, edge]);
    }
    triangles.push(at, at + 2, at + 3, at, at + 3, at + 1);
  }
  const middle = outline.reduce(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0]);
  for (const up of [1, -1]) {
    const cap = corners.length,
      eased = soft && (up > 0 || easedUnder);
    for (const [x, z] of eased ? inset : outline) corners.push([x, up > 0 ? high : low, z, 0, up, 0, tone]);
    corners.push([middle[0], up > 0 ? high - dished : low, middle[1], 0, up, 0, up > 0 && dished ? tone * 1.1 : tone]);
    const triangle = (a, b, c) => (up > 0 ? triangles.push(a, b, c) : triangles.push(a, c, b));
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n,
        side = i * 4 + (up > 0 ? 1 : 0);
      triangle(cap + n, cap + i, cap + next);
      if (!eased) continue;
      triangle(side, side + 2, cap + next);
      triangle(side, cap + next, cap + i);
      triangle(((i + n - 1) % n) * 4 + 2 + (up > 0 ? 1 : 0), side, cap + i);
    }
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * The outline of a round or oval piece, for `flatPiece`.
 *
 * @param {number} wide Metres across.
 * @param {number} deep Metres the other way.
 * @param {number} [sides=20] Its corners.
 * @returns {number[][]} `[x, z]` each.
 */
export const roundOutline = (wide, deep, sides = 20) =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2;
    return [(Math.sin(angle) * wide) / 2, (Math.cos(angle) * deep) / 2];
  });
