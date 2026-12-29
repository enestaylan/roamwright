/**
 * Points spread over a land's whole window, of three kinds a look check wants besides its towns: open country, coast and
 * road. Pure and worker-safe: the caller says where the ground is dry, where the settlements and ways are, and the
 * module lays a lattice over the window and keeps one point of each kind per block of it.
 *
 * ```js
 * const place = { x: 0, z: 0, radius: 80 };
 * const stand = approachPoint({ settlement: place, dry: (x, z) => groundAt(x, z) > -3, ways: [{ pts: [[120, 0], [400, 60]] }] }); // on the road into it
 * ```
 *
 * @level matter
 * @need spots spread over a whole land from which to look whether it is right
 * @module
 */

import { createHash } from '../numbers/random.js';

const DIAGONAL = Math.SQRT2;

/**
 * Sample open country, coast and road points over a square window.
 *
 * The lattice node is dry or wet by `dry(x, z)`. Coast is a dry node beside a wet one. Open country is a dry node at
 * least `clearance` metres from water (to within a lattice step), settlements and ways. Road is a point every `step` metres along a way, on dry
 * ground and `clearance` metres clear of settlements. A node within `rim` metres of the window's edge is never chosen,
 * since a land's edge is where its ground is least finished. Each kind is then thinned to one point per `spread`-metre
 * block, the block's point chosen by a hash of the block and `seed`, so the points cover the whole window and the same
 * inputs always give the same points.
 * @param {object} options
 * @param {(x: number, z: number) => boolean} options.dry True where the ground at (x, z) is above water.
 * @param {number} options.cx Window centre x, metres.
 * @param {number} options.cz Window centre z, metres.
 * @param {number} options.half Half the window's side, metres.
 * @param {{ x: number, z: number, radius: number }[]} [options.settlements] Places to keep clear of.
 * @param {{ pts: number[][], width?: number }[]} [options.ways] Roads as [x, z] points, with their width in metres.
 * @param {number} [options.step] Lattice spacing, metres (default 64).
 * @param {number} [options.clearance] Metres kept clear of water, settlements and ways for open country (default 200).
 * @param {number} [options.rim] Metres kept clear of the window's edge (default `clearance`).
 * @param {number} [options.spread] Side of the block that keeps one point of each kind, metres (default `half / 3`).
 * @param {number} [options.seed] Seed of the choice inside a block (default 0).
 * @returns {{ open: {x: number, z: number}[], coast: {x: number, z: number}[], road: {x: number, z: number}[] }} Points of
 *   each kind, in block order (rows of z, then x).
 */
export function sampleGround({
  dry,
  cx,
  cz,
  half,
  settlements = [],
  ways = [],
  step = 64,
  clearance = 200,
  rim = clearance,
  spread = half / 3,
  seed = 0,
}) {
  if (!(step > 0 && half > 0 && spread > 0)) throw new RangeError('sampleGround: step, half and spread must be positive');
  const n = Math.floor((2 * half) / step) + 1,
    x0 = cx - half,
    z0 = cz - half;
  const wetDistance = distanceToWet(n, (i, j) => !dry(x0 + i * step, z0 + j * step), step);
  const inside = (x, z) => Math.abs(x - cx) <= half - rim && Math.abs(z - cz) <= half - rim;
  const clearOfTowns = (x, z, extra) => settlements.every(s => Math.hypot(x - s.x, z - s.z) >= s.radius + extra);
  const clearOfWays = (x, z, extra) => ways.every(w => distanceToLine(w.pts, x, z) >= (w.width ?? 0) / 2 + extra);
  const open = [],
    coast = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        d = wetDistance[j * n + i];
      if (d === 0 || !inside(x, z)) continue;
      if (d <= step * DIAGONAL) {
        if (clearOfTowns(x, z, 0)) coast.push({ x, z });
      } else if (d >= clearance && clearOfTowns(x, z, clearance) && clearOfWays(x, z, clearance)) open.push({ x, z });
    }
  }
  const road = [];
  for (const way of ways) {
    for (const [x, z] of pointsAlong(way.pts, step)) {
      if (inside(x, z) && dry(x, z) && clearOfTowns(x, z, clearance)) road.push({ x, z });
    }
  }
  const thin = points => onePerBlock(points, cx - half, cz - half, spread, seed);
  return { open: thin(open), coast: thin(coast), road: thin(road) };
}

/**
 * The item a turn picks from a list, going round it: turn 0 is the first, turn `length` the first again.
 * @template T
 * @param {T[]} list Items to choose from.
 * @param {number} turn Any integer, e.g. a day number or a commit count.
 * @returns {T | undefined} The chosen item, or undefined for an empty list.
 */
export function pickTurn(list, turn) {
  if (!list.length) return undefined;
  const n = list.length;
  return list[((Math.trunc(turn) % n) + n) % n | 0];
}

/**
 * Where to stand to look at a settlement from outside it, on dry ground: the nearest point of a way that leads to it, just
 * outside the ground it covers, or else the nearest dry point on rings around it. A place's own arrival may be a view
 * from the water (a harbour town) or inside its walls; this is the stand a traveller reaches it by.
 * @param {object} options
 * @param {(x: number, z: number) => boolean} options.dry True where the ground at (x, z) is above water.
 * @param {{ x: number, z: number, radius: number }} options.settlement The place, with the ground it covers.
 * @param {{ pts: number[][] }[]} [options.ways] Roads as [x, z] points.
 * @param {number} [options.margin] Metres outside the settlement's ground to stand (default 60).
 * @param {number} [options.step] Spacing of the points tried along a way and between rings, metres (default 16).
 * @param {number} [options.reach] Metres outside the settlement's ground the rings go before giving up (default 600).
 * @returns {{ x: number, z: number } | null} The stand, or null where no dry ground lies within reach.
 */
export function approachPoint({ dry, settlement, ways = [], margin = 60, step = 16, reach = 600 }) {
  const { x: sx, z: sz, radius } = settlement;
  const near = radius + margin;
  let best = null,
    bestDistance = Infinity;
  for (const way of ways) {
    for (const [x, z] of pointsAlong(way.pts, step)) {
      const d = Math.hypot(x - sx, z - sz);
      if (d >= near && d < bestDistance && d <= radius + reach && dry(x, z)) {
        best = { x, z };
        bestDistance = d;
      }
    }
  }
  if (best) return best;
  for (let r = near; r <= radius + reach; r += step) {
    const turns = Math.max(8, Math.ceil((2 * Math.PI * r) / step));
    for (let k = 0; k < turns; k++) {
      const a = (2 * Math.PI * k) / turns,
        x = sx + r * Math.sin(a),
        z = sz + r * Math.cos(a);
      if (dry(x, z)) return { x, z };
    }
  }
  return null;
}

// Metres from each lattice node to the nearest wet one, by a two-pass chamfer over the grid: exact along rows and
// columns, a few percent long on other bearings, which is close enough to keep open country away from water.
function distanceToWet(n, wet, step) {
  const squared = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) squared[j * n + i] = wet(i, j) ? 0 : Infinity;
  const relax = (i, j, di, dj, cost) => {
    const a = i + di,
      b = j + dj;
    if (a < 0 || b < 0 || a >= n || b >= n) return;
    const k = j * n + i,
      via = squared[b * n + a] + cost;
    if (via < squared[k]) squared[k] = via;
  };
  const diagonal = step * DIAGONAL;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      relax(i, j, -1, 0, step);
      relax(i, j, 0, -1, step);
      relax(i, j, -1, -1, diagonal);
      relax(i, j, 1, -1, diagonal);
    }
  }
  for (let j = n - 1; j >= 0; j--) {
    for (let i = n - 1; i >= 0; i--) {
      relax(i, j, 1, 0, step);
      relax(i, j, 0, 1, step);
      relax(i, j, 1, 1, diagonal);
      relax(i, j, -1, 1, diagonal);
    }
  }
  return squared;
}

// Shortest distance from (x, z) to a polyline of [x, z] points.
function distanceToLine(pts, x, z) {
  let best = Infinity;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1],
      [bx, bz] = pts[k];
    const dx = bx - ax,
      dz = bz - az,
      lengthSq = dx * dx + dz * dz;
    const t = lengthSq ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return pts.length === 1 ? Math.hypot(x - pts[0][0], z - pts[0][1]) : best;
}

// Points every `step` metres along a polyline, from its first point.
function pointsAlong(pts, step) {
  const out = [];
  let carried = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1],
      [bx, bz] = pts[k];
    const length = Math.hypot(bx - ax, bz - az);
    for (let s = carried; s < length; s += step) out.push([ax + ((bx - ax) * s) / length, az + ((bz - az) * s) / length]);
    carried += Math.ceil((length - carried) / step) * step - length; // where the next point falls on the next segment
  }
  return out;
}

// Keep the point of each block whose hash is least, blocks in rows of z then x.
function onePerBlock(points, x0, z0, spread, seed) {
  const hash = createHash(seed),
    best = new Map();
  for (const point of points) {
    const bi = Math.floor((point.x - x0) / spread),
      bj = Math.floor((point.z - z0) / spread);
    const key = bj * 1e6 + bi,
      rank = hash(Math.round(point.x), Math.round(point.z), 0);
    const held = best.get(key);
    if (!held || rank < held.rank) best.set(key, { rank, point });
  }
  return [...best.keys()].sort((a, b) => a - b).map(key => best.get(key).point);
}
