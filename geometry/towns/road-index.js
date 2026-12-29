/**
 * A land's roads indexed in square cells, for what must keep off them (a meadow's tufts, field walls) and what stands back from them
 * (a village's houses): built once for a land and kept while it stands.
 *
 * ```js
 * const onRoad = indexRoads([{ pts: [[-50, 0], [50, 0]], w: 6 }]);
 * const taken = onRoad(12, 4, 2); // within two metres of the road's edge
 * ```
 *
 * @level part
 * @need to know at once whether a place lies on a road, for grass, walls and houses that keep off
 * @module
 */

const ROAD_CELL = 64; // metres to a cell's side; a question looks in its own cell and the eight about it

// A road list as its pre-computed cell entries (`[cellKey, segment]`) and world bounds `[x0, z0, x1, z1]` expanded by half-width.
function segmentsOf(roads) {
  const entries = [];
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const road of roads) {
    const half = road.w / 2;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1],
        b = road.pts[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        segment = { x: a[0], z: a[1], dx, dz, length2: dx * dx + dz * dz || 1, half };
      const minX = Math.min(a[0], b[0]),
        maxX = Math.max(a[0], b[0]),
        minZ = Math.min(a[1], b[1]),
        maxZ = Math.max(a[1], b[1]);
      if (minX - half < x0) x0 = minX - half;
      if (maxX + half > x1) x1 = maxX + half;
      if (minZ - half < z0) z0 = minZ - half;
      if (maxZ + half > z1) z1 = maxZ + half;
      const i0 = Math.floor(minX / ROAD_CELL),
        i1 = Math.floor(maxX / ROAD_CELL),
        j0 = Math.floor(minZ / ROAD_CELL),
        j1 = Math.floor(maxZ / ROAD_CELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) entries.push([i * 65536 + j, segment]);
    }
  }
  return { entries, bounds: [x0, z0, x1, z1] };
}

// The roads' segments filed by the cells they cross, each with its start, run and half-width.
function cellsOf(roads) {
  const grid = new Map();
  for (const [key, segment] of segmentsOf(roads).entries) {
    let list = grid.get(key);
    if (!list) grid.set(key, (list = []));
    list.push(segment);
  }
  return grid;
}

/**
 * The roads indexed for what must keep off them (a meadow's tufts, field walls). The returned predicate also carries
 * `add(strips, active = true)` for temporary clearings that can be removed and restored in place with no allocation.
 * @param {{ pts: number[][], w: number }[]} roads - Each road's line of `[x, z]` points and its width, metres.
 * @returns {((x: number, z: number, clear: number) => boolean) & {
 *   add: (strips: { pts: number[][], w: number }[], active?: boolean) => {
 *     readonly active: boolean,
 *     bounds: [number, number, number, number],
 *     remove: () => boolean,
 *     restore: () => boolean,
 *   }
 * }} Whether (x, z) lies within `clear` metres (up to 64) of an active road or clearing's edge.
 */
function indexRoads(roads) {
  const grid = cellsOf(roads);
  const near = (x, z, clear) => {
    const cx = Math.floor(x / ROAD_CELL),
      cz = Math.floor(z / ROAD_CELL);
    for (let j = cz - 1; j <= cz + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const list = grid.get(i * 65536 + j);
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const s = list[k],
            t = Math.max(0, Math.min(1, ((x - s.x) * s.dx + (z - s.z) * s.dz) / s.length2)),
            dx = x - s.x - s.dx * t,
            dz = z - s.z - s.dz * t,
            reach = s.half + clear;
          if (dx * dx + dz * dz < reach * reach) return true;
        }
      }
    return false;
  };
  near.add = (strips, active = true) => {
    const { entries, bounds } = segmentsOf(strips);
    let on = false;
    function restore() {
      if (on) return false;
      for (let i = 0; i < entries.length; i++) {
        const [key, segment] = entries[i];
        let list = grid.get(key);
        if (!list) grid.set(key, (list = []));
        list.push(segment);
      }
      on = true;
      return true;
    }
    function remove() {
      if (!on) return false;
      for (let i = 0; i < entries.length; i++) {
        const [key, segment] = entries[i],
          list = grid.get(key);
        if (!list) continue;
        const at = list.indexOf(segment);
        if (at >= 0) {
          list[at] = list[list.length - 1];
          list.pop();
        }
      }
      on = false;
      return true;
    }
    if (active) restore();
    return {
      get active() {
        return on;
      },
      bounds,
      remove,
      restore,
    };
  };
  return near;
}

/**
 * The roads indexed for how far a place is from them (a village's houses stand back from its street).
 * @param {{ pts: number[][], w: number }[]} roads - Each road's line of `[x, z]` points and its width, metres.
 * @returns {(x: number, z: number) => number} Metres from (x, z) to the nearest road's middle line; Infinity where no road
 * passes within 64 m (the cells looked in).
 */
function roadDistances(roads) {
  const grid = cellsOf(roads);
  return (x, z) => {
    const cx = Math.floor(x / ROAD_CELL),
      cz = Math.floor(z / ROAD_CELL);
    let best = Infinity;
    for (let j = cz - 1; j <= cz + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const list = grid.get(i * 65536 + j);
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const s = list[k],
            t = Math.max(0, Math.min(1, ((x - s.x) * s.dx + (z - s.z) * s.dz) / s.length2));
          best = Math.min(best, Math.hypot(x - s.x - s.dx * t, z - s.z - s.dz * t));
        }
      }
    return best > ROAD_CELL ? Infinity : best;
  };
}

/**
 * The nearest point of any road to (x, z), however far: where a track from a farm or a hamlet off the road meets it. It looks
 * through every segment, so it is for a land's few sites as it is laid, not for a question asked per frame.
 * @param {{ pts: number[][], w: number }[]} roads - Each road's line of `[x, z]` points and its width, metres.
 * @param {number} x - The place, metres.
 * @param {number} z - The place, metres.
 * @returns {{ x: number, z: number, distance: number, road: object, along: number[] }|null} The point on the road's middle line,
 * metres to it, the road, and the unit direction of its segment there; null when there are no roads.
 */
function nearestOnRoads(roads, x, z) {
  let best = null;
  for (const road of roads)
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1],
        dx = road.pts[i][0] - ax,
        dz = road.pts[i][1] - az,
        length2 = dx * dx + dz * dz || 1,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length2)),
        px = ax + dx * t,
        pz = az + dz * t,
        distance = Math.hypot(x - px, z - pz);
      if (best && best.distance <= distance) continue;
      const length = Math.sqrt(length2);
      best = { x: px, z: pz, distance, road, along: [dx / length, dz / length] };
    }
  return best;
}

export { indexRoads, nearestOnRoads, roadDistances };
