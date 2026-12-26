/**
 * Cutting a garment out of a body's mesh (body-net.js): the part of it on one side of a line, with the triangles the line crosses
 * clipped where it runs, so that a hem or a neck's edge is a clean seam and not the mesh's teeth. A cut is a function of a point
 * of the sculpted body: more than 0 where there is cloth, 0 along its edge.
 *
 * @level matter
 * @module
 */
const NEAR = 0.3; // of an edge: a point this close to the line is moved onto it, so that no sliver is left

/**
 * @param {{ at: Float64Array, normal: Float64Array, index: ArrayLike<number> }} mesh - Not written to.
 * @param {function(number, number, number): number} keep - About the distance (metres) inside the edge.
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array, edge: Uint8Array }} Only the points it uses; `edge` marks
 *   those along the cut.
 */
function cutMesh({ at, normal, index }, keep) {
  const count = at.length / 3,
    before = Float64Array.from(at),
    keptShare = new Float64Array(count);
  for (let i = 0; i < count; i++) keptShare[i] = keep(before[i * 3], before[i * 3 + 1], before[i * 3 + 2]);
  // points beside the line onto it, each along the edge it is nearest on
  const share = new Float64Array(count).fill(NEAR),
    along = new Int32Array(count).fill(-1);
  for (let c = 0; c < index.length; c++) {
    const a = index[c],
      b = index[c % 3 === 2 ? c - 2 : c + 1];
    if (keptShare[a] > 0 === keptShare[b] > 0) continue;
    const t = keptShare[a] / (keptShare[a] - keptShare[b]);
    if (t < share[a]) [share[a], along[a]] = [t, b];
    if (1 - t < share[b]) [share[b], along[b]] = [1 - t, a];
  }
  for (let i = 0; i < count; i++) {
    if (along[i] < 0) continue;
    for (let k = 0; k < 3; k++) before[i * 3 + k] = at[i * 3 + k] + (at[along[i] * 3 + k] - at[i * 3 + k]) * share[i];
  }
  const on = Uint8Array.from(along, a => (a < 0 ? 0 : 1)),
    out = { at: [], normal: [], index: [], edge: [] },
    place = new Int32Array(count).fill(-1),
    crossings = new Map();
  const put = i => {
    if (place[i] < 0) {
      place[i] = out.edge.length;
      out.edge.push(on[i]);
      for (let k = 0; k < 3; k++) {
        out.at.push(before[i * 3 + k]);
        out.normal.push(normal[i * 3 + k]);
      }
    }
    return place[i];
  };
  const crossing = (a, b) => {
    const [lo, hi] = a < b ? [a, b] : [b, a],
      key = lo * count + hi;
    let i = crossings.get(key);
    if (i === undefined) {
      crossings.set(key, (i = out.edge.length));
      const t = keptShare[lo] / (keptShare[lo] - keptShare[hi]);
      out.edge.push(1);
      for (let k = 0; k < 3; k++) {
        out.at.push(before[lo * 3 + k] + (before[hi * 3 + k] - before[lo * 3 + k]) * t);
        out.normal.push(normal[lo * 3 + k] + (normal[hi * 3 + k] - normal[lo * 3 + k]) * t);
      }
    }
    return i;
  };
  const side = i => (on[i] ? 0 : keptShare[i] > 0 ? 1 : -1),
    ring = [];
  for (let t = 0; t < index.length; t += 3) {
    ring.length = 0;
    let within = false;
    for (let k = 0; k < 3; k++) {
      const a = index[t + k],
        b = index[t + ((k + 1) % 3)],
        [sa, sb] = [side(a), side(b)];
      if (sa > 0) within = true;
      if (sa >= 0) ring.push(put(a));
      if (sa * sb < 0) ring.push(crossing(a, b));
    }
    if (!within) continue;
    for (let k = 1; k + 1 < ring.length; k++) out.index.push(ring[0], ring[k], ring[k + 1]);
  }
  // a point put in for a triangle that was then left out is dropped
  const used = new Int32Array(out.edge.length).fill(-1),
    kept = { at: [], normal: [], edge: [] };
  const last = Uint32Array.from(out.index, i => {
    if (used[i] < 0) {
      used[i] = kept.edge.length;
      kept.edge.push(out.edge[i]);
      kept.at.push(out.at[i * 3], out.at[i * 3 + 1], out.at[i * 3 + 2]);
      kept.normal.push(out.normal[i * 3], out.normal[i * 3 + 1], out.normal[i * 3 + 2]);
    }
    return used[i];
  });
  return { at: Float64Array.from(kept.at), normal: Float64Array.from(kept.normal), index: last, edge: Uint8Array.from(kept.edge) };
}

/**
 * The open edges of a mesh, each a line of points in the order its triangles run.
 * @param {ArrayLike<number>} index
 * @returns {number[][]} Closed loops, without their first point again at the end.
 */
function openEdges(index) {
  const next = new Map(),
    seen = new Set();
  const key = (a, b) => a * 0x4000000 + b;
  for (let c = 0; c < index.length; c++) seen.add(key(index[c], index[c % 3 === 2 ? c - 2 : c + 1]));
  for (let c = 0; c < index.length; c++) {
    const a = index[c],
      b = index[c % 3 === 2 ? c - 2 : c + 1];
    if (!seen.has(key(b, a))) next.set(a, b);
  }
  const loops = [];
  for (const start of next.keys()) {
    const loop = [];
    let i = start;
    while (next.has(i)) {
      loop.push(i);
      const n = next.get(i);
      next.delete(i);
      i = n;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/**
 * Normals of a mesh from its own triangles, each weighing by its size.
 *
 * @param {ArrayLike<number>} at The points, three numbers each.
 * @param {ArrayLike<number>} index The triangles.
 * @param {Float64Array} [normal] Written to; without it a new array.
 * @returns {Float64Array} `normal`.
 */
function meshNormals(at, index, normal = new Float64Array(at.length)) {
  normal.fill(0);
  for (let t = 0; t < index.length; t += 3) {
    const [first, second, third] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      ux = at[second] - at[first],
      uy = at[second + 1] - at[first + 1],
      uz = at[second + 2] - at[first + 2],
      vx = at[third] - at[first],
      vy = at[third + 1] - at[first + 1],
      vz = at[third + 2] - at[first + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (const i of [first, second, third]) {
      normal[i] += x;
      normal[i + 1] += y;
      normal[i + 2] += z;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    normal[i] /= l;
    normal[i + 1] /= l;
    normal[i + 2] /= l;
  }
  return normal;
}

export { cutMesh, meshNormals, openEdges };
