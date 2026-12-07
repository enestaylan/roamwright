// A land's roads indexed in square cells, for what must keep off them (a meadow's tufts, field walls): built once for a land
// and kept while it stands.
const ROAD_CELL = 64; // metres to a cell's side; a question looks in its own cell and the eight about it

// The roads `roads` ({ pts: [x, z][], w }) indexed; returns whether (x, z) lies within `clear` metres (up to ROAD_CELL) of a road's
// edge.
function indexRoads(roads) {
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

export { indexRoads };
