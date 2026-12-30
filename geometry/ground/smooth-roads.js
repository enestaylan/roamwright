/**
 * Roads as they are built, from lines as a map has them: a line's corners become arcs, wide ones on a wide road and tight ones in a yard, and go on so from one row to the next where a road is
 * told in several. Worker-safe.
 *
 * ```js
 * const [road] = smoothRoads([{ line: [[0, 0], [40, 0], [70, 25]], width: 7 }]);
 * console.log(road.line.length); // the corner is an arc now
 * ```
 *
 * @level matter
 * @need roads that bend in curves, though the map tells them by a few points
 * @module
 */
const SAME = 1.2, // metres within which two ends are one place
  STRAIGHT = 0.004, // radians under which a line goes straight on
  TURN = 0.07, // radians of an arc from one of its points to the next
  LEAST = 0.3, // metres between two points of a tight one
  ASIDE = 1.1, // metres an arc leaves the corner it rounds, at the most
  GOES_ON = 1.05; // radians up to which one road is another's going on

/**
 * The radius a road's bends have.
 *
 * @param {object} road
 * @param {number} [road.width=6] How wide it is, metres: the wider, the longer its bends.
 * @param {number} [road.bend] The radius itself, metres, in place of what its width says.
 * @returns {number} Metres.
 */
export const bendOf = ({ width = 6, bend }) => bend ?? (width >= 7 ? 70 : width >= 6 ? 35 : width >= 5 ? 16 : 10);

const wayOf = (a, b) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  },
  turnOf = (u, v) => Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);

/**
 * A line with an arc at each of its corners. On the straights, points carrying heights or other values keep them even where the plan has no bend.
 *
 * @param {number[][]} line `[x, z, ...]` points; what else a point holds (its height, its width) runs evenly from one to the next.
 * @param {object} o
 * @param {(i: number) => number} o.radius The arc's at a corner, metres; less where the line leaves no room for it.
 * @param {boolean} [o.closed=false] Whether its last point goes on to its first.
 * @param {number} [o.aside=1.1] How far an arc may leave its corner, metres. @param {number} [o.share=0.499] How much of the way to the next corner an arc may take: more than half only
 *   where that one has none.
 * @returns {{ points: number[][], at: number[], far: number[] }} The points, for each how far along the old line it lies, metres, and how far along that its own points were; for a closed one
 *   the last of these is its whole length.
 */
export function roundCorners(line, { radius, closed = false, aside = ASIDE, share: most = 0.499 }) {
  const count = line.length,
    next = i => line[(i + count) % count],
    far = [0]; // how far along the line each point is
  for (let i = 0; i < count; i++) far.push(far[i] + Math.hypot(next(i + 1)[0] - line[i][0], next(i + 1)[1] - line[i][1]));
  const corners = line.flatMap((_, i) => {
    if (!closed && (!i || i === count - 1)) return [i];
    return Math.abs(turnOf(wayOf(next(i - 1), line[i]), wayOf(line[i], next(i + 1)))) > STRAIGHT ? [i] : [];
  });
  if (closed && corners.length < 3) return { points: line, at: far.slice(0, count), far };
  const whole = far[count],
    longBefore = k => {
      const [a, b] = [corners[(k + corners.length - 1) % corners.length], corners[k]];
      return far[b] - far[a] + (b <= a ? whole : 0);
    },
    points = [],
    at = [];
  // the place so far along the line, with all it holds
  function put(x, z, along) {
    const u = closed ? (along + whole) % whole : along;
    let i = 0;
    let top = count - 1;
    while (i < top) {
      const middle = (i + top + 1) >> 1;
      if (far[middle] <= u) i = middle;
      else top = middle - 1;
    }
    const share = Math.max(0, Math.min(1, (u - far[i]) / (far[i + 1] - far[i] || 1)));
    points.push([x, z, ...line[i].slice(2).map((value, n) => value + (next(i + 1)[n + 2] - value) * share)]);
    at.push(u);
  }
  // A straight line on the map can still climb over a crest or meet a side road at a known height.
  function straight(k, until) {
    if (!at.length || line[0].length === 2) return;
    const previous = corners.at(k - 1),
      end = corners[k],
      start = at.at(-1);
    for (let j = (previous + 1) % count; j !== end; j = (j + 1) % count) {
      const u = far[j];
      if (start < until ? u > start && u < until : u > start || u < until) put(line[j][0], line[j][1], u);
    }
  }
  corners.forEach((i, k) => {
    const [x, z] = line[i];
    if (!closed && (!i || i === count - 1)) {
      straight(k, far[i]);
      return put(x, z, far[i]);
    }
    const from = wayOf(next(i - 1), line[i]),
      to = wayOf(line[i], next(i + 1)),
      turn = turnOf(from, to),
      half = Math.abs(turn) / 2,
      // the arc before and the arc after have their share of the way between
      room = Math.min(longBefore(k), longBefore((k + 1) % corners.length)) * most,
      reach = Math.min(radius(i) * Math.tan(half), room, aside / Math.tan(half / 2)),
      round = reach / Math.tan(half);
    if (reach < 0.005) {
      straight(k, far[i]);
      return put(x, z, far[i]);
    }
    straight(k, far[i] - reach);
    const steps = Math.max(2, Math.ceil(Math.min(Math.abs(turn) / TURN, (round * Math.abs(turn)) / LEAST))),
      side = Math.sign(turn),
      start = [x - from[0] * reach, z - from[1] * reach],
      middle = [start[0] - from[1] * round * side, start[1] + from[0] * round * side];
    for (let n = 0; n <= steps; n++) {
      const a = (turn * n) / steps,
        [dx, dz] = [start[0] - middle[0], start[1] - middle[1]];
      put(
        middle[0] + dx * Math.cos(a) - dz * Math.sin(a),
        middle[1] + dx * Math.sin(a) + dz * Math.cos(a),
        far[i] + reach * ((2 * n) / steps - 1),
      );
    }
    return null;
  });
  if (closed) straight(0, at[0]);
  return { points, at, far };
}

/**
 * The rows of some roads by which goes on in which: at a place where several end, the two that run straightest on.
 *
 * @param {{ line: number[][], width?: number }[]} roads `[x, z]` or `[x, y, z]` points.
 * @returns {{ rows: { road: number, isBack: boolean }[], closed: boolean }[]} Each road once, in one chain; `isBack` where it runs against it.
 */
export function chainRoads(roads) {
  const ends = roads.flatMap(({ line }, road) =>
      [0, 1].map(side => {
        const [a, b] = side ? [line.at(-1), line.at(-2)] : [line[0], line[1]];
        return { road, side, x: a[0], z: a.at(-1), way: wayOf([b[0], b.at(-1)], [a[0], a.at(-1)]), width: roads[road].width ?? 6 };
      }),
    ),
    pairs = [],
    cells = new Map(),
    keyOf = (x, z) => `${Math.round(x / 4)},${Math.round(z / 4)}`;
  ends.forEach((end, i) => {
    const key = keyOf(end.x, end.z);
    cells.set(key, [...(cells.get(key) ?? []), i]);
  });
  ends.forEach((end, i) => {
    for (const dx of [-4, 0, 4])
      for (const dz of [-4, 0, 4])
        for (const k of cells.get(keyOf(end.x + dx, end.z + dz)) ?? []) {
          const other = ends[k];
          if (k <= i || Math.hypot(other.x - end.x, other.z - end.z) > SAME) continue;
          const turn = Math.abs(turnOf(end.way, [-other.way[0], -other.way[1]]));
          if (turn < GOES_ON) pairs.push({ i, k, cost: turn + Math.abs(end.width - other.width) * 0.12 });
        }
  });
  const mate = ends.map(() => -1);
  for (const { i, k } of pairs.sort((a, b) => a.cost - b.cost))
    if (mate[i] < 0 && mate[k] < 0) {
      mate[i] = k;
      mate[k] = i;
    }
  const seen = new Set(),
    chains = [];
  function follow(first) {
    const rows = [];
    let end = first; // the end by which a road is come into
    while (!seen.has(ends[end].road)) {
      const { road, side } = ends[end];
      seen.add(road);
      rows.push({ road, isBack: !!side });
      const out = mate[road * 2 + (side ? 0 : 1)];
      if (out < 0) return { rows, closed: false };
      end = out;
    }
    return { rows, closed: end === first };
  }
  ends.forEach((end, i) => mate[i] < 0 && !seen.has(end.road) && chains.push(follow(i)));
  ends.forEach((end, i) => !seen.has(end.road) && chains.push(follow(i)));
  return chains;
}

/**
 * The roads with their bends round.
 *
 * @template {{ line: number[][], width?: number, bend?: number }} Row
 * @param {Row[]} roads `line` of `[x, z]` or, once they are graded, `[x, y, z]` points; `bend` the radius of its bends, metres ({@link bendOf}).
 * @returns {Row[]} The same rows, each line with more points; two that go on in one another meet on one curve.
 */
export function smoothRoads(roads) {
  const lines = roads.map(() => null);
  for (const { rows, closed } of chainRoads(roads)) {
    const points = [],
      owner = [], // of each stretch, its row
      starts = [];
    rows.forEach(({ road, isBack }) => {
      const own = roads[road].line.map(point => [point[0], point.at(-1), ...(point.length > 2 ? [point[1]] : [])]);
      if (isBack) own.reverse();
      starts.push(points.length ? points.length - 1 : 0);
      own.slice(points.length ? 1 : 0).forEach(point => {
        points.push(point);
        owner.push(road);
      });
    });
    if (closed) points.pop();
    const { points: round, at, far } = roundCorners(points, { radius: i => bendOf(roads[owner[i] ?? owner.at(-1)]), closed }),
      whole = far.at(-1),
      // the place on the new line that lies nearest to where a row begins on the old
      ordered = round.map((point, i) => ({ point, u: at[i] })).sort((a, b) => a.u - b.u);
    rows.forEach(({ road, isBack }, k) => {
      const [from, to] = [far[starts[k]], k + 1 < rows.length ? far[starts[k + 1]] : closed ? whole : far[points.length - 1]],
        cut = u => {
          const i = ordered.findIndex(each => each.u >= u - 1e-9),
            [b, a] = [ordered[i < 0 ? 0 : i], ordered[(i < 0 ? 0 : i) - 1] ?? ordered.at(-1)],
            [ub, ua] = [i < 0 ? b.u + whole : b.u, i > 0 ? a.u : i < 0 ? ordered.at(-1).u : a.u - whole];
          if (Math.abs(ub - u) < 1e-9 || (!closed && i <= 0)) return b.point;
          const share = (u - ua) / (ub - ua || 1);
          return b.point.map((value, n) => a.point[n] + (value - a.point[n]) * share);
        },
        own = [
          cut(from),
          ...ordered.filter(({ u }) => u > from + 1e-6 && u < to - 1e-6).map(({ point }) => point),
          cut(to === whole ? 0 : to),
        ],
        line = own.map(([x, z, ...y]) => (y.length ? [x, y[0], z] : [x, z]));
      lines[road] = isBack ? line.reverse() : line;
    });
  }
  return roads.map((road, i) => ({ ...road, line: lines[i] }));
}
