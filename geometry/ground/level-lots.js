/**
 * The heights of car parks on a slope: each an even ground that falls no more than a car park may, meets the roads that run through it and past it, and leaves the rest of the
 * slope to a bank outside its kerb. Worker-safe.
 *
 * ```js
 * const lot = [[0, 4], [40, 4], [40, 24], [0, 24]],
 *   hill = (x, z) => z * 0.2,
 *   road = { line: [[-20, 0, 0], [60, 0, 0]], width: 8 },
 *   [grade] = levelLots({ lots: [lot], heightAt: hill, roads: [road] });
 * grade.y(20, 22); // about 0.8, where the hill has 4.4
 * workedHeights({ heightAt: hill, grades: [{ ...road, first: true }, grade] });
 * ```
 *
 * @level matter
 * @need car parks laid nearly level on a slope, at one height with their lanes and with the road beside them
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

const STEEPEST = 0.05, // the most a car park falls by itself
  CELL = 2, // metres between the points its heights are held at
  BESIDE = 8, // metres between a lot and a road under which the one minds the other's height
  BANKED = 0.3, // metres that a metre between them lets the one lie over the other
  EASY = 12, // metres over which it comes from the height of its roads to its own
  FIRM = 0.004, // square metres: `workedHeights` weighs two roads that run together by it too
  ASKED = 300, // points at the most that are asked how steep a lot has to be
  ROUNDS = 80,
  SETTLED = 1e-3;

const spanOf = (points, axis) =>
  points.reduce(([a, b], point) => [Math.min(a, point[axis]), Math.max(b, point[axis])], [Infinity, -Infinity]);

// The place on an outline nearest to one, and how far that is.
function onRim(points, x, z) {
  let near = { away: Infinity, x, z };
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j],
      [dx, dz] = [points[i][0] - ax, points[i][1] - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      [px, pz] = [ax + dx * share, az + dz * share],
      away = Math.hypot(x - px, z - pz);
    if (away < near.away) near = { away, x: px, z: pz };
  }
  return near;
}
const awayFrom = (points, x, z) => (insidePolygon(points, x, z) ? 0 : onRim(points, x, z).away);

/**
 * The land as it is where car parks have been levelled into it, for what is graded before they are: the lanes in them (`gradeRoads`).
 *
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The land, metres. @param {number[][][]} o.lots Outlines, `[x, z]` metres.
 * @param {number} [o.steepest=0.05] How much a lot falls at the most, as a share of the way. @param {number} [o.blend=8] Metres beside a lot over which the land comes back.
 * @returns {(x: number, z: number) => number}
 */
export function evenedLand({ heightAt, lots, steepest = STEEPEST, blend = 8 }) {
  const rows = lots.map(points => ({
    points,
    xs: spanOf(points, 0),
    zs: spanOf(points, 1),
    evenAt: heightsOf(evenGrid(points, heightAt, steepest, CELL), points, CELL),
  }));
  return (x, z) => {
    let [sum, weight, most] = [0, 0, 0];
    for (const { points, xs, zs, evenAt } of rows) {
      if (x < xs[0] - blend || x > xs[1] + blend || z < zs[0] - blend || z > zs[1] + blend) continue;
      const share = 1 - Math.min(1, awayFrom(points, x, z) / blend),
        held = share * share * (3 - 2 * share);
      sum += held * evenAt(x, z);
      weight += held;
      most = Math.max(most, held);
    }
    return weight ? (sum / weight) * most + heightAt(x, z) * (1 - most) : heightAt(x, z);
  };
}

// The points a lot's heights are held at: all corners of the squares it has a part in, each with the bounds `low` and `high` that what is round it sets.
function nodesOf(points, cell) {
  const [[west, east], [north, south]] = [0, 1].map(axis => {
      const [a, b] = spanOf(points, axis);
      return [Math.floor(a / cell) - 2, Math.ceil(b / cell) + 2]; // the outmost stay empty, so that no row runs on into the next
    }),
    wide = south - north + 1,
    nodes = Array(wide * (east - west + 1)).fill(null);
  for (let i = west; i <= east; i++)
    for (let j = north; j <= south; j++) {
      const [x, z] = [i * cell, j * cell];
      if (awayFrom(points, x, z) < cell * 1.5)
        nodes[(i - west) * wide + j - north] = { x, z, y: 0, low: -Infinity, high: Infinity, isMet: false };
    }
  return { nodes, wide, west, north, at: (i, j) => (j < north || j > south ? null : (nodes[(i - west) * wide + j - north] ?? null)) };
}

const within = ({ low, high }, y) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, y)));

const hold = (node, y) => Object.assign(node, { isMet: true, low: y, high: y });

function bound(node, away, y) {
  node.low = Math.max(node.low, y - away * BANKED);
  node.high = Math.min(node.high, y + away * BANKED);
}

// The points of a grid that a stretch of a road comes within `reach` of.
function* pointsBy({ nodes, wide, west, north }, [a, b], reach, cell) {
  const rows = nodes.length / wide,
    [[u0, u1], [v0, v1]] = [0, 2].map(axis => {
      const [least, most, last] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis]), axis ? wide : rows],
        first = axis ? north : west;
      return [Math.max(0, Math.ceil((least - reach) / cell) - first), Math.min(last - 1, Math.floor((most + reach) / cell) - first)];
    });
  for (let u = u0; u <= u1; u++)
    for (let v = v0; v <= v1; v++) {
      const node = nodes[u * wide + v];
      if (node) yield node;
    }
}

// How far a point is from the middle of a stretch of road, and how high the road is there.
function offStretch({ x, z }, [a, b]) {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]],
    share = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
  return { off: Math.hypot(x - a[0] - dx * share, z - a[2] - dz * share), y: a[1] + (b[1] - a[1]) * share };
}

// The roads near a lot tell its points how high they may lie: on one, and as far beside it as the laid ground is level with it, just as high as it is; where two run together, between them.
function meetRoads(grid, roads, cell) {
  const flat = cell * Math.SQRT2,
    on = new Map();
  for (const { line, width = 6 } of roads) {
    const near = new Map();
    for (let k = 0; k + 1 < line.length; k++) {
      const stretch = [line[k], line[k + 1]];
      for (const node of pointsBy(grid, stretch, width / 2 + BESIDE, cell)) {
        const { off, y } = offStretch(node, stretch),
          away = off - width / 2;
        if (away < BESIDE && away < (near.get(node)?.away ?? Infinity)) near.set(node, { away, y });
      }
    }
    for (const [node, { away, y }] of near) {
      if (away > flat) {
        bound(node, away - flat, y);
        continue;
      }
      const held = on.get(node) ?? { sum: 0, weight: 0 },
        weight = 1 / (Math.max(0, away) ** 2 + FIRM);
      on.set(node, { sum: held.sum + y * weight, weight: held.weight + weight });
    }
  }
  for (const [node, { sum, weight }] of on) hold(node, sum / weight);
}

// How steeply a lot has to fall for its points to come from one road to the other; `steepest` where that is enough.
function slopeAsked({ nodes }, steepest) {
  const bound = nodes.filter(node => node && (node.low > -Infinity || node.high < Infinity)),
    some = bound.filter((_, i) => i % Math.ceil(bound.length / ASKED) === 0);
  let most = steepest;
  for (const a of some)
    for (const b of some) {
      const long = Math.hypot(a.x - b.x, a.z - b.z);
      if (long > EASY) most = Math.max(most, (a.low - b.high) / long);
    }
  return most;
}

// Each point's neighbours, those before it in the rows and those after.
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1]]; // prettier-ignore
function boundsRunOn({ nodes, wide }, slope) {
  const runs = AROUND.map(([u, v]) => [u * wide + v, Math.hypot(u, v) * slope]),
    pass = (from, to, step) => {
      for (let n = from; n !== to; n += step) {
        const node = nodes[n];
        if (!node || node.isMet) continue;
        for (const [off, more] of runs) {
          const next = nodes[n + off * step];
          if (!next) continue;
          node.low = Math.max(node.low, next.low - more);
          node.high = Math.min(node.high, next.high + more);
        }
      }
    };
  for (let round = 0; round < 3; round++) {
    pass(0, nodes.length, 1);
    pass(nodes.length - 1, -1, -1);
  }
}

// The land on a lot's points, no steeper than `steepest`: just as it is where it is flatter, and where it is steeper midway between all that is cut and all that is filled.
function evenGrid(points, heightAt, steepest, cell) {
  const grid = nodesOf(points, cell);
  for (const node of grid.nodes) if (node) node.low = node.high = heightAt(node.x, node.z);
  boundsRunOn(grid, steepest * cell);
  for (const node of grid.nodes) if (node) node.y = (node.low + node.high) / 2;
  return grid;
}

// How high a lot is by its points, even between them; beside it as at the nearest place of its rim.
const heightsOf = (grid, points, cell) => (x, z) => {
  const at = insidePolygon(points, x, z) ? { x, z } : onRim(points, x, z),
    [u, v] = [at.x / cell, at.z / cell],
    [i, j] = [Math.floor(u), Math.floor(v)],
    [a, b] = [u - i, v - j],
    of = (k, l) => grid.at(i + k, j + l).y;
  return (of(0, 0) * (1 - a) + of(1, 0) * a) * (1 - b) + (of(0, 1) * (1 - a) + of(1, 1) * a) * b;
};

// How far each point lies off the evened land, smoothed: a lot comes from its roads to its own height without a break.
function settle({ nodes, wide }, cell) {
  const pull = (cell / EASY) ** 2;
  for (const node of nodes) if (node) node.off = node.own;
  for (let round = 0; round < ROUNDS; round++) {
    let moved = 0;
    for (let n = 0; n < nodes.length; n++) {
      const node = nodes[n];
      if (!node || node.isMet) continue;
      let [sum, weight] = [node.own * pull, pull];
      for (const step of [-wide, -1, 1, wide]) {
        const next = nodes[n + step];
        if (!next) continue;
        sum += next.off;
        weight++;
      }
      const off = sum / weight;
      moved = Math.max(moved, Math.abs(off - node.off));
      node.off = off;
    }
    if (moved < SETTLED) return;
  }
}

/**
 * @param {object} o
 * @param {number[][][]} o.lots Outlines, `[x, z]` metres. Of two that touch, the smaller meets the larger.
 * @param {(x: number, z: number) => number} o.heightAt The bare land, metres.
 * @param {{ line: number[][], width?: number }[]} [o.roads=[]] As `gradeRoads` gives their lines, `[x, y, z]`, with how wide each is (6 m unless told). A lot is as high as a road that runs over it, and
 *   lies no farther over or under one beside it than a bank between them can take.
 * @param {number} [o.steepest=0.05] How much a lot falls at the most, as a share of the way; steeper only where its roads are.
 * @param {number} [o.cell=2] Metres between the points its heights are held at. @param {number} [o.blend=3] Metres beside it over which the land comes back at the least.
 * @param {number} [o.bank=2] Metres out to one up of the steepest bank beside it.
 * @param {number[][] | null} [o.known=null] What `heldAt` of each lot told when the same lots were levelled before: nothing is then worked out again.
 * @returns {{ points: number[][], y: (x: number, z: number) => number, heldAt: () => number[], blend: number, bank: number, firm: true }[]} A grade for each lot, in their order, for `workedHeights` and `layGround`. Beside
 *   the lot its `y` is that of the nearest place on its rim.
 */
export function levelLots({ lots, heightAt, roads = [], steepest = STEEPEST, cell = CELL, blend = 3, bank = 2, known = null }) {
  const spans = lots.map(points => [spanOf(points, 0), spanOf(points, 1)]),
    sizeOf = ([[x0, x1], [z0, z1]]) => (x1 - x0) * (z1 - z0),
    isNear = ([[a0, a1], [c0, c1]], [[b0, b1], [d0, d1]]) => a0 - BESIDE < b1 && b0 < a1 + BESIDE && c0 - BESIDE < d1 && d0 < c1 + BESIDE,
    grades = [];
  for (const index of lots.map((_, i) => i).sort((a, b) => sizeOf(spans[b]) - sizeOf(spans[a]))) {
    const points = lots[index],
      grid = nodesOf(points, cell),
      held = grid.nodes.filter(Boolean),
      y = heightsOf(grid, points, cell);
    grades[index] = { ...{ points, y, heldAt: () => held.map(node => node.y), blend, bank }, firm: true };
    if (known) {
      held.forEach((node, n) => (node.y = known[index][n]));
      continue;
    }
    meetRoads(grid, roads, cell);
    grades.forEach((grade, other) => {
      if (other === index || !isNear(spans[index], spans[other])) return;
      for (const node of grid.nodes) {
        const away = node ? awayFrom(grade.points, node.x, node.z) : Infinity;
        if (away >= BESIDE || node.isMet) continue;
        if (away) bound(node, away, grade.y(node.x, node.z));
        else hold(node, grade.y(node.x, node.z));
      }
    });
    boundsRunOn(grid, slopeAsked(grid, steepest) * cell);
    evenGrid(points, heightAt, steepest, cell).nodes.forEach((even, n) => {
      if (even) Object.assign(grid.nodes[n], { even: even.y, own: within(grid.nodes[n], even.y) - even.y });
    });
    settle(grid, cell);
    for (const node of held) node.y = node.even + node.off;
  }
  return grades;
}

/**
 * How high the lots lie, for whatever comes up to them: as `roadHeights` tells it of roads.
 *
 * @param {object[]} grades As {@link levelLots} gives them. @param {number} [spare=0] Metres beside a lot that still count as in it.
 * @returns {(x: number, z: number) => number | null} Metres at a place in a lot; null where none lies.
 */
export function lotHeights(grades, spare = 0) {
  const rows = grades.map(({ points, y }) => ({ points, y, xs: spanOf(points, 0), zs: spanOf(points, 1) }));
  return (x, z) => {
    for (const { points, y, xs, zs } of rows) {
      if (x < xs[0] - spare || x > xs[1] + spare || z < zs[0] - spare || z > zs[1] + spare) continue;
      if (awayFrom(points, x, z) <= spare) return y(x, z);
    }
    return null;
  };
}
