/**
 * The plan of a columnar rock: cooling columns seen from their ends, five- to seven-sided cells that leave no gap between them.
 * Pure arithmetic, worker-safe.
 *
 * ```js
 * const { cells } = columnCells({ area: { x0: -6, x1: 6, z0: -6, z1: 6 }, spacing: 1.2, random: mulberry32(3) });
 * ```
 *
 * @level matter
 * @need the six-sided pattern of basalt or dried mud on the ground
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

const CLOSEST = 0.8, // of the spacing: how near two columns' middles may lie
  TRIES = 24, // places tried round each column before its surroundings count as full
  REACH = 3.4; // spacings within which a column's neighbours lie

// A grid of points to look near a place in.
function pointGrid(cell) {
  const cells = new Map(),
    key = (i, j) => (i + 32768) * 65536 + j + 32768;
  return {
    add(id, x, z) {
      const k = key(Math.floor(x / cell), Math.floor(z / cell)),
        list = cells.get(k);
      if (list) list.push(id);
      else cells.set(k, [id]);
    },
    // calls visit(id) for the points of every cell within `reach`, until it gives true
    some(x, z, reach, visit) {
      const i1 = Math.floor((x + reach) / cell),
        j1 = Math.floor((z + reach) / cell);
      for (let i = Math.floor((x - reach) / cell); i <= i1; i++)
        for (let j = Math.floor((z - reach) / cell); j <= j1; j++) {
          const list = cells.get(key(i, j));
          if (list) for (let n = 0; n < list.length; n++) if (visit(list[n])) return true;
        }
      return false;
    },
  };
}

// The middles of the columns: thrown one beside another as close as the spacing there lets them (Bridson, Fast Poisson Disk
// Sampling, 2007).
function columnMiddles({ x0, x1, z0, z1 }, spacing, random) {
  const middleXs = [],
    middleZs = [],
    sizes = [];
  let widest = 0;
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 12; j++) widest = Math.max(widest, spacing(x0 + ((x1 - x0) * i) / 12, z0 + ((z1 - z0) * j) / 12));
  const grid = pointGrid(widest),
    open = [];
  function put(x, z) {
    const size = spacing(x, z);
    if (grid.some(x, z, widest, id => Math.hypot(middleXs[id] - x, middleZs[id] - z) < CLOSEST * Math.min(size, sizes[id]))) return false;
    grid.add(middleXs.length, x, z);
    open.push(middleXs.length);
    middleXs.push(x);
    middleZs.push(z);
    sizes.push(size);
    return true;
  }
  put((x0 + x1) / 2, (z0 + z1) / 2);
  while (open.length) {
    const at = Math.floor(random() * open.length),
      id = open[at];
    let found = false;
    for (let t = 0; t < TRIES && !found; t++) {
      const a = random() * TAU,
        r = CLOSEST * sizes[id] * (1 + 0.55 * random()),
        x = middleXs[id] + Math.cos(a) * r,
        z = middleZs[id] + Math.sin(a) * r;
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) found = put(x, z);
    }
    if (!found) {
      open[at] = open[open.length - 1];
      open.pop();
    }
  }
  return { xs: middleXs, zs: middleZs, sizes, widest };
}

/**
 * Lays out the ends of a columnar rock's columns over an area.
 *
 * @param {object} options
 * @param {{ x0: number, x1: number, z0: number, z1: number }} options.area - Metres, on the plane across the columns.
 * @param {number | ((x: number, z: number) => number)} options.spacing - Metres between the middles of two columns.
 * @param {() => number} options.random - Deterministic random numbers in [0, 1).
 * @param {number} [options.even=1] - Passes that even the columns out: more, and they are more nearly six-sided.
 * @returns {{ cells: Array<{ x: number, z: number, size: number, corners: number[], sides: number[] } | null>, corners: Float64Array }}
 *   Each column's middle, the spacing there, its corners' numbers anticlockwise as seen with x to the right and z up, and the
 *   number of the column across the side from each corner to the next. A column on the area's edge is null. `corners` holds the
 *   place of each corner, two numbers each: columns that meet share it.
 */
export function columnCells({ area, spacing, random, even = 1 }) {
  const across = typeof spacing === 'function' ? spacing : () => spacing,
    { xs: middleXs, zs: middleZs, sizes, widest } = columnMiddles(area, across, random),
    n = middleXs.length;
  let grid;
  const others = [],
    away = new Float64Array(n); // of each neighbour in hand: how far off it is, squared
  // The column's outline, cut from a square by the line half way to each neighbour: [x, z, neighbour across the side that follows].
  function outline(id) {
    const x = middleXs[id],
      z = middleZs[id],
      reach = REACH * Math.min(widest, sizes[id] * 1.5);
    let poly = [
      [x - reach, z - reach, -1],
      [x + reach, z - reach, -1],
      [x + reach, z + reach, -1],
      [x - reach, z + reach, -1],
    ];
    others.length = 0;
    grid.some(x, z, reach, other => {
      if (other !== id) {
        others.push(other);
        away[other] = (middleXs[other] - x) ** 2 + (middleZs[other] - z) ** 2;
      }
      return false;
    });
    others.sort((a, b) => away[a] - away[b]);
    let farthest = 2 * reach * reach; // of the outline's corners, squared
    for (const other of others) {
      if (away[other] > 4 * farthest) break; // the line half way to it, and to all after it, passes outside
      const dx = middleXs[other] - x,
        dz = middleZs[other] - z,
        half = (dx * dx + dz * dz) / 2;
      let cut = false;
      const over = poly.map(([px, pz]) => {
        const o = (px - x) * dx + (pz - z) * dz - half;
        if (o > 0) cut = true;
        return o;
      });
      if (!cut) continue;
      const next = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length,
          a = over[i],
          b = over[j],
          p = poly[i],
          q = poly[j];
        if (a <= 0) next.push(p);
        if (a <= 0 !== b <= 0) {
          const t = a / (a - b);
          // leaving, the side that follows is the new one; coming back, it is what is left of the old
          next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, a <= 0 ? other : p[2]]);
        }
      }
      poly = next;
      farthest = 0;
      for (const [px, pz] of poly) farthest = Math.max(farthest, (px - x) ** 2 + (pz - z) ** 2);
    }
    return poly;
  }
  const regrid = () => {
    grid = pointGrid(widest);
    for (let i = 0; i < n; i++) grid.add(i, middleXs[i], middleZs[i]);
  };
  regrid();
  for (let pass = 0; pass < even; pass++) {
    const moved = [];
    for (let i = 0; i < n; i++) {
      const poly = outline(i);
      let sx = 0,
        sz = 0,
        area2 = 0;
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k],
          b = poly[(k + 1) % poly.length],
          w = a[0] * b[1] - b[0] * a[1];
        area2 += w;
        sx += (a[0] + b[0]) * w;
        sz += (a[1] + b[1]) * w;
      }
      moved.push(poly.some(p => p[2] < 0) || Math.abs(area2) < 1e-9 ? [middleXs[i], middleZs[i]] : [sx / (3 * area2), sz / (3 * area2)]);
    }
    for (let i = 0; i < n; i++) [middleXs[i], middleZs[i]] = moved[i];
    regrid();
  }
  // A corner is where three columns meet, and is worked out from the three alone, so that each of them has the very same point.
  const numbers = new Map(),
    places = [];
  function corner(a, b, c) {
    const [i, j, k] = [a, b, c].sort((p, q) => p - q),
      key = (i * n + j) * n + k;
    let at = numbers.get(key);
    if (at === undefined) {
      const bx = middleXs[j] - middleXs[i],
        bz = middleZs[j] - middleZs[i],
        cx = middleXs[k] - middleXs[i],
        cz = middleZs[k] - middleZs[i],
        d = 2 * (bx * cz - bz * cx),
        b2 = bx * bx + bz * bz,
        c2 = cx * cx + cz * cz;
      at = places.length / 2;
      places.push(middleXs[i] + (cz * b2 - bz * c2) / d, middleZs[i] + (bx * c2 - cx * b2) / d);
      numbers.set(key, at);
    }
    return at;
  }
  const cells = [];
  for (let i = 0; i < n; i++) {
    const poly = outline(i);
    if (poly.length < 3 || poly.some(p => p[2] < 0)) {
      cells.push(null);
      continue;
    }
    const sides = poly.map(p => p[2]);
    cells.push({
      x: middleXs[i],
      z: middleZs[i],
      size: sizes[i],
      corners: sides.map((side, k) => corner(i, sides[(k + sides.length - 1) % sides.length], side)),
      sides,
    });
  }
  return { cells, corners: Float64Array.from(places) };
}
