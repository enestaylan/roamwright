/**
 * Thins a mesh to a number of triangles, keeping its shape: the edge whose loss moves the surface least goes first (the sum of
 * squared distances to the planes each point stands for, Garland and Heckbert's measure), in passes under a rising limit rather
 * than one at a time in order, so that a skin of tens of thousands of triangles is thinned in tens of milliseconds.
 *
 * ```js
 * const ball = new THREE.IcosahedronGeometry(1, 4),
 *   index = Uint32Array.from({ length: ball.attributes.position.count }, (_, i) => i);
 * const { index: few } = atOnce(thinMesh(Float64Array.from(ball.attributes.position.array), index, 200));
 * ```
 *
 * @level matter
 * @need a mesh of far fewer triangles that keeps its shape
 * @module
 */

const PASSES = 100,
  STEEPNESS = 7, // how fast the limit rises from pass to pass
  FIRST_LIMIT = 1e-9, // the first pass's limit, for a mesh about a unit across
  REFRESH = 5, // passes between two rebuildings of the lists of triangles about each point
  EVEN = 6e-4, // how much a point resists being moved along the skin, which keeps the triangles left near to even in size
  FLIP = 0.2; // the least a triangle's new normal may agree with its old one

/**
 * @param {Float64Array} position Three numbers to a point.
 * @param {Uint32Array} index
 * @param {number} target How many triangles to leave.
 * @param {object} [o]
 * @param {Uint8Array} [o.middle] Points of the plane x = 0, which stay on it.
 * @param {Float32Array} [o.care] How much each point's shape matters beside the others' (1 by default).
 * @param {boolean} [o.closes] For a mesh seen only as an outline: where nothing else is left to go, the small holes and bridges of the mesh are closed. Without it
 *   they are kept, and a mesh of many of them stays above its target.
 * @returns {Generator<void, { position: Float64Array, index: Uint32Array, from: Uint32Array }>} `from`: which point of the mesh each point left is, or
 *   is nearest to.
 */
function* thinMesh(position, index, target, { middle = null, care = null, closes = false } = {}) {
  const points = position.length / 3,
    places = position.slice(),
    from = Uint32Array.from({ length: points }, (_, i) => i),
    corners = index.slice(),
    triangles = index.length / 3,
    normals = new Float64Array(index.length), // each triangle's normal
    quadrics = new Float64Array(points * 10), // each point's planes, summed
    costs = new Float64Array(triangles * 4), // the cost of each edge of a triangle, and the least of them
    gone = new Uint8Array(triangles),
    dirty = new Uint8Array(triangles),
    at = new Float64Array(3),
    start = new Uint32Array(points), // for each point, where its triangles begin in the list, and how many there are
    count = new Uint32Array(points);
  let refs = null,
    left = triangles;

  const add = (v, planeA, planeB, planeC, planeD, weight) => {
    const entry = v * 10;
    quadrics[entry] += weight * planeA * planeA;
    quadrics[entry + 1] += weight * planeA * planeB;
    quadrics[entry + 2] += weight * planeA * planeC;
    quadrics[entry + 3] += weight * planeA * planeD;
    quadrics[entry + 4] += weight * planeB * planeB;
    quadrics[entry + 5] += weight * planeB * planeC;
    quadrics[entry + 6] += weight * planeB * planeD;
    quadrics[entry + 7] += weight * planeC * planeC;
    quadrics[entry + 8] += weight * planeC * planeD;
    quadrics[entry + 9] += weight * planeD * planeD;
  };
  yield; // what was made before this is a breath's work of its own
  for (let t = 0; t < triangles; t++) {
    if (t % 8192 === 8191) yield;
    const [a, b, c] = [corners[t * 3] * 3, corners[t * 3 + 1] * 3, corners[t * 3 + 2] * 3],
      ux = places[b] - places[a],
      uy = places[b + 1] - places[a + 1],
      uz = places[b + 2] - places[a + 2],
      vx = places[c] - places[a],
      vy = places[c + 1] - places[a + 1],
      vz = places[c + 2] - places[a + 2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    normals[t * 3] = nx;
    normals[t * 3 + 1] = ny;
    normals[t * 3 + 2] = nz;
    const d = -(nx * places[a] + ny * places[a + 1] + nz * places[a + 2]);
    for (let c0 = 0; c0 < 3; c0++) {
      const v = corners[t * 3 + c0];
      add(v, nx, ny, nz, d, care ? care[v] : 1);
    }
  }

  for (let v = 0; v < points; v++) {
    if (v % 8192 === 0) yield;
    const [x, y, z] = [places[v * 3], places[v * 3 + 1], places[v * 3 + 2]],
      w = EVEN * (care ? care[v] : 1);
    for (const [a, b, c, d] of [
      [1, 0, 0, -x],
      [0, 1, 0, -y],
      [0, 0, 1, -z],
    ])
      add(v, a, b, c, d, w);
  }

  const put = (x, y, z) => {
    at[0] = x;
    at[1] = y;
    at[2] = z;
  };
  const errorAt = (i, j, x, y, z) => {
    let error = 0;
    for (let k = 0; k < 2; k++) {
      const entry = (k ? j : i) * 10;
      error +=
        quadrics[entry] * x * x +
        2 * quadrics[entry + 1] * x * y +
        2 * quadrics[entry + 2] * x * z +
        2 * quadrics[entry + 3] * x +
        quadrics[entry + 4] * y * y +
        2 * quadrics[entry + 5] * y * z +
        2 * quadrics[entry + 6] * y +
        quadrics[entry + 7] * z * z +
        2 * quadrics[entry + 8] * z +
        quadrics[entry + 9];
    }
    return error;
  };
  // the least cost of joining two points, and where the point they become stands (left in `at`)
  function join(i, j) {
    const one = i * 3,
      other = j * 3,
      onPlane = middle && (middle[i] || middle[j]);
    if (onPlane && !(middle[i] && middle[j])) {
      // a point beside the middle plane goes to the one on it
      const m = middle[i] ? one : other;
      put(places[m], places[m + 1], places[m + 2]);
      return errorAt(i, j, at[0], at[1], at[2]);
    }
    const entryI = i * 10,
      entryJ = j * 10,
      mx = (places[one] + places[other]) / 2, // the middle of the edge
      my = (places[one + 1] + places[other + 1]) / 2,
      mz = (places[one + 2] + places[other + 2]) / 2;
    if (!onPlane) {
      const xx = quadrics[entryI] + quadrics[entryJ],
        xy = quadrics[entryI + 1] + quadrics[entryJ + 1],
        xz = quadrics[entryI + 2] + quadrics[entryJ + 2],
        xOffset = quadrics[entryI + 3] + quadrics[entryJ + 3],
        yy = quadrics[entryI + 4] + quadrics[entryJ + 4],
        yz = quadrics[entryI + 5] + quadrics[entryJ + 5],
        yOffset = quadrics[entryI + 6] + quadrics[entryJ + 6],
        zz = quadrics[entryI + 7] + quadrics[entryJ + 7],
        zOffset = quadrics[entryI + 8] + quadrics[entryJ + 8],
        det = xx * (yy * zz - yz * yz) - xy * (xy * zz - yz * xz) + xz * (xy * yz - yy * xz),
        size = xx + yy + zz;
      if (Math.abs(det) > 1e-4 * size * size * size) {
        const x = (-xOffset * (yy * zz - yz * yz) + xy * (yOffset * zz - yz * zOffset) - xz * (yOffset * yz - yy * zOffset)) / det,
          y = (xx * (-yOffset * zz + yz * zOffset) + xOffset * (xy * zz - yz * xz) + xz * (-xy * zOffset + yOffset * xz)) / det,
          z = (xx * (-yy * zOffset + yOffset * yz) - xy * (-xy * zOffset + yOffset * xz) - xOffset * (xy * yz - yy * xz)) / det;
        // no further from the middle of the edge than the edge is long
        if (
          (x - mx) * (x - mx) + (y - my) * (y - my) + (z - mz) * (z - mz) <
          4 *
            ((places[one] - mx) * (places[one] - mx) +
              (places[one + 1] - my) * (places[one + 1] - my) +
              (places[one + 2] - mz) * (places[one + 2] - mz))
        ) {
          put(x, y, z);
          return Math.max(0, errorAt(i, j, x, y, z));
        }
      }
    }
    let best = Infinity;
    for (let k = 0; k < 3; k++) {
      const t = k === 2 ? 0.5 : k,
        x = places[one] + (places[other] - places[one]) * t,
        y = places[one + 1] + (places[other + 1] - places[one + 1]) * t,
        z = places[one + 2] + (places[other + 2] - places[one + 2]) * t,
        e = errorAt(i, j, x, y, z);
      if (e < best) {
        best = e;
        put(x, y, z);
      }
    }
    return Math.max(0, best);
  }
  const price = t => {
    let least = Infinity;
    for (let c = 0; c < 3; c++) least = Math.min(least, (costs[t * 4 + c] = join(corners[t * 3 + c], corners[t * 3 + ((c + 1) % 3)])));
    costs[t * 4 + 3] = least;
  };
  for (let t = 0; t < triangles; t++) {
    if (t % 2048 === 0) yield;
    price(t);
  }

  function gather() {
    count.fill(0);
    for (let t = 0; t < triangles; t++) if (!gone[t]) for (let c = 0; c < 3; c++) count[corners[t * 3 + c]]++;
    let sum = 0;
    for (let v = 0; v < points; v++) {
      start[v] = sum;
      sum += count[v];
      count[v] = 0;
    }
    refs = new Array(sum);
    for (let t = 0; t < triangles; t++)
      if (!gone[t])
        for (let c = 0; c < 3; c++) {
          const v = corners[t * 3 + c];
          refs[start[v] + count[v]++] = t;
        }
  }
  // whether moving point i to (x, y, z) turns over any triangle about it that does not hold j
  function flips(i, j, x, y, z) {
    for (let r = start[i]; r < start[i] + count[i]; r++) {
      const t = refs[r];
      if (gone[t]) continue;
      const c = corners[t * 3] === i ? 0 : corners[t * 3 + 1] === i ? 1 : 2,
        p = corners[t * 3 + ((c + 1) % 3)],
        q = corners[t * 3 + ((c + 2) % 3)];
      if (p === j || q === j) continue;
      let ux = places[p * 3] - x,
        uy = places[p * 3 + 1] - y,
        uz = places[p * 3 + 2] - z,
        vx = places[q * 3] - x,
        vy = places[q * 3 + 1] - y,
        vz = places[q * 3 + 2] - z;
      const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-12,
        vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1e-12;
      ux /= ul;
      uy /= ul;
      uz /= ul;
      vx /= vl;
      vy /= vl;
      vz /= vl;
      if (Math.abs(ux * vx + uy * vy + uz * vz) > 0.997) return true; // a sliver
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx,
        l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if ((nx * normals[t * 3] + ny * normals[t * 3 + 1] + nz * normals[t * 3 + 2]) / l < FLIP) return true;
    }
    return false;
  }
  // how many points the two share as neighbours: more than two, and joining them would pinch the skin
  const seen = new Uint32Array(points); // the last edge each point was seen beside: twice its number for i, and one more for j
  let edge = 0;
  function pinches(i, j) {
    edge += 2;
    for (let r = start[i]; r < start[i] + count[i]; r++) {
      const o = refs[r] * 3;
      if (!gone[refs[r]]) seen[corners[o]] = seen[corners[o + 1]] = seen[corners[o + 2]] = edge;
    }
    let shared = 0;
    for (let r = start[j]; r < start[j] + count[j]; r++) {
      if (gone[refs[r]]) continue;
      for (let o = refs[r] * 3, end = o + 3; o < end; o++) {
        const v = corners[o];
        if (v === i || v === j || seen[v] !== edge) continue;
        seen[v] = edge + 1;
        shared++;
      }
    }
    return shared > 2;
  }

  for (let pass = 0; pass < PASSES && left > target; pass++) {
    yield;
    if (pass % REFRESH === 0) {
      gather();
      yield;
    }
    dirty.fill(0);
    // by now the limit is above any edge's cost, and what still stands is held by the holes alone
    const closing = closes && pass > PASSES / 4,
      limit = FIRST_LIMIT * (pass + 3) ** STEEPNESS;
    for (let t = 0; t < triangles && left > target; t++) {
      if (gone[t] || dirty[t] || costs[t * 4 + 3] > limit) continue;
      for (let c = 0; c < 3; c++) {
        if (costs[t * 4 + c] > limit) continue;
        let i = corners[t * 3 + c],
          j = corners[t * 3 + ((c + 1) % 3)];
        if (middle && middle[j] && !middle[i]) [i, j] = [j, i];
        join(i, j);
        const x = at[0],
          y = at[1],
          z = at[2];
        if (flips(i, j, x, y, z) || flips(j, i, x, y, z) || (!closing && pinches(i, j))) continue;
        // the point it is nearest to answers for what else is known of it
        const a = i * 3,
          b = j * 3;
        if (
          (places[b] - x) ** 2 + (places[b + 1] - y) ** 2 + (places[b + 2] - z) ** 2 <
            (places[a] - x) ** 2 + (places[a + 1] - y) ** 2 + (places[a + 2] - z) ** 2 &&
          !(middle && middle[i])
        )
          from[i] = from[j];
        places[a] = x;
        places[a + 1] = y;
        places[a + 2] = z;
        for (let k = 0; k < 10; k++) quadrics[i * 10 + k] += quadrics[j * 10 + k];
        const begin = refs.length;
        for (let n = 0; n < 2; n++) {
          const v = n ? j : i;
          for (let r = start[v], end = start[v] + count[v]; r < end; r++) {
            const u = refs[r];
            if (gone[u]) continue;
            const o = u * 3;
            if (
              (corners[o] === i || corners[o + 1] === i || corners[o + 2] === i) &&
              (corners[o] === j || corners[o + 1] === j || corners[o + 2] === j)
            ) {
              gone[u] = 1;
              left--;
              continue;
            }
            for (let k = 0; k < 3; k++) if (corners[o + k] === v) corners[o + k] = i;
            dirty[u] = 1;
            refs.push(u);
          }
        }
        start[i] = begin;
        count[i] = refs.length - begin;
        count[j] = 0;
        for (let r = begin; r < refs.length; r++) {
          const u = refs[r],
            p0 = corners[u * 3] * 3,
            p1 = corners[u * 3 + 1] * 3,
            p2 = corners[u * 3 + 2] * 3,
            ux = places[p1] - places[p0],
            uy = places[p1 + 1] - places[p0 + 1],
            uz = places[p1 + 2] - places[p0 + 2],
            vx = places[p2] - places[p0],
            vy = places[p2 + 1] - places[p0 + 1],
            vz = places[p2 + 2] - places[p0 + 2],
            nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            nz = ux * vy - uy * vx,
            l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          normals[u * 3] = nx / l;
          normals[u * 3 + 1] = ny / l;
          normals[u * 3 + 2] = nz / l;
          price(u);
        }
        break;
      }
    }
  }

  // what is left, closed up
  const place = new Int32Array(points).fill(-1),
    outPosition = [],
    outFrom = [],
    outIndex = [];
  for (let t = 0; t < triangles; t++) {
    if (gone[t]) continue;
    for (let c = 0; c < 3; c++) {
      const v = corners[t * 3 + c];
      if (place[v] < 0) {
        place[v] = outFrom.length;
        outFrom.push(from[v]);
        outPosition.push(places[v * 3], places[v * 3 + 1], places[v * 3 + 2]);
      }
      outIndex.push(place[v]);
    }
  }
  return { position: Float64Array.from(outPosition), index: Uint32Array.from(outIndex), from: Uint32Array.from(outFrom) };
}

export { thinMesh };
