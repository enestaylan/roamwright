/**
 * Finds ways round what stands in a place, on a grid of cells one can walk on: for crowds that go to a gate, a well, a door.
 *
 * ```js
 * const grid = createWalkGrid({ x: 0, z: 0, cells: 80, discs: [{ x: 4, z: 0, r: 2 }] });
 * ```
 *
 * @level matter
 * @need a way on foot round the stalls and wells of a square
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';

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
  const across = cells,
    side = cellSize,
    reach = (across * side) / 2,
    G0x = x - reach,
    G0z = z - reach,
    cellCount = across * across;
  const free = new Uint8Array(cellCount),
    clr = new Float32Array(cellCount);
  const cellOf = (x, z) => {
    const i = Math.floor((x - G0x) / side),
      j = Math.floor((z - G0z) / side);
    return i < 0 || j < 0 || i >= across || j >= across ? -1 : j * across + i;
  };
  const cx = q => G0x + ((q % across) + 0.5) * side,
    cz = q => G0z + (((q / across) | 0) + 0.5) * side;
  // what stands on the ground is marked on the grid once: each rectangle's footprint and each disc
  const stood = new Uint8Array(cellCount),
    mark = (x, z, reach, inside) => {
      const firstColumn = Math.max(0, Math.floor((x - reach - G0x) / side)),
        lastColumn = Math.min(across - 1, Math.floor((x + reach - G0x) / side)),
        j0 = Math.max(0, Math.floor((z - reach - G0z) / side)),
        j1 = Math.min(across - 1, Math.floor((z + reach - G0z) / side));
      for (let j = j0; j <= j1; j++)
        for (let i = firstColumn; i <= lastColumn; i++) {
          const q = j * across + i;
          if (inside(cx(q) - x, cz(q) - z)) stood[q] = 1;
        }
    };
  for (const t of rectangles) {
    const cosTurn = Math.cos(t.turn),
      sinTurn = Math.sin(t.turn),
      wide = t.halfWide,
      long = t.halfLong;
    mark(
      t.x,
      t.z,
      Math.hypot(wide, long),
      (dx, dz) => Math.abs(dx * cosTurn - dz * sinTurn) < wide && Math.abs(dx * sinTurn + dz * cosTurn) < long,
    );
  }
  for (const f of discs) mark(f.x, f.z, f.radius, (dx, dz) => Math.hypot(dx, dz) < f.radius);
  for (let cell = 0; cell < cellCount; cell++) {
    const b = stood[cell] || blocked(cx(cell), cz(cell));
    free[cell] = b ? 0 : 1;
    clr[cell] = b ? 0 : 1e9;
  }
  // clearance: how far each cell is from anything blocked (two chamfer passes), so that ways keep to the middle of a lane
  const DIAGONAL = Math.SQRT2;
  for (let j = 0; j < across; j++)
    for (let i = 0; i < across; i++) {
      const cell = j * across + i;
      let v = clr[cell];
      if (!v) continue;
      if (i) v = Math.min(v, clr[cell - 1] + 1);
      if (j) {
        v = Math.min(v, clr[cell - across] + 1);
        if (i) v = Math.min(v, clr[cell - across - 1] + DIAGONAL);
        if (i < across - 1) v = Math.min(v, clr[cell - across + 1] + DIAGONAL);
      }
      clr[cell] = v;
    }
  for (let j = across - 1; j >= 0; j--)
    for (let i = across - 1; i >= 0; i--) {
      const cell = j * across + i;
      let v = clr[cell];
      if (!v) continue;
      if (i < across - 1) v = Math.min(v, clr[cell + 1] + 1);
      if (j < across - 1) {
        v = Math.min(v, clr[cell + across] + 1);
        if (i < across - 1) v = Math.min(v, clr[cell + across + 1] + DIAGONAL);
        if (i) v = Math.min(v, clr[cell + across - 1] + DIAGONAL);
      }
      clr[cell] = v;
    }
  const cost = new Float32Array(cellCount);
  for (let q = 0; q < cellCount; q++) {
    const m = clr[q] * side;
    cost[q] = 1 + laneCost * Math.max(0, lane - m) ** 2;
  }
  const neighbours = [1, -1, across, -across, across + 1, across - 1, -across + 1, -across - 1],
    neighbourSteps = [1, 1, 1, 1, DIAGONAL, DIAGONAL, DIAGONAL, DIAGONAL];
  const heapKeys = new Float32Array(cellCount * 4),
    heapCells = new Int32Array(cellCount * 4);
  const field = srcs => {
    // Dijkstra from a set of cells over the walkable grid (a binary heap in typed arrays, stale entries skipped)
    const metres = new Float32Array(cellCount).fill(Infinity);
    let n = 0;
    const push = (cell, key) => {
      if (n >= heapKeys.length) return;
      let i = n++;
      while (i) {
        const parent = (i - 1) >> 1;
        if (heapKeys[parent] <= key) break;
        heapKeys[i] = heapKeys[parent];
        heapCells[i] = heapCells[parent];
        i = parent;
      }
      heapKeys[i] = key;
      heapCells[i] = cell;
    };
    for (const q of srcs) {
      metres[q] = 0;
      push(q, 0);
    }
    while (n) {
      const v = heapKeys[0],
        cell = heapCells[0],
        lastKey = heapKeys[--n],
        lastCell = heapCells[n];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const least = l + 1 < n && heapKeys[l + 1] < heapKeys[l] ? l + 1 : l;
        if (heapKeys[least] >= lastKey) break;
        heapKeys[i] = heapKeys[least];
        heapCells[i] = heapCells[least];
        i = least;
      }
      heapKeys[i] = lastKey;
      heapCells[i] = lastCell;
      if (v > metres[cell]) continue;
      const column = cell % across;
      for (let direction = 0; direction < 8; direction++) {
        const o = cell + neighbours[direction];
        if (o < 0 || o >= cellCount || !free[o]) continue;
        const oi = o % across;
        if (oi - column > 1 || column - oi > 1) continue;
        if (direction > 3 && (!free[cell + (oi - column)] || !free[o - (oi - column)])) continue; // no cutting a blocked corner
        const further = v + neighbourSteps[direction] * (cost[cell] + cost[o]) * 0.5;
        if (further < metres[o]) {
          metres[o] = further;
          push(o, further);
        }
      }
    }
    return metres;
  };
  const down = (cell, metres) => {
    const out = [cell];
    for (let s = 0; s < 4000 && metres[cell] > 0; s++) {
      let best = cell,
        least = metres[cell];
      for (let n = 0; n < 8; n++) {
        const o = cell + neighbours[n];
        if (o >= 0 && o < cellCount && metres[o] < least && Math.abs((o % across) - (cell % across)) <= 1) {
          least = metres[o];
          best = o;
        }
      }
      if (best === cell) return null;
      cell = best;
      out.push(cell);
    }
    return metres[cell] === 0 ? out : null;
  };
  const clear = (a, b) => {
    const ax = cx(a),
      az = cz(a),
      bx = cx(b),
      bz = cz(b),
      n = Math.ceil(Math.hypot(bx - ax, bz - az) / (side * 0.5)),
      lim = Math.min(clr[a], clr[b], lane / side);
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
      least = 9;
    for (let dj = -4; dj <= 4; dj++)
      for (let di = -4; di <= 4; di++) {
        const cell = cellOf(x + di * side, z + dj * side);
        if (cell >= 0 && free[cell] && clr[cell] > 1.2 && Math.hypot(di, dj) < least) {
          least = Math.hypot(di, dj);
          best = cell;
        }
      }
    return best;
  };
  return { reach, free, cellOf, cx, cz, field, down, pull, nearFree };
}
