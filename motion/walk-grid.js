import { lerp } from '../math/scalar.js';

/**
 * A grid of where someone on foot can walk, for finding ways among things that stand close together (the tents and fires of a
 * camp, the stalls of a market, the benches of a hall). It is square, `cells` a side of `cellSize` metres, centred on (x, z).
 * A cell is blocked by what stands on it (`rectangles`, `discs`) or by the caller's own test (`blocked`); every free cell knows
 * its clearance, how far it is from anything blocked, so that ways keep to the middle of a lane. On it:
 *
 * - `field(cells)`: the cost of walking to the nearest of a set of cells from every cell (Dijkstra over eight neighbours,
 *   dearer where the lane is narrow, never cutting a blocked corner), as a Float32Array; Infinity where there is no way.
 * - `down(cell, field)`: the cells of the way down such a field from a cell to its nearest source, or null.
 * - `pull(cells)`: that way pulled straight wherever the straight line is clear, as points `{ x, z }`.
 * - `nearFree(x, z)`: the free cell with room round it nearest a point, or -1.
 * - `cellOf(x, z)` (-1 off the grid), `cx(cell)`, `cz(cell)`: between cells and metres; `free`: 1 for each free cell; `reach`:
 *   how far the grid reaches from its middle.
 *
 * Arithmetic on typed arrays only: a worker can make one.
 *
 * @param {object} options
 * @param {number} options.x The grid's middle, metres.
 * @param {number} options.z
 * @param {number} [options.cells=248] Cells along a side.
 * @param {number} [options.cellSize=0.5] A cell's side, metres.
 * @param {{ x: number, z: number, turn: number, halfWide: number, halfLong: number }[]} [options.rectangles] Footprints that
 *   block: a rectangle at (x, z) turned by `turn` radians, its half sizes including whatever room is kept from it.
 * @param {{ x: number, z: number, radius: number }[]} [options.discs] Discs that block.
 * @param {(x: number, z: number) => boolean} [options.blocked] Whether a cell's middle is blocked by anything else.
 * @param {number} [options.lane=1.6] Metres of clearance under which a way is counted narrow and costs more.
 * @param {number} [options.laneCost=6] How much more.
 */
export function createWalkGrid({
  x,
  z,
  cells = 248,
  cellSize = 0.5,
  rectangles = [],
  discs = [],
  blocked = () => false,
  lane = 1.6,
  laneCost = 6,
}) {
  const GN = cells,
    CS = cellSize,
    reach = (GN * CS) / 2,
    G0x = x - reach,
    G0z = z - reach,
    NN = GN * GN;
  const free = new Uint8Array(NN),
    clr = new Float32Array(NN);
  const cellOf = (x, z) => {
    const i = Math.floor((x - G0x) / CS),
      j = Math.floor((z - G0z) / CS);
    return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i;
  };
  const cx = q => G0x + ((q % GN) + 0.5) * CS,
    cz = q => G0z + (((q / GN) | 0) + 0.5) * CS;
  // what stands on the ground is marked on the grid once: each rectangle's footprint and each disc
  const stood = new Uint8Array(NN),
    mark = (x, z, reach, inside) => {
      const i0 = Math.max(0, Math.floor((x - reach - G0x) / CS)),
        i1 = Math.min(GN - 1, Math.floor((x + reach - G0x) / CS)),
        j0 = Math.max(0, Math.floor((z - reach - G0z) / CS)),
        j1 = Math.min(GN - 1, Math.floor((z + reach - G0z) / CS));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const q = j * GN + i;
          if (inside(cx(q) - x, cz(q) - z)) stood[q] = 1;
        }
    };
  for (const t of rectangles) {
    const c = Math.cos(t.turn),
      s = Math.sin(t.turn),
      wide = t.halfWide,
      long = t.halfLong;
    mark(t.x, t.z, Math.hypot(wide, long), (dx, dz) => Math.abs(dx * c - dz * s) < wide && Math.abs(dx * s + dz * c) < long);
  }
  for (const f of discs) mark(f.x, f.z, f.radius, (dx, dz) => Math.hypot(dx, dz) < f.radius);
  for (let q = 0; q < NN; q++) {
    const b = stood[q] || blocked(cx(q), cz(q));
    free[q] = b ? 0 : 1;
    clr[q] = b ? 0 : 1e9;
  }
  // clearance: how far each cell is from anything blocked (two chamfer passes), so that ways keep to the middle of a lane
  const S2 = Math.SQRT2;
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) {
      const q = j * GN + i;
      let v = clr[q];
      if (!v) continue;
      if (i) v = Math.min(v, clr[q - 1] + 1);
      if (j) {
        v = Math.min(v, clr[q - GN] + 1);
        if (i) v = Math.min(v, clr[q - GN - 1] + S2);
        if (i < GN - 1) v = Math.min(v, clr[q - GN + 1] + S2);
      }
      clr[q] = v;
    }
  for (let j = GN - 1; j >= 0; j--)
    for (let i = GN - 1; i >= 0; i--) {
      const q = j * GN + i;
      let v = clr[q];
      if (!v) continue;
      if (i < GN - 1) v = Math.min(v, clr[q + 1] + 1);
      if (j < GN - 1) {
        v = Math.min(v, clr[q + GN] + 1);
        if (i < GN - 1) v = Math.min(v, clr[q + GN + 1] + S2);
        if (i) v = Math.min(v, clr[q + GN - 1] + S2);
      }
      clr[q] = v;
    }
  const cost = new Float32Array(NN);
  for (let q = 0; q < NN; q++) {
    const m = clr[q] * CS;
    cost[q] = 1 + laneCost * Math.max(0, lane - m) ** 2;
  }
  const NB = [1, -1, GN, -GN, GN + 1, GN - 1, -GN + 1, -GN - 1],
    NL = [1, 1, 1, 1, S2, S2, S2, S2];
  const HK = new Float32Array(NN * 4),
    HV = new Int32Array(NN * 4);
  const field = srcs => {
    // Dijkstra from a set of cells over the walkable grid (a binary heap in typed arrays, stale entries skipped)
    const d = new Float32Array(NN).fill(Infinity);
    let n = 0;
    const push = (q, v) => {
      if (n >= HK.length) return;
      let i = n++;
      while (i) {
        const p = (i - 1) >> 1;
        if (HK[p] <= v) break;
        HK[i] = HK[p];
        HV[i] = HV[p];
        i = p;
      }
      HK[i] = v;
      HV[i] = q;
    };
    for (const q of srcs) {
      d[q] = 0;
      push(q, 0);
    }
    while (n) {
      const v = HK[0],
        q = HV[0],
        lk = HK[--n],
        lv = HV[n];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const m = l + 1 < n && HK[l + 1] < HK[l] ? l + 1 : l;
        if (HK[m] >= lk) break;
        HK[i] = HK[m];
        HV[i] = HV[m];
        i = m;
      }
      HK[i] = lk;
      HV[i] = lv;
      if (v > d[q]) continue;
      const qi = q % GN;
      for (let e = 0; e < 8; e++) {
        const o = q + NB[e];
        if (o < 0 || o >= NN || !free[o]) continue;
        const oi = o % GN;
        if (oi - qi > 1 || qi - oi > 1) continue;
        if (e > 3 && (!free[q + (oi - qi)] || !free[o - (oi - qi)])) continue; // no cutting a blocked corner
        const nv = v + NL[e] * (cost[q] + cost[o]) * 0.5;
        if (nv < d[o]) {
          d[o] = nv;
          push(o, nv);
        }
      }
    }
    return d;
  };
  const down = (q, d) => {
    const out = [q];
    for (let s = 0; s < 4000 && d[q] > 0; s++) {
      let best = q,
        bv = d[q];
      for (let n = 0; n < 8; n++) {
        const o = q + NB[n];
        if (o >= 0 && o < NN && d[o] < bv && Math.abs((o % GN) - (q % GN)) <= 1) {
          bv = d[o];
          best = o;
        }
      }
      if (best === q) return null;
      q = best;
      out.push(q);
    }
    return d[q] === 0 ? out : null;
  };
  const clear = (a, b) => {
    const ax = cx(a),
      az = cz(a),
      bx = cx(b),
      bz = cz(b),
      n = Math.ceil(Math.hypot(bx - ax, bz - az) / (CS * 0.5)),
      lim = Math.min(clr[a], clr[b], lane / CS);
    for (let s = 1; s < n; s++) {
      const q = cellOf(lerp(ax, bx, s / n), lerp(az, bz, s / n));
      if (q < 0 || clr[q] < lim * 0.85) return false;
    }
    return true;
  };
  const pull = cells => {
    const pts = [cells[0]];
    let a = 0;
    while (a < cells.length - 1) {
      let b = a + 1;
      for (let t = cells.length - 1; t > a + 1; t--)
        if (clear(cells[a], cells[t])) {
          b = t;
          break;
        }
      pts.push(cells[b]);
      a = b;
    }
    return pts.map(q => ({ x: cx(q), z: cz(q) }));
  };
  const nearFree = (x, z) => {
    let best = -1,
      bd = 9;
    for (let dj = -4; dj <= 4; dj++)
      for (let di = -4; di <= 4; di++) {
        const q = cellOf(x + di * CS, z + dj * CS);
        if (q >= 0 && free[q] && clr[q] > 1.2 && Math.hypot(di, dj) < bd) {
          bd = Math.hypot(di, dj);
          best = q;
        }
      }
    return best;
  };
  return { reach, free, cellOf, cx, cz, field, down, pull, nearFree };
}
