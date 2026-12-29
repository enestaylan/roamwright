/**
 * What a look at a built place ends on, for tests: all faces of its ground and its houses in one, asked by rays. A face is seen from its front alone, as it is drawn.
 * @module
 */
const CELL = 1; // metres, of the squares the faces are filed in

/**
 * @returns {{ add: (faces: { position: Float32Array, faces: number }, what: string, toWorld?: (point: number[]) => number[]) => void, look: (from: number[], way: number[], far?: number) => { t: number, what: string } | null }}
 *   `add` takes a body of four corners a face; `look` gives the first face on the way, or null for the void.
 */
export function createSight() {
  const corners = [],
    whats = [],
    cells = new Map(),
    keyOf = (i, j) => (i + 32768) * 65536 + j + 32768;
  function file(a, b, c, what) {
    const n = whats.length;
    whats.push(what);
    corners.push(...a, ...b, ...c);
    const [x0, x1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])],
      [z0, z1] = [Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])];
    for (let i = Math.floor(x0 / CELL - 1e-6); i <= Math.floor(x1 / CELL + 1e-6); i++)
      for (let j = Math.floor(z0 / CELL - 1e-6); j <= Math.floor(z1 / CELL + 1e-6); j++) {
        const key = keyOf(i, j),
          list = cells.get(key);
        if (list) list.push(n);
        else cells.set(key, [n]);
      }
  }
  function meets(n, from, way) {
    const k = n * 9,
      [ax, ay, az] = [corners[k], corners[k + 1], corners[k + 2]],
      [ux, uy, uz] = [corners[k + 3] - ax, corners[k + 4] - ay, corners[k + 5] - az],
      [vx, vy, vz] = [corners[k + 6] - ax, corners[k + 7] - ay, corners[k + 8] - az],
      [px, py, pz] = [way[1] * vz - way[2] * vy, way[2] * vx - way[0] * vz, way[0] * vy - way[1] * vx],
      det = ux * px + uy * py + uz * pz;
    if (det < 1e-12) return Infinity; // from behind, or along it
    const [tx, ty, tz] = [from[0] - ax, from[1] - ay, from[2] - az],
      u = (tx * px + ty * py + tz * pz) / det,
      [qx, qy, qz] = [ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux],
      v = (way[0] * qx + way[1] * qy + way[2] * qz) / det;
    if (u < -2e-3 || v < -2e-3 || u + v > 1.002) return Infinity;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    return t > 0 ? t : Infinity;
  }
  return {
    add(faces, what, toWorld = point => point) {
      const { position } = faces,
        at = k => toWorld([position[k * 3], position[k * 3 + 1], position[k * 3 + 2]]);
      for (let n = 0; n < faces.faces; n++) {
        const [a, b, c, d] = [0, 1, 2, 3].map(k => at(n * 4 + k));
        file(a, b, c, what);
        file(b, d, c, what);
      }
    },
    look(from, way, far = 60) {
      let best = null;
      const [flatX, flatZ] = [Math.abs(way[0]), Math.abs(way[2])],
        step = flatX + flatZ < 1e-9 ? far : (CELL * 0.5) / Math.max(flatX, flatZ),
        seen = new Set();
      for (let t = 0; t <= far && (!best || t < best.t + step); t += step) {
        const key = keyOf(Math.floor((from[0] + way[0] * t) / CELL), Math.floor((from[2] + way[2] * t) / CELL));
        if (seen.has(key)) continue;
        seen.add(key);
        for (const n of cells.get(key) ?? []) {
          const own = meets(n, from, way);
          if (own < (best?.t ?? far)) best = { t: own, what: whats[n] };
        }
      }
      return best;
    },
  };
}
