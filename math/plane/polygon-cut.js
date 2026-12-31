/**
 * Polygons cut by one another into convex pieces: a floor round a stair's hole, a square of ground along the edge of a path. Points are
 * `[x, z]`, metres, and every outline given back runs counter-clockwise seen from above, as `polygon.js` has it. Pure arithmetic, worker-safe.
 *
 * ```js
 * const parts = convexParts([[0, 0], [8, 0], [8, 6], [4, 3], [0, 6]]); // a hollow outline as convex ones
 * const { inside, outside } = cutBy([[0, 0], [2, 0], [2, 2], [0, 2]], parts[0]);
 * ```
 *
 * @level matter
 * @need an outline cut into convex pieces, or by another outline
 * @module
 */

import { polygonArea } from './polygon.js';

const HAIR = 1e-6, // square metres under which a turn is none, and a piece nothing
  SAME = 1e-5; // metres at which two points are one

// Twice the area of the corner a, b, c: over 0 where it turns as an outline does, counter-clockwise seen from above.
const cross = (a, b, c) => (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);

/**
 * An outline without points that repeat or lie on a straight line, counter-clockwise.
 *
 * @param {number[][]} points
 * @returns {number[][]}
 */
export function cleanOutline(points) {
  let list = points.filter(([x, z], i) => {
    const [px, pz] = points[(i + points.length - 1) % points.length];
    return Math.hypot(x - px, z - pz) > SAME;
  });
  for (let again = true; again && list.length > 3; ) {
    again = false;
    for (let i = 0; i < list.length && list.length > 3; i++) {
      const before = list[(i + list.length - 1) % list.length],
        after = list[(i + 1) % list.length];
      if (Math.abs(cross(before, list[i], after)) > HAIR) continue;
      list = list.filter((_, k) => k !== i);
      again = true;
    }
  }
  return polygonArea(list) < 0 ? list.reverse() : list;
}

const within = (p, a, b, c) => cross(a, b, p) >= -HAIR && cross(b, c, p) >= -HAIR && cross(c, a, p) >= -HAIR;

/**
 * An outline as triangles.
 *
 * @param {number[][]} points Any outline that does not cross itself, whichever way it runs.
 * @returns {number[][][]}
 */
export function trianglesOf(points) {
  const left = cleanOutline(points),
    triangles = [];
  for (let guard = left.length * left.length; left.length > 3 && guard > 0; guard--) {
    let cut = -1;
    for (let i = 0; i < left.length && cut < 0; i++) {
      const a = left[(i + left.length - 1) % left.length],
        b = left[i],
        c = left[(i + 1) % left.length];
      if (cross(a, b, c) <= HAIR) continue;
      if (left.some(p => p !== a && p !== b && p !== c && within(p, a, b, c))) continue;
      cut = i;
    }
    if (cut < 0) cut = 0; // an outline that touches itself: any ear, rather than none
    const a = left[(cut + left.length - 1) % left.length],
      c = left[(cut + 1) % left.length];
    if (cross(a, left[cut], c) > HAIR) triangles.push([a, left[cut], c]);
    left.splice(cut, 1);
  }
  if (left.length === 3 && polygonArea(left) > HAIR) triangles.push(left);
  return triangles;
}

const isPoint = (p, q) => p === q,
  isPlace = (p, q) => Math.abs(p[0] - q[0]) < SAME && Math.abs(p[1] - q[1]) < SAME;

// Two convex outlines joined over the edge they share, or null where the whole would not be convex.
function joined(one, other, isSame = isPoint) {
  for (let i = 0; i < one.length; i++) {
    const a = one[i],
      b = one[(i + 1) % one.length],
      at = other.findIndex((p, k) => isSame(p, b) && isSame(other[(k + 1) % other.length], a));
    if (at < 0) continue;
    const whole = [];
    for (let k = 1; k <= one.length; k++) whole.push(one[(i + k) % one.length]);
    for (let k = 2; k < other.length; k++) whole.push(other[(at + k) % other.length]);
    const isConvex = whole.every((p, k) => cross(whole[(k + whole.length - 1) % whole.length], p, whole[(k + 1) % whole.length]) >= -HAIR);
    return isConvex ? whole : null;
  }
  return null;
}

/**
 * An outline as few convex pieces.
 *
 * @param {number[][]} points
 * @returns {number[][][]}
 */
export function convexParts(points) {
  const parts = trianglesOf(points);
  for (let i = 0; i < parts.length; i++)
    for (let k = i + 1; k < parts.length; k++) {
      const whole = joined(parts[i], parts[k]);
      if (!whole) continue;
      parts[i] = whole;
      parts.splice(k, 1);
      k = i; // whatever it touches now
    }
  return parts;
}

/**
 * Two convex pieces as one, where they share a whole edge and are convex together: what was cut by a line that parts nothing.
 *
 * @param {number[][]} one Counter-clockwise. @param {number[][]} other Counter-clockwise.
 * @returns {number[][] | null} The whole, without the corners that now lie on a straight side; null where they do not go together.
 */
export function joinedPiece(one, other) {
  const whole = joined(one, other, isPlace);
  if (!whole) return null;
  // one after the other: of two corners a hair apart either lies on the line of the other with its neighbour, and both must not go
  const corners = [...whole];
  for (let k = 0; k < corners.length && corners.length > 2; k++) {
    const [a, b, p] = [corners.at(k - 1), corners[(k + 1) % corners.length], corners[k]];
    if (Math.abs(cross(a, b, p)) <= SAME * (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)) corners.splice(k--, 1);
  }
  return corners.length > 2 ? corners : whole;
}

// On which side of the line through a and b a piece lies whole: 1 left, -1 right, 0 where the line cuts it.
function sideOf(piece, a, b) {
  const [ax, az] = a,
    [dx, dz] = [b[0] - ax, b[1] - az],
    hair = SAME * (Math.hypot(dx, dz) || 1);
  let [isLeft, isRight] = [true, true];
  for (let i = 0; i < piece.length; i++) {
    const p = piece[i],
      off = dz * (p[0] - ax) - dx * (p[1] - az);
    if (off < -hair) isLeft = false;
    else if (off > hair) isRight = false;
    if (!isLeft && !isRight) return 0;
  }
  return isLeft ? 1 : -1;
}

/**
 * What of a convex outline lies on either side of a line.
 *
 * @param {number[][]} piece Convex.
 * @param {number[]} a The line runs through `a`
 * @param {number[]} b and `b`.
 * @returns {{ left: number[][] | null, right: number[][] | null }} `left` is the side on which an outline with `a` to `b` for an edge lies; null where
 *   there is nothing.
 */
export function splitByLine(piece, a, b) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    side = sideOf(piece, a, b);
  if (side) return side > 0 ? { left: piece, right: null } : { left: null, right: piece };
  const off = piece.map(p => cross(a, b, p) / long),
    left = [],
    right = [];
  for (let i = 0; i < piece.length; i++) {
    const k = (i + 1) % piece.length,
      [d, e] = [off[i], off[k]];
    if (d >= -SAME) left.push(piece[i]);
    if (d <= SAME) right.push(piece[i]);
    if ((d > SAME && e < -SAME) || (d < -SAME && e > SAME)) {
      const share = d / (d - e),
        at = [piece[i][0] + (piece[k][0] - piece[i][0]) * share, piece[i][1] + (piece[k][1] - piece[i][1]) * share];
      left.push(at);
      right.push(at);
    }
  }
  const whole = part => (part.length > 2 && polygonArea(part) > HAIR ? part : null);
  return { left: whole(left), right: whole(right) };
}

/**
 * Cuts a convex piece by a convex outline.
 *
 * @param {number[][]} piece Convex, counter-clockwise.
 * @param {number[][]} by Convex, counter-clockwise.
 * @returns {{ inside: number[][] | null, outside: number[][][] }} Convex pieces that together are the whole.
 */
export function cutBy(piece, by) {
  // most of what is asked about lies wholly beside it
  for (let i = 0; i < by.length; i++) if (sideOf(piece, by[i], by[(i + 1) % by.length]) < 0) return { inside: null, outside: [piece] };
  const outside = [];
  let inside = piece;
  for (let i = 0; i < by.length && inside; i++) {
    const { left, right } = splitByLine(inside, by[i], by[(i + 1) % by.length]);
    if (right) outside.push(right);
    inside = left;
  }
  return inside ? { inside, outside } : { inside: null, outside: [piece] };
}

/**
 * What of an outline lies in a convex one.
 *
 * @param {number[][]} points Any outline.
 * @param {number[][]} by Convex, counter-clockwise.
 * @returns {number[][]} One outline; empty where nothing is left. A hollow outline that would fall into several comes back as one with edges that meet.
 */
export function clipTo(points, by) {
  let left = points;
  for (let i = 0; i < by.length && left.length; i++) {
    const a = by[i],
      b = by[(i + 1) % by.length],
      next = [];
    for (let k = 0; k < left.length; k++) {
      const p = left[k],
        q = left[(k + 1) % left.length],
        [d, e] = [cross(a, b, p), cross(a, b, q)];
      if (d >= -HAIR) next.push(p);
      if ((d > HAIR && e < -HAIR) || (d < -HAIR && e > HAIR)) {
        const share = d / (d - e);
        next.push([p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share]);
      }
    }
    left = next;
  }
  return left.length > 2 && Math.abs(polygonArea(left)) > HAIR ? cleanOutline(left) : [];
}

const MIDDLE = 0.4871; // of a square, where its row is crossed: beside the round numbers that corners like to lie on

/**
 * The squares of a grid that a convex outline reaches into, and none of the others of the box round it: a long one that lies aslant is
 * then filed where it is, and not in all the land beside it. Of one that ends on a line between two squares both are given.
 *
 * @param {number[][]} part Convex, `[x, z]` to each point.
 * @param {number} size The side of a square, metres.
 * @param {(i: number, j: number) => void} give Told each square by its number along x and along z.
 */
export function squaresUnder(part, size, give) {
  let [x0, x1] = [Infinity, -Infinity];
  for (const [x] of part) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
  }
  const last = Math.floor((x1 + SAME) / size);
  for (let i = Math.floor((x0 - SAME) / size); i <= last; i++) {
    const [left, right] = [i * size - SAME, (i + 1) * size + SAME];
    let [z0, z1] = [Infinity, -Infinity];
    for (let k = 0, before = part.length - 1; k < part.length; before = k++) {
      const [ax, az] = part[before],
        [bx, bz] = part[k];
      if (Math.max(ax, bx) < left || Math.min(ax, bx) > right) continue;
      const steep = bx === ax ? 0 : (bz - az) / (bx - ax),
        from = ax < left ? az + (left - ax) * steep : ax > right ? az + (right - ax) * steep : az,
        to = bx < left ? az + (left - ax) * steep : bx > right ? az + (right - ax) * steep : bz;
      z0 = Math.min(z0, from, to);
      z1 = Math.max(z1, from, to);
    }
    for (let j = Math.floor((z0 - SAME) / size), end = Math.floor((z1 + SAME) / size); j <= end; j++) give(i, j);
  }
}

/**
 * What closed lines go round, asked square by square, and cut only where it is asked for: a net of roads of a whole town costs no more than what one looks at.
 *
 * @param {number[][][]} loops Closed lines that do not cross; what is covered lies to the left of each, so that a hole runs the other way round.
 * @param {number} [size=8] The side of a square, metres.
 * @returns {{ size: number, isAt: (x: number, z: number) => boolean, partsAt: (k: number, j: number) => number[][][], runs: () => Generator<number[]> }} `partsAt` the convex pieces covered of the square that begins at
 *   `k * size`, `j * size`; `runs` goes through `[k, end, j]`, the squares that are covered in part or whole, side by side up to `end`, which is no more one of them, and
 *   `[k, end, j, true]` where they are covered whole; `isAt` says of a place whether it is covered, without cutting anything.
 */
export function squaresWithin(loops, size = 8) {
  const squares = new Map(), // of each the last of the entries that tell which stretches of the lines lie in it
    rows = new Map(), // and in each row of them the stretches themselves
    stretches = [],
    push = (into, key, value) => (into.has(key) ? into.get(key).push(value) : into.set(key, [value])),
    keyOf = (k, j) => (k + 33554432) * 67108864 + j + 33554432;
  // (a net of roads has a hundred thousand squares with a stretch or two in each: too many for a list of its own)
  let entries = new Int32Array(1024), // which stretch, and the entry of the same square before it
    filed = 0;
  function fileUnder(key, stretch) {
    if (entries.length < (filed + 1) * 2) {
      const more = new Int32Array(entries.length * 2);
      more.set(entries);
      entries = more;
    }
    entries[filed * 2] = stretch;
    entries[filed * 2 + 1] = squares.get(key) ?? -1;
    squares.set(key, filed++);
  }
  function stretchesIn(key) {
    const here = [];
    for (let e = squares.get(key) ?? -1; e >= 0; e = entries[e * 2 + 1]) here.push(stretches[entries[e * 2]]);
    return here.reverse();
  }
  for (const loop of loops)
    loop.forEach((from, i) => {
      const [a, b] = [from, loop[(i + 1) % loop.length]].sort((p, q) => p[0] - q[0] || p[1] - q[1]),
        stretch = { a, b },
        number = stretches.push(stretch) - 1;
      for (let j = Math.floor(Math.min(a[1], b[1]) / size); j <= Math.floor(Math.max(a[1], b[1]) / size); j++) {
        push(rows, j, stretch);
        for (let k = Math.floor(a[0] / size); k <= Math.floor(b[0] / size); k++) fileUnder(keyOf(k, j), number);
      }
    });
  // where the lines cross the middle of a row, one after another: whether a place of it is covered is told by how many lie before it
  const crossed = new Map();
  function crossings(j) {
    let list = crossed.get(j);
    if (list) return list;
    const z = (j + MIDDLE) * size;
    list = [];
    for (const { a, b } of rows.get(j) ?? []) if (a[1] > z !== b[1] > z) list.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]));
    crossed.set(
      j,
      list.sort((p, q) => p - q),
    );
    return list;
  }
  const isIn = (x, z) => {
      const [k, j] = [Math.floor(x / size), Math.floor(z / size)],
        list = crossings(j),
        middle = (j + MIDDLE) * size;
      let [low, high] = [0, list.length];
      while (low < high) {
        const half = (low + high) >> 1;
        if (list[half] <= x) low = half + 1;
        else high = half;
      }
      let is = low % 2 === 1;
      // and from the middle of the row to the place itself only the lines of its own square lie
      for (let e = squares.get(keyOf(k, j)) ?? -1; e >= 0; e = entries[e * 2 + 1]) {
        const one = stretches[entries[e * 2]];
        if (one.a[0] <= x && one.b[0] > x) {
          const on = heightOn(one, x);
          if (on > middle !== on > z) is = !is;
        }
      }
      return is;
    },
    isWhole = (k, j) => isIn((k + 0.5) * size, (j + 0.5) * size);
  return {
    size,
    isAt: isIn,
    partsAt(k, j) {
      const [x0, x1, z0, z1] = [k * size, (k + 1) * size, j * size, (j + 1) * size],
        key = keyOf(k, j);
      if (squares.has(key)) return slices(stretchesIn(key), x0, x1, z0, z1, isIn);
      return rows.has(j) && isWhole(k, j) ? [[[x0, z0], [x0, z1], [x1, z1], [x1, z0]]] : []; // prettier-ignore
    },
    *runs() {
      for (const [j, all] of rows) {
        const first = Math.floor(all.reduce((least, { a }) => Math.min(least, a[0]), Infinity) / size),
          last = Math.floor(all.reduce((most, { b }) => Math.max(most, b[0]), -Infinity) / size);
        let since = null; // whole squares beside one another
        for (let k = first; k <= last; k++) {
          if (!squares.has(keyOf(k, j))) {
            if (since === null && isWhole(k, j)) since = k;
            continue;
          }
          if (since !== null) yield [since, k, j, true];
          since = null;
          yield [k, k + 1, j, false];
        }
      }
    },
  };
}

/**
 * What closed lines go round, as convex pieces, square by square: a net of roads with its islands, however many holes it has.
 *
 * @param {number[][][]} loops As {@link squaresWithin} takes them.
 * @param {number} [size=8] The side of a square, metres; whole squares beside one another are one piece.
 * @returns {number[][][]}
 */
export function partsWithin(loops, size = 8) {
  const squares = squaresWithin(loops, size),
    parts = [];
  for (const [k, end, j, isWhole] of squares.runs())
    if (isWhole)
      parts.push([[k * size, j * size], [k * size, (j + 1) * size], [end * size, (j + 1) * size], [end * size, j * size]]); // prettier-ignore
    else parts.push(...squares.partsAt(k, j));
  return parts;
}

// One square of it: from each place where a line begins, ends, or leaves it to the next the lines lie one over the other.
const heightOn = ({ a, b }, x) => a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
function slices(here, x0, x1, z0, z1, isIn) {
  const stops = [x0, x1],
    parts = [];
  for (const { a, b } of here) {
    stops.push(a[0], b[0]);
    if (Math.abs(b[1] - a[1]) > SAME) for (const z of [z0, z1]) stops.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); // prettier-ignore
  }
  const along = stops.filter(x => x >= x0 && x <= x1).sort((p, q) => p - q);
  for (let i = 1; i < along.length; i++) {
    const [from, to] = [along[i - 1], along[i]],
      middle = (from + to) / 2;
    if (to - from < SAME) continue;
    const over = here
      .filter(one => one.a[0] <= middle && one.b[0] > middle && heightOn(one, middle) > z0 && heightOn(one, middle) < z1)
      .sort((p, q) => heightOn(p, middle) - heightOn(q, middle));
    let is = isIn(middle, z0 + ((over[0] ? heightOn(over[0], middle) : z1) - z0) * 0.4142);
    [null, ...over].forEach((low, n) => {
      const high = over[n];
      if (is) {
        const held = z => Math.max(z0, Math.min(z1, z)),
          [l0, l1, h0, h1] = [low ? held(heightOn(low, from)) : z0, low ? held(heightOn(low, to)) : z0, high ? held(heightOn(high, from)) : z1, high ? held(heightOn(high, to)) : z1],
          part = [[from, l0], [from, h0], [to, h1], [to, l1]].filter(([x, z], k, list) => { const [px, pz] = list[(k + 3) % 4]; return Math.hypot(x - px, z - pz) > SAME; }); // prettier-ignore
        if (part.length > 2 && polygonArea(part) > HAIR) parts.push(part);
      }
      is = !is;
    });
  }
  return parts;
}

// Whether a way ends across its line at both ends of a stretch, with no fan of corners there.
const isStraightAcross = ({ left, right }, i) => [i, i + 1].every(k => left[k].length === 1 && right[k].length === 1);
function isConvex(points) {
  const side = Math.sign(polygonArea(points));
  return side !== 0 && points.every((point, i) => cross(points.at(i - 1), point, points[(i + 1) % points.length]) * side > HAIR);
}

const ROUND = 0.6, // radians a way may bend before its outer side is rounded, not brought to a point
  STEP = 0.35; // radians of a rounded bend that are one straight piece

/**
 * The ground a way covers: a line that is so wide.
 *
 * @param {number[][]} line `[x, z]` points.
 * @param {number} width Metres.
 * @returns {{ parts: number[][][], sides: number[][][], lies: { at: number[], turn: number, along: number }[] }} Convex pieces that together are it, which overlap at sharp
 *   bends; its two sides as lines, each with the way to its left as one goes along it, as an outline has what it holds; and how each piece lies: a point of the
 *   line, how far along it that is, and the radians by which the plan is turned to have the way run along its second axis.
 */
export function wayGround(line, width) {
  const half = width / 2,
    points = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > SAME),
    // two rows of points, over the way's left and its right as one goes along it
    rows = { left: [], right: [] },
    at = (p, angle, reach) => [p[0] + Math.cos(angle) * reach, p[1] + Math.sin(angle) * reach],
    parts = [],
    lies = [],
    far = [0]; // how far along it each point is
  for (let i = 1; i < points.length; i++)
    far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  for (let i = 0; i < points.length; i++) {
    const point = points[i],
      before = i ? Math.atan2(point[1] - points[i - 1][1], point[0] - points[i - 1][0]) : null,
      after = i + 1 < points.length ? Math.atan2(points[i + 1][1] - point[1], points[i + 1][0] - point[0]) : null,
      was = before ?? after,
      now = after ?? before,
      turn = Math.atan2(Math.sin(now - was), Math.cos(now - was)),
      middle = was + turn / 2,
      reach = half / Math.max(0.35, Math.cos(turn / 2)),
      fan = [];
    if (Math.abs(turn) > ROUND) {
      const steps = Math.ceil(Math.abs(turn) / STEP);
      for (let k = 0; k <= steps; k++) fan.push(was + (turn * k) / steps);
    }
    for (const [name, side] of [
      ['left', -Math.PI / 2],
      ['right', Math.PI / 2],
    ]) {
      const isOuter = turn > 0 === side < 0;
      rows[name].push(fan.length && isOuter ? fan.map(angle => at(point, angle + side, half)) : [at(point, middle + side, reach)]);
    }
    if (!fan.length) continue;
    parts.push(cleanOutline([point, ...rows[turn > 0 ? 'left' : 'right'][i]]));
    lies.push({ at: point, turn: middle - Math.PI / 2, along: far[i] });
  }
  for (let i = 0; i + 1 < points.length; i++) {
    const [l0, l1, r0, r1] = [rows.left[i].at(-1), rows.left[i + 1][0], rows.right[i].at(-1), rows.right[i + 1][0]],
      turn = Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]) - Math.PI / 2;
    // one piece from side to side; where a fan begins at one end, the way's two halves
    const whole = [l0, l1, r1, r0];
    for (const part of isStraightAcross(rows, i) && isConvex(whole)
      ? [whole]
      : [
          [points[i], l0, l1, points[i + 1]],
          [points[i], r0, r1, points[i + 1]],
        ])
      for (const piece of convexParts(part)) {
        parts.push(piece);
        lies.push({ at: points[i], turn, along: far[i] });
      }
  }
  return { parts, lies, sides: [rows.right.flat(), rows.left.flat().reverse()] };
}

/**
 * Convex pieces cut along the lines of a grid into ones small enough to carry something at their corners, as the light on a floor.
 *
 * @param {number[][][]} parts Convex.
 * @param {number} field Metres: the longest a piece may be along x or z.
 * @returns {number[][][]}
 */
export function griddedParts(parts, field) {
  const pieces = [];
  for (const part of parts) {
    let rest = [part];
    for (const axis of [0, 1]) {
      const values = part.map(point => point[axis]),
        [low, high] = [Math.min(...values), Math.max(...values)],
        count = Math.ceil((high - low) / field);
      const done = [];
      for (let i = 1; i < count; i++) {
        const value = low + ((high - low) * i) / count,
          line = axis ? [[-1e4, value], [1e4, value]] : [[value, 1e4], [value, -1e4]]; // prettier-ignore
        rest = rest.flatMap(piece => {
          const { left, right } = splitByLine(piece, ...line);
          if (left) done.push(left);
          return right ? [right] : [];
        });
      }
      rest = [...done, ...rest];
    }
    pieces.push(...rest);
  }
  return pieces;
}
