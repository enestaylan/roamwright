/**
 * How far a point lies from a solid, inside or out: a signed distance baked from the solid's own closed mesh onto a grid, and
 * plain shapes for towers and walls. What moves among solids is kept out of them by it (`motion/solids/keep-out.js`).
 * Pure arithmetic, worker-safe.
 *
 * ```js
 * const tower = solidRound({ x: 0, z: 0, r: 6, y0: 0, y1: 30 });
 * tower.distance(10, 5, 0); // four metres off
 * ```
 *
 * @level matter
 * @need how far a point is from a crag, a tower or a wall, for whatever must not fly into it
 * @module
 */

import { segmentDistance } from '../../geometry/ground/path-field.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { clamp } from '../../math/numbers/scalar.js';

const DEEPEST = 32767, // the most a 16-bit number holds
  INSIDE = 1.001; // a cell and a hair: a place read this far within the last node has one beyond it

const STEPS_PER_CELL = 64, // a distance is kept as whole 64ths of a cell
  SAMPLE = 0.6, // cells between two points of a face at which its nearness is taken
  FAR = 1e12;

// The lower envelope of parabolas over one line of squared distances (Felzenszwalb and Huttenlocher, Distance Transforms of
// Sampled Functions, 2012), in place, `n` values `stride` apart from `start`.
function transformLine(values, start, stride, n, from, seat, edge) {
  let k = 0;
  for (let q = 0; q < n; q++) from[q] = values[start + q * stride];
  seat[0] = 0;
  edge[0] = -FAR;
  edge[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const v = seat[k];
      s = (from[q] + q * q - from[v] - v * v) / (2 * (q - v));
    } while (s <= edge[k] && --k >= 0);
    k++;
    seat[k] = q;
    edge[k] = s;
    edge[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (edge[k + 1] < q) k++;
    const d = q - seat[k];
    values[start + q * stride] = d * d + from[seat[k]];
  }
}

// Squared distances in cells from every node to the nearest node marked 0.
function transformGrid(values, nx, ny, nz) {
  const longest = Math.max(nx, ny, nz),
    from = new Float64Array(longest),
    seat = new Int32Array(longest),
    edge = new Float64Array(longest + 1),
    row = nx,
    sheet = nx * ny;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) transformLine(values, k * sheet + j * row, 1, nx, from, seat, edge);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) transformLine(values, k * sheet + i, row, ny, from, seat, edge);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) transformLine(values, j * row + i, sheet, nz, from, seat, edge);
}

/**
 * Bakes the signed distance to the solid that closed triangles enclose. Closed meshes that run into one another count as one
 * solid. A mesh open below (a crag set into the ground) is taken as filled down to its lowest point with `openBelow`.
 *
 * @param {object} options
 * @param {ArrayLike<number>} options.position - Corners, three numbers each, wound anticlockwise from outside.
 * @param {ArrayLike<number>} [options.index] - Three corners a triangle; without it every three corners are one.
 * @param {number} [options.cell=2.5] - Metres between two points of the grid. The distance is right to a part of it, and
 *   never much more than the true one: what is thinner than a cell is kept out of too.
 * @param {number} [options.margin=10] - Metres of open air kept round the mesh.
 * @param {boolean} [options.openBelow=false] - Fill below the lowest face that looks up.
 * @returns {{ x: number, y: number, z: number, nx: number, ny: number, nz: number, cell: number, data: Int16Array }} The grid,
 *   ready to be handed over from a worker: `createSolidField` reads it.
 */
export function bakeSolidField({ position, index, cell = 2.5, margin = 10, openBelow = false }) {
  if (!(cell > 0)) throw new RangeError('A solid field needs a cell over 0');
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const a = i % 3,
      v = position[i];
    if (v < low[a]) low[a] = v;
    if (v > high[a]) high[a] = v;
  }
  if (!(low[0] <= high[0])) throw new RangeError('A solid field needs triangles');
  // set off from round numbers, so that no upright line runs along an edge laid on them
  const [x, y, z] = low.map((v, a) => v - margin - cell * [0.137, 0.271, 0.391][a]),
    [nx, ny, nz] = [x, y, z].map((v, a) => Math.ceil((high[a] + margin - v) / cell) + 1),
    row = nx,
    sheet = nx * ny,
    depth = new Int16Array(sheet * nz); // how many solids more are entered at a node than over it, going down
  const corners = index ? index.length : position.length / 3;
  for (let t = 0; t < corners; t += 3) {
    const a = 3 * (index ? index[t] : t),
      cornerB = 3 * (index ? index[t + 1] : t + 1),
      cornerC = 3 * (index ? index[t + 2] : t + 2),
      ax = position[a],
      ay = position[a + 1],
      az = position[a + 2],
      ux = position[cornerB] - ax,
      uz = position[cornerB + 2] - az,
      vx = position[cornerC] - ax,
      vz = position[cornerC + 2] - az,
      area = uz * vx - ux * vz; // over 0: the face looks up
    if (Math.abs(area) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil((ax + Math.min(0, ux, vx) - x) / cell)),
      i1 = Math.min(nx - 1, Math.floor((ax + Math.max(0, ux, vx) - x) / cell)),
      k0 = Math.max(0, Math.ceil((az + Math.min(0, uz, vz) - z) / cell)),
      k1 = Math.min(nz - 1, Math.floor((az + Math.max(0, uz, vz) - z) / cell));
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const dx = x + i * cell - ax,
          dz = z + k * cell - az,
          u = (dz * vx - dx * vz) / area,
          v = (uz * dx - ux * dz) / area;
        if (u < 0 || v < 0 || u + v >= 1) continue;
        const h = ay + u * (position[cornerB + 1] - ay) + v * (position[cornerC + 1] - ay),
          j = Math.ceil((h - y) / cell) - 1; // the highest node under the face
        if (j >= 0) depth[k * sheet + Math.min(j, ny - 1) * row + i] += area > 0 ? 1 : -1;
      }
  }
  const solid = new Uint8Array(sheet * nz);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      let within = 0;
      for (let j = ny - 1; j >= 0; j--) {
        const at = k * sheet + j * row + i;
        within += depth[at];
        solid[at] = within > 0 && (!openBelow || y + j * cell >= low[1]) ? 1 : 0;
      }
    }
  // The nodes next to a face start from their own distance to it, so that a splinter thinner than a cell counts too. The rest
  // take the least of (distance to such a node)² + (its own)²: never more than the true distance to the nearest of them.
  const outside = new Float32Array(sheet * nz).fill(FAR),
    inside = new Float32Array(sheet * nz).fill(FAR);
  for (let t = 0; t < corners; t += 3) {
    const a = 3 * (index ? index[t] : t),
      cornerB = 3 * (index ? index[t + 1] : t + 1),
      cornerC = 3 * (index ? index[t + 2] : t + 2),
      ax = (position[a] - x) / cell,
      ay = (position[a + 1] - y) / cell,
      az = (position[a + 2] - z) / cell,
      ux = (position[cornerB] - x) / cell - ax,
      uy = (position[cornerB + 1] - y) / cell - ay,
      uz = (position[cornerB + 2] - z) / cell - az,
      vx = (position[cornerC] - x) / cell - ax,
      vy = (position[cornerC + 1] - y) / cell - ay,
      vz = (position[cornerC + 2] - z) / cell - az,
      n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / SAMPLE));
    for (let p = 0; p <= n; p++)
      for (let q = 0; q <= n - p; q++) {
        const gx = ax + (ux * p + vx * q) / n,
          gy = ay + (uy * p + vy * q) / n,
          gz = az + (uz * p + vz * q) / n,
          i = Math.floor(gx),
          j = Math.floor(gy),
          k = Math.floor(gz),
          at = k * sheet + j * row + i;
        let filled = 0;
        for (let m = 0; m < 8; m++) filled += solid[at + (m & 1) + (m & 2 ? row : 0) + (m & 4 ? sheet : 0)];
        if (filled === 8) continue; // a face within: one body run into another
        for (let m = 0; m < 8; m++) {
          const node = at + (m & 1) + (m & 2 ? row : 0) + (m & 4 ? sheet : 0),
            values = solid[node] ? inside : outside,
            d = (gx - i - (m & 1)) ** 2 + (gy - j - ((m >> 1) & 1)) ** 2 + (gz - k - (m >> 2)) ** 2;
          if (d < values[node]) values[node] = d;
        }
      }
  }
  // where a face passed between two nodes and neither was near a point of it, or the solid was filled down to `low`
  for (const step of [1, row, sheet])
    for (let at = 0; at + step < solid.length; at++) {
      if (solid[at] === solid[at + step]) continue;
      for (const node of [at, at + step]) {
        const values = solid[node] ? inside : outside;
        if (values[node] === FAR) values[node] = 0.25;
      }
    }
  transformGrid(outside, nx, ny, nz);
  transformGrid(inside, nx, ny, nz);
  for (let at = 0; at < depth.length; at++)
    depth[at] = clamp(Math.round(STEPS_PER_CELL * (solid[at] ? -Math.sqrt(inside[at]) : Math.sqrt(outside[at]))), -DEEPEST, DEEPEST);
  return { x, y, z, nx, ny, nz, cell, data: depth };
}

/**
 * Adds round stones to a baked grid, in place: far cheaper than baking them with the rest where they are many.
 * @param {ReturnType<typeof bakeSolidField>} grid
 * @param {ArrayLike<number>} rounds - x, y, z and radius of each, four numbers.
 * @param {number} [reach=12] - Metres off a stone within which the distances know of it.
 */
export function addRounds({ x: x0, y: y0, z: z0, nx, ny, nz, cell, data }, rounds, reach = 12) {
  const near = (from, at, r, n) => [Math.max(0, Math.ceil((at - r - from) / cell)), Math.min(n - 1, Math.floor((at + r - from) / cell))];
  for (let n = 0; n < rounds.length; n += 4) {
    const x = rounds[n],
      y = rounds[n + 1],
      z = rounds[n + 2],
      round = rounds[n + 3],
      [i0, i1] = near(x0, x, round + reach, nx),
      [j0, j1] = near(y0, y, round + reach, ny),
      [k0, k1] = near(z0, z, round + reach, nz);
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const at = (k * ny + j) * nx + i,
            d = Math.round((STEPS_PER_CELL * (Math.hypot(x0 + i * cell - x, y0 + j * cell - y, z0 + k * cell - z) - round)) / cell);
          if (d < data[at]) data[at] = d;
        }
  }
}

/**
 * Reads a baked grid.
 * @param {ReturnType<typeof bakeSolidField>} grid
 * @returns {{ distance: (x: number, y: number, z: number) => number, bounds: { x: number, y: number, z: number, r: number }, grain: number }}
 *   Metres to the solid's face, under 0 within it; the ball the grid lies in; and the length over which the distance is even
 *   enough to take its slope.
 */
export function createSolidField({ x: x0, y: y0, z: z0, nx, ny, nz, cell, data }) {
  const sheet = nx * ny,
    metres = cell / STEPS_PER_CELL,
    lx = nx - INSIDE,
    ly = ny - INSIDE,
    lz = nz - INSIDE;
  function distance(x, y, z) {
    const gx = (x - x0) / cell,
      gy = (y - y0) / cell,
      gz = (z - z0) / cell,
      u = clamp(gx, 0, lx),
      v = clamp(gy, 0, ly),
      depth = clamp(gz, 0, lz),
      i = Math.floor(u),
      j = Math.floor(v),
      k = Math.floor(depth),
      fu = u - i,
      fv = v - j,
      depthShare = depth - k,
      at = k * sheet + j * nx + i,
      up = at + nx,
      a = data[at] + (data[at + 1] - data[at]) * fu,
      cornerB = data[up] + (data[up + 1] - data[up]) * fu,
      cornerC = data[at + sheet] + (data[at + sheet + 1] - data[at + sheet]) * fu,
      d = data[up + sheet] + (data[up + sheet + 1] - data[up + sheet]) * fu,
      near = a + (cornerB - a) * fv,
      far = cornerC + (d - cornerC) * fv,
      beyond = Math.hypot(gx - u, gy - v, gz - depth) * cell; // past the grid's edge
    return (near + (far - near) * depthShare) * metres + beyond;
  }
  const hx = ((nx - 1) * cell) / 2,
    hy = ((ny - 1) * cell) / 2,
    hz = ((nz - 1) * cell) / 2;
  return { distance, bounds: { x: x0 + hx, y: y0 + hy, z: z0 + hz, r: Math.hypot(hx, hy, hz) }, grain: cell / 2 };
}

/**
 * An upright round tower or crag, narrowing evenly from its foot to its top.
 *
 * @param {{ x: number, z: number, r: number, top?: number, y0: number, y1: number }} shape - `r` at the foot, `top` the radius at
 *   the top (`r` when left out), between the heights `y0` and `y1`, metres.
 * @returns {object} The solid, for `createSolidField`.
 */
export function solidRound({ x: cx, z: cz, r: radius, top = radius, y0, y1 }) {
  const half = (y1 - y0) / 2,
    mid = (y0 + y1) / 2,
    lean = (radius - top) / (2 * half),
    slant = 1 / Math.hypot(1, lean);
  return {
    distance(x, y, z) {
      const out = (Math.hypot(x - cx, z - cz) - (radius + top) / 2 + lean * (y - mid)) * slant,
        over = Math.abs(y - mid) - half;
      return out > 0 && over > 0 ? Math.hypot(out, over) : Math.max(out, over);
    },
    bounds: { x: cx, y: mid, z: cz, r: Math.hypot(half, Math.max(radius, top)) },
    grain: 0.05,
  };
}

/**
 * An upright box (a keep, a square tower, a length of wall), turned by `angle` about the upright as the walking colliders are.
 *
 * @param {{ x: number, z: number, hx: number, hz: number, angle?: number, y0: number, y1: number }} shape - Half its sides, and
 *   the heights of its foot and top, metres.
 * @returns {object} The solid, for `createSolidField`.
 */
export function solidBox({ x: cx, z: cz, hx, hz, angle = 0, y0, y1 }) {
  const cosAngle = Math.cos(angle),
    sinAngle = Math.sin(angle),
    half = (y1 - y0) / 2,
    mid = (y0 + y1) / 2;
  return {
    distance(x, y, z) {
      const dx = x - cx,
        dz = z - cz,
        a = Math.abs(dx * cosAngle - dz * sinAngle) - hx,
        b = Math.abs(dx * sinAngle + dz * cosAngle) - hz,
        o = Math.abs(y - mid) - half;
      return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(o, 0)) + Math.min(0, Math.max(a, b, o));
    },
    bounds: { x: cx, y: mid, z: cz, r: Math.hypot(hx, hz, half) },
    grain: 0.05,
  };
}

/**
 * Walls straight up from an outline on the plan, under a flat roof: a house by its footprint. One put down inside is set on the roof.
 *
 * @param {{ points: number[][], y0: number, y1: number }} shape - The outline as `[x, z]` points, either way round, and the heights
 *   of its foot and its roof, metres.
 * @returns {object} The solid, for `createKeepOut`.
 */
export function solidPrism({ points, y0, y1 }) {
  const xs = points.map(([x]) => x),
    zs = points.map(([, z]) => z),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs),
    half = (y1 - y0) / 2,
    mid = (y0 + y1) / 2;
  const toWalls = (x, z) => {
    let near = Infinity;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) near = Math.min(near, segmentDistance(x, z, points[j], points[i]));
    return insidePolygon(points, x, z) ? -near : near;
  };
  return {
    distance(x, y, z) {
      const walls = toWalls(x, z),
        level = Math.abs(y - mid) - half;
      return Math.hypot(Math.max(walls, 0), Math.max(level, 0)) + Math.min(0, Math.max(walls, level));
    },
    highest: y1,
    topAt: (x, z) => (insidePolygon(points, x, z) ? y1 : -Infinity),
    shutIn: (x, y, z) => (y > y0 && y < y1 && insidePolygon(points, x, z) ? y1 : -Infinity),
    bounds: { x: (x0 + x1) / 2, y: mid, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2 },
    grain: 0.05,
  };
}
