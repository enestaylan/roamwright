/**
 * How much of a floor a walker comes to, by their own steps.
 *
 * ```js
 * const reached = floodFloor((at, x, z) => 1.6, { x: 0, y: 1.6, z: 0 }, { cx: 0, cz: 0, bx: 4, bz: 3 }, { cell: 0.5 });
 * ```
 *
 * @level matter
 * @need which parts of a floor somebody can get to on foot
 * @module
 */

/**
 * Floods a floor from where a walker is set down. Each step is tried by `tread(at, x, z)`, the walker's own rule (see
 * `createPlayer`), so what is reached here is what is reached by walking. `extent` is the floor's middle and half its sides.
 * Returns `reached`, the cells come to as `{x, y, z}`; `near(x, z)`, the distance to the nearest of them; and `patches`, the
 * floor that has room for the walker and is not come to, largest first, each `{cells, area, x, z}` with its middle.
 * @param tread - `(at, x, z) => eye height or null`.
 * @param start - `{x, y, z}`, the eye of one who stands at the way in.
 * @param extent - `{cx, cz, bx, bz}` in metres.
 * @param options - `cell`, metres between two steps.
 */
export function floodFloor(tread, start, extent, { cell = 0.15 } = {}) {
  const nx = Math.ceil((extent.bx * 2) / cell),
    nz = Math.ceil((extent.bz * 2) / cell),
    x0 = extent.cx - extent.bx + cell / 2,
    z0 = extent.cz - extent.bz + cell / 2,
    seen = new Uint8Array(nx * nz);
  const from = first => {
    const cells = [first];
    seen[first.i + first.k * nx] = 1;
    for (let at = 0; at < cells.length; at++) {
      const place = cells[at];
      for (let di = -1; di <= 1; di++)
        for (let dk = -1; dk <= 1; dk++) {
          const i = place.i + di,
            k = place.k + dk;
          if (i < 0 || k < 0 || i >= nx || k >= nz || seen[i + k * nx]) continue;
          const x = x0 + i * cell,
            z = z0 + k * cell,
            y = tread(place, x, z);
          if (y === null || !Number.isFinite(y)) continue;
          seen[i + k * nx] = 1;
          cells.push({ x, y, z, i, k });
        }
    }
    return cells;
  };
  const at = (v, v0, n) => Math.min(n - 1, Math.max(0, Math.round((v - v0) / cell)));
  // one who is set down between two cells stands in the nearest that has room for them
  let first = { ...start, i: at(start.x, x0, nx), k: at(start.z, z0, nz) },
    best = Infinity;
  for (let di = -3; di <= 3; di++)
    for (let dk = -3; dk <= 3; dk++) {
      const i = Math.min(nx - 1, Math.max(0, first.i + di)),
        k = Math.min(nz - 1, Math.max(0, first.k + dk)),
        x = x0 + i * cell,
        z = z0 + k * cell,
        far = Math.hypot(x - start.x, z - start.z),
        y = far < best ? tread(start, x, z) : null;
      if (y !== null) {
        best = far;
        first = { x, y, z, i, k };
      }
    }
  const reached = best < Infinity ? from(first) : [],
    patches = [];
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      if (seen[i + k * nx]) continue;
      const x = x0 + i * cell,
        z = z0 + k * cell,
        y = tread({ x, y: start.y, z }, x, z);
      if (y === null) continue;
      const cells = from({ x, y, z, i, k }),
        middle = cells[cells.length >> 1];
      patches.push({ cells: cells.length, area: cells.length * cell * cell, x: middle.x, y: middle.y, z: middle.z });
    }
  patches.sort((a, b) => b.cells - a.cells);
  return {
    reached,
    patches,
    near: (x, z) => reached.reduce((least, c) => Math.min(least, Math.hypot(c.x - x, c.z - z)), Infinity),
  };
}
