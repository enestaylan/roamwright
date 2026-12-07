// A land's roads indexed in square cells, for what must keep off them (a meadow's tufts, field walls) and what stands back
// from them (a village's houses): built once for a land and kept while it stands.
const ROAD_CELL = 64; // metres to a cell's side; a question looks in its own cell and the eight about it

// The roads' segments filed by the cells they cross, each with its start, run and half-width.
function cellsOf(roads) {
  const grid = new Map();
  for (const road of roads) {
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1],
        b = road.pts[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        segment = { x: a[0], z: a[1], dx, dz, length2: dx * dx + dz * dz || 1, half: road.w / 2 };
      const i0 = Math.floor(Math.min(a[0], b[0]) / ROAD_CELL),
        i1 = Math.floor(Math.max(a[0], b[0]) / ROAD_CELL),
        j0 = Math.floor(Math.min(a[1], b[1]) / ROAD_CELL),
        j1 = Math.floor(Math.max(a[1], b[1]) / ROAD_CELL);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const key = i * 65536 + j;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(segment);
        }
    }
  }
  return grid;
}

/**
 * The roads indexed for what must keep off them (a meadow's tufts, field walls).
 * @param {{ pts: number[][], w: number }[]} roads - Each road's line of `[x, z]` points and its width, metres.
 * @returns {(x: number, z: number, clear: number) => boolean} Whether (x, z) lies within `clear` metres (up to 64) of a road's edge.
 */
function indexRoads(roads) {
  const grid = cellsOf(roads);
  return (x, z, clear) => {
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
