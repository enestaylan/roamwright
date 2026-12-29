/**
 * The heights of a net of roads: even along their length, smooth over what the land does in short waves, and the two carriageways of one road side by side at one
 * height. A road goes before all that joins it: the paths that come up to it are graded after it, with its heights as their pins (`gradeWays`).
 *
 * ```js
 * const roads = gradeRoads({
 *   heightAt: (x, z) => x * 0.05 + Math.sin(z * 0.2),
 *   roads: [{ line: [[0, 0], [0, 90]], isOneWay: true }, { line: [[10, 90], [10, 0]], isOneWay: true }],
 * });
 * roads[0].line; // [[0, y, 0], [0, y, 6], ...]
 * roadHeights(roads)(1, 30); // the first one's there
 * ```
 *
 * @level matter
 * @need roads of a map laid evenly over a slope, with both carriageways at one height
 * @module
 */

const MEET = 0.6, // metres at which points of two roads are one
  ALIKE = 0.94, // cosine of the most two carriageways of one road may turn from each other
  FILED = 16, // metres, of the squares its pieces are filed in
  CLOSE = 16, // metres between the edges of two roads under which they are kept from standing far over each other
  LEVEL = 5, // metres between them that are level still
  BANKED = 2.8, // metres past that for one that the one may lie over the other
  EVEN = 40, // how much a change of slope from one piece to the next counts against the rest
  ROUNDS = 600,
  SETTLED = 1e-4;

// The pieces of all lines, asked for the nearest place of each line that comes within `reach` metres of a place: the two nodes it lies between and how far along.
function filedLines(lines, reach) {
  const cells = new Map(),
    placeOf = n => Math.floor(n / FILED);
  lines.forEach((points, index) => {
    for (let k = 0; k + 1 < points.length; k++) {
      const [a, b] = [points[k], points[k + 1]],
        [x0, x1, z0, z1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)];
      for (let i = placeOf(x0 - reach); i <= placeOf(x1 + reach); i++)
        for (let j = placeOf(z0 - reach); j <= placeOf(z1 + reach); j++) {
          const key = i * 65536 + j;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push({ index, a, b });
        }
    }
  });
  return ({ x, z }) => {
    const nearest = new Map();
    for (const { index, a, b } of cells.get(placeOf(x) * 65536 + placeOf(z)) ?? []) {
      const [dx, dz] = [b.x - a.x, b.z - a.z],
        long = Math.hypot(dx, dz) || 1e-9,
        share = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (long * long))),
        away = Math.hypot(x - a.x - dx * share, z - a.z - dz * share);
      if (away <= reach && !(nearest.get(index)?.away <= away)) nearest.set(index, { a, b, share, away, way: [dx / long, dz / long] });
    }
    return nearest;
  };
}

/**
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The land, metres.
 * @param {{ line: number[][], isOneWay?: boolean, width?: number }[]} options.roads Lines of `[x, z]`; those with a point in common are joined there. With a `width`, metres, two that run
 *   close by each other lie so near in height that a bank finds room between them.
 * @param {{ x: number, z: number, y: number }[]} [options.pins=[]] Points whose height is known.
 * @param {number} [options.every=6] Metres from one height to the next along a road.
 * @param {number} [options.soft=14] Metres over which waves of the land are smoothed.
 * @param {number} [options.abreast=20] Metres up to which two one-way roads that run side by side are one road, level across.
 * @returns {{ line: number[][] }[]} For each road its points as `[x, y, z]`, more of them than were given.
 */
export function gradeRoads({ heightAt, roads, pins = [], every = 6, soft = 14, abreast = 20 }) {
  const cells = new Map(),
    nodes = [];
  function nodeAt(x, z) {
    const [i, j] = [Math.floor(x / MEET), Math.floor(z / MEET)];
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const node of cells.get(`${a},${b}`) ?? []) if (Math.hypot(node.x - x, node.z - z) < MEET) return node;
    const pin = pins.find(each => Math.hypot(each.x - x, each.z - z) < MEET),
      land = heightAt(x, z),
      node = { x, z, land, y: pin?.y ?? land, isFixed: !!pin, isPinned: !!pin, links: [], asked: [] },
      key = `${i},${j}`;
    nodes.push(node);
    cells.set(key, [...(cells.get(key) ?? []), node]);
    return node;
  }
  const lines = roads.map(({ line }) =>
    line.flatMap(([x, z], i) => {
      if (!i) return [nodeAt(x, z)];
      const [ax, az] = line[i - 1],
        count = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az) / every));
      return Array.from({ length: count }, (_, k) => nodeAt(ax + ((x - ax) * (k + 1)) / count, az + ((z - az) * (k + 1)) / count));
    }),
  );
  for (const points of lines)
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      if (a === b) continue;
      const long = Math.max(0.5, Math.hypot(a.x - b.x, a.z - b.z));
      a.links.push({ to: b, long });
      b.links.push({ to: a, long });
    }
  // What is asked of the heights besides: that so much of each of a few nodes together come to nought, or to no more than `most`.
  function ask(those, shares, weight, most = 0) {
    const asked = { those, shares, weight, most };
    those.forEach((node, k) => shares[k] && node.asked.push({ asked, share: shares[k] }));
  }
  // where three follow each other, that the slope goes on
  for (const all of lines) {
    const points = all.filter((node, i) => node !== all[i - 1]);
    for (let i = 0; i + 2 < points.length; i++) {
      const [a, b, c] = points.slice(i, i + 3),
        [l0, l1] = [Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z)].map(long => Math.max(0.5, long));
      if (a !== c) ask([a, b, c], [1 / l0, -1 / l0 - 1 / l1, 1 / l1], EVEN);
    }
  }
  // a road that ends has nothing to go on to: it ends on the land
  for (const node of nodes) if (node.links.length < 2) node.isFixed = true;
  const widest = Math.max(0, ...roads.map(({ width = 0 }) => width)),
    nearTo = filedLines(lines, Math.max(abreast, widest + CLOSE));
  lines.forEach((points, i) =>
    points.forEach((node, n) => {
      const [from, to] = [points[Math.max(0, n - 1)], points[Math.min(points.length - 1, n + 1)]],
        long = Math.hypot(to.x - from.x, to.z - from.z) || 1e-9;
      for (const [k, near] of nearTo(node)) {
        if (k === i || near.away < MEET) continue;
        const alike = Math.abs(near.way[0] * (to.x - from.x) + near.way[1] * (to.z - from.z)) / long;
        if (roads[i].isOneWay && roads[k].isOneWay && near.away <= abreast && near.share % 1 && alike >= ALIKE) {
          ask([node, near.a, near.b], [1, near.share - 1, -near.share], 1 / every);
          node.isFixed &&= node.isPinned;
        }
        const gap = near.away - (roads[i].width + roads[k].width) / 2; // NaN where it is not told
        if (!(gap < CLOSE)) continue;
        node.isFixed &&= node.isPinned; // an end right beside another road lies by that one, not on the land under it
        ask([node, near.a, near.b], [1, near.share - 1, -near.share], 6 / every, Math.max(0, gap - LEVEL) / BANKED);
      }
    }),
  );
  for (let round = 0; round < ROUNDS; round++) {
    let moved = 0;
    for (const node of nodes) {
      if (node.isFixed) continue;
      let [sum, weight] = [0, 0];
      const add = (y, w) => {
        sum += y * w;
        weight += w;
      };
      for (const { to, long } of node.links) {
        add(to.y, 1 / long);
        add(node.land, long / 2 / (soft * soft));
      }
      for (const { asked, share } of node.asked) {
        const over = asked.those.reduce((left, each, k) => left + each.y * asked.shares[k], 0),
          tooMuch = Math.sign(over) * Math.max(0, Math.abs(over) - asked.most);
        if (tooMuch || !asked.most) add(node.y - tooMuch / share, asked.weight * share * share);
      }
      const y = sum / weight;
      moved = Math.max(moved, Math.abs(y - node.y));
      node.y = y;
    }
    if (moved < SETTLED) break;
  }
  return lines.map(points => ({ line: points.filter((node, i) => node !== points[i - 1]).map(({ x, y, z }) => [x, y, z]) }));
}

/**
 * How high the roads lie, for whatever comes up to them.
 *
 * @param {{ line: number[][], width?: number }[]} roads As `gradeRoads` gives their lines, with how wide each is (6 m unless told).
 * @param {number} [spare=0] Metres beside a road that still count as on it.
 * @returns {(x: number, z: number) => number | null} Metres at a place on a road, the nearest where two meet; null where none lies.
 */
export function roadHeights(roads, spare = 0) {
  const cells = new Map(),
    keyOf = (i, j) => i * 65536 + j;
  for (const { line, width = 6 } of roads)
    for (let k = 0; k + 1 < line.length; k++) {
      const [a, b] = [line[k], line[k + 1]],
        half = width / 2 + spare,
        [i0, i1] = [Math.min(a[0], b[0]) - half, Math.max(a[0], b[0]) + half].map(n => Math.floor(n / FILED)),
        [j0, j1] = [Math.min(a[2], b[2]) - half, Math.max(a[2], b[2]) + half].map(n => Math.floor(n / FILED));
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const key = keyOf(i, j);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push({ a, b, half });
        }
    }
  return (x, z) => {
    let [least, y] = [Infinity, null];
    for (const { a, b, half } of cells.get(keyOf(Math.floor(x / FILED), Math.floor(z / FILED))) ?? []) {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]],
        share = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))),
        away = Math.hypot(x - a[0] - dx * share, z - a[2] - dz * share);
      if (away <= half && away < least) [least, y] = [away, a[1] + (b[1] - a[1]) * share];
    }
    return y;
  };
}

/**
 * Where roads of a map go on into each other end to end in a bend, or several come together, a wedge stays open between their square ends: a round of each
 * such place, to be laid as the roads are.
 *
 * @param {{ line: number[][], width?: number }[]} roads Their lines, [[x, z], ...] or as `gradeRoads` gives them, with how wide each is (6 m unless told).
 * @param {number} [corners=20] Of a round.
 * @returns {{ points: number[][], width: number, road: number }[]} The outline of each, as wide as the second widest of the roads that meet, and which road
 *   it goes with.
 */
export function roadRounds(roads, corners = 20) {
  const ends = roads.flatMap(({ line, width = 6 }, road) =>
      [line[0], line.at(-1)].map(point => ({ x: point[0], z: point.at(-1), width, road })),
    ),
    rounds = [];
  for (const { x, z } of ends) {
    if (rounds.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < MEET)) continue;
    const [, second] = ends.filter(end => Math.hypot(end.x - x, end.z - z) < MEET).sort((a, b) => b.width - a.width);
    if (second) rounds.push({ at: [x, z], ...second });
  }
  return rounds.map(({ at: [x, z], width, road }) => ({
    points: Array.from({ length: corners }, (_, k) => {
      const turn = (k / corners) * Math.PI * 2;
      return [x + (Math.cos(turn) * width) / 2, z + (Math.sin(turn) * width) / 2];
    }),
    width,
    road,
  }));
}
