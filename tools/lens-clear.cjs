// Finds shots whose lens looks through something in the way (a rope, a mast, a wall, the ground or another body's shoulder)
// by numbers, without pictures. Runs both in Node tests and injected into a running page beside movement-check.cjs.
// Pure: no Three.js, no DOM.
'use strict';

/** Thresholds for lens obstructions: screen width share, crossing durations (s), ray margins (m). */
const LENS_LIMITS = Object.freeze({
  thinWidthShare: 0.01, // narrower than 1 % of the picture's width
  thinCrossSeconds: 0.5, // crossing for under half a second is no fault when narrower than thinWidthShare
  edgeSeconds: 0.5, // how long a head may be cut off by the edge of the picture: somebody walks past
  thickMinSeconds: 0.12, // ignore single-frame cut glitches even for wide blockers
  atCut: 0.12, // seconds right after a cut during which settled positions take hold
  headRadius: 0.1, // metres: half-width of a face disc for ray/cone tests
  nearMargin: 0.04, // metres in front of the lens
  endMargin: 0.22, // metres short of a target so its own surface or ground under it is never flagged
  groundStep: 0.35, // metres between samples when marching an analytical ground heightfield
  groundTol: 0.06, // metres below the ground before counting as blocked
  minCover: 0.02, // least face or picture share to count a non-thin hit
});

const FACE_OFFSETS = [
  [0, 0],
  [0.75, 0],
  [-0.75, 0],
  [0, 0.75],
  [0, -0.75],
  [0.53, 0.53],
  [-0.53, 0.53],
  [0.53, -0.53],
  [-0.53, -0.53],
];
const AIM_INNER = [
  [0, 0],
  [0.03, 0],
  [-0.03, 0],
  [0, 0.03],
  [0, -0.03],
];
const GRID_5 = [-0.7, -0.35, 0, 0.35, 0.7];
const PROBE_AXES = [
  [1, 0],
  [0, 1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dot3 = (ax, ay, az, bx, by, bz) => ax * bx + ay * by + az * bz;

/** Fraction of a unit circle covered by the vertical strip `[lo, hi]` (each clamped to `[-1, 1]`). */
function discStripShare(lo, hi) {
  const a = clamp(lo, -1, 1),
    b = clamp(hi, -1, 1);
  if (b <= a) return 0;
  const F = u => (u * Math.sqrt(Math.max(0, 1 - u * u)) + Math.asin(u)) / Math.PI;
  return clamp(F(b) - F(a), 0, 1);
}

/**
 * Closest approach between ray `O + t*D` (`|D| = 1`, `t` in `[tMin, tMax]`) and segment `A..B`.
 * Returns `{ t, u, dist }` where `dist` is the shortest Euclidean distance between the two segments.
 */
function raySegmentClosest(ox, oy, oz, dx, dy, dz, tMin, tMax, ax, ay, az, bx, by, bz) {
  const ux = bx - ax,
    uy = by - ay,
    uz = bz - az;
  const wx = ox - ax,
    wy = oy - ay,
    wz = oz - az;
  const a = 1; // |D|^2 = 1
  const b = dot3(dx, dy, dz, ux, uy, uz);
  const c = dot3(ux, uy, uz, ux, uy, uz);
  const d = dot3(dx, dy, dz, wx, wy, wz);
  const e = dot3(ux, uy, uz, wx, wy, wz);
  const denom = a * c - b * b;
  let t, u;
  if (c < 1e-12) {
    u = 0;
    t = clamp(-d, tMin, tMax);
  } else if (denom < 1e-12) {
    t = tMin;
    u = clamp((b * t + e) / c, 0, 1);
  } else {
    t = clamp((b * e - c * d) / denom, tMin, tMax);
    u = (b * t + e) / c;
    if (u < 0) {
      u = 0;
      t = clamp(-d, tMin, tMax);
    } else if (u > 1) {
      u = 1;
      t = clamp(b - d, tMin, tMax);
    }
  }
  const rx = ox + dx * t - (ax + ux * u),
    ry = oy + dy * t - (ay + uy * u),
    rz = oz + dz * t - (az + uz * u);
  return { t, u, dist: Math.hypot(rx, ry, rz), px: ax + ux * u, py: ay + uy * u, pz: az + uz * u };
}

/** Ray vs sphere `(cx, cy, cz, r)` in `[0, tMax]`. Returns earliest hit distance or `-1`. */
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, tMax) {
  const mx = ox - cx,
    my = oy - cy,
    mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return -1;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 && t <= tMax ? t : -1;
}

/** Ray vs capsule (`A..B`, radius `r`) in `[0, tMax]`. Returns earliest hit distance or `-1`. */
function rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r, tMax) {
  const bax = bx - ax,
    bay = by - ay,
    baz = bz - az;
  const baba = bax * bax + bay * bay + baz * baz;
  if (baba < 1e-10) return raySphere(ox, oy, oz, dx, dy, dz, ax, ay, az, r, tMax);
  const oax = ox - ax,
    oay = oy - ay,
    oaz = oz - az;
  const bard = bax * dx + bay * dy + baz * dz;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz;
  const oaoa = oax * oax + oay * oay + oaz * oaz;
  let best = Infinity;

  // Check if ray origin is already inside the capsule body.
  const u0 = clamp(baoa / baba, 0, 1);
  const ix = oax - bax * u0,
    iy = oay - bay * u0,
    iz = oaz - baz * u0;
  if (ix * ix + iy * iy + iz * iz <= r * r) return 0;

  const k2 = baba - bard * bard;
  const k1 = baba * rdoa - baoa * bard;
  const k0 = baba * oaoa - baoa * baoa - r * r * baba;
  const h = k1 * k1 - k2 * k0;
  if (h >= 0 && k2 > 1e-12) {
    const t = (-k1 - Math.sqrt(h)) / k2;
    if (t >= 0 && t <= tMax) {
      const y = baoa + t * bard;
      if (y >= 0 && y <= baba) best = t;
    }
  }
  const ta = raySphere(ox, oy, oz, dx, dy, dz, ax, ay, az, r, Math.min(tMax, best));
  if (ta >= 0 && ta < best) best = ta;
  const tb = raySphere(ox, oy, oz, dx, dy, dz, bx, by, bz, r, Math.min(tMax, best));
  if (tb >= 0 && tb < best) best = tb;
  return best <= tMax ? best : -1;
}

/** Ray vs axis-aligned box `[minX..maxZ]` in `[0, tMax]`. Returns earliest hit distance or `-1`. */
function rayAabb(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1, tMax) {
  let lo = 0,
    hi = tMax;
  const slab = (o, d, min, max) => {
    if (Math.abs(d) < 1e-12) return o >= min && o <= max;
    const inv = 1 / d;
    let t1 = (min - o) * inv,
      t2 = (max - o) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > lo) lo = t1;
    if (t2 < hi) hi = t2;
    return lo <= hi;
  };
  if (!slab(ox, dx, x0, x1) || !slab(oy, dy, y0, y1) || !slab(oz, dz, z0, z1)) return -1;
  return lo <= tMax ? lo : -1;
}

/** Ray vs AABB or oriented box `{ min, max }` or `{ center, half, axes? }` in `[0, tMax]`. */
function rayBox(ox, oy, oz, dx, dy, dz, box, tMax) {
  if (box.min && box.max)
    return rayAabb(ox, oy, oz, dx, dy, dz, box.min[0], box.min[1], box.min[2], box.max[0], box.max[1], box.max[2], tMax);
  const [cx, cy, cz] = box.center,
    [hx, hy, hz] = box.half;
  const px = ox - cx,
    py = oy - cy,
    pz = oz - cz;
  if (!box.axes) return rayAabb(px, py, pz, dx, dy, dz, -hx, -hy, -hz, hx, hy, hz, tMax);
  const [ax, ay, az] = box.axes;
  const lox = dot3(px, py, pz, ax[0], ax[1], ax[2]),
    loy = dot3(px, py, pz, ay[0], ay[1], ay[2]),
    loz = dot3(px, py, pz, az[0], az[1], az[2]);
  const ldx = dot3(dx, dy, dz, ax[0], ax[1], ax[2]),
    ldy = dot3(dx, dy, dz, ay[0], ay[1], ay[2]),
    ldz = dot3(dx, dy, dz, az[0], az[1], az[2]);
  return rayAabb(lox, loy, loz, ldx, ldy, ldz, -hx, -hy, -hz, hx, hy, hz, tMax);
}

/** Möller–Trumbore ray vs triangle in `[tMin, tMax]`, respecting Three.js face culling (`side`: 0 FrontSide, 1 BackSide, 2 DoubleSide). */
function rayTriangle(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, cx, cy, cz, tMin, tMax, side = 2) {
  const e1x = bx - ax,
    e1y = by - ay,
    e1z = bz - az;
  const e2x = cx - ax,
    e2y = cy - ay,
    e2z = cz - az;
  const px = dy * e2z - dz * e2y,
    py = dz * e2x - dx * e2z,
    pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (side === 0) {
    if (det <= 1e-10) return -1;
  } else if (side === 1) {
    if (det >= -1e-10) return -1;
  } else if (Math.abs(det) < 1e-10) return -1;
  const inv = 1 / det;
  const tx = ox - ax,
    ty = oy - ay,
    tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < -1e-6 || u > 1 + 1e-6) return -1;
  const qx = ty * e1z - tz * e1y,
    qy = tz * e1x - tx * e1z,
    qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < -1e-6 || u + v > 1 + 1e-6) return -1;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t >= tMin && t <= tMax ? t : -1;
}

/**
 * Checks whether a triangle intersects a narrow cone along ray `O + t*D` (`t` in `[tMin, tMax]`) whose radius grows as
 * `t * tanAlpha`. Respects `side` (0 FrontSide, 1 BackSide, 2 DoubleSide) so backface-culled walls never trigger false hits.
 * Returns `{ t, dist, px, py, pz }` at the closest point inside the cone, or `null`.
 */
function coneHitsTriangle(ox, oy, oz, dx, dy, dz, tMin, tMax, tanAlpha, ax, ay, az, bx, by, bz, cx, cy, cz, side = 2) {
  if (side === 0 || side === 1) {
    const e1x = bx - ax,
      e1y = by - ay,
      e1z = bz - az;
    const e2x = cx - ax,
      e2y = cy - ay,
      e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y,
      ny = e1z * e2x - e1x * e2z,
      nz = e1x * e2y - e1y * e2x;
    const facing = dx * nx + dy * ny + dz * nz;
    if (side === 0 && facing >= 0) return null;
    if (side === 1 && facing <= 0) return null;
  }
  const hit = rayTriangle(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, cx, cy, cz, tMin, tMax, side);
  if (hit >= 0) return { t: hit, dist: 0, px: ox + dx * hit, py: oy + dy * hit, pz: oz + dz * hit };
  let bestT = Infinity,
    bestDist = Infinity,
    px = 0,
    py = 0,
    pz = 0;
  // Check each of the three edges against the ray segment.
  const edges = [
    [ax, ay, az, bx, by, bz],
    [bx, by, bz, cx, cy, cz],
    [cx, cy, cz, ax, ay, az],
  ];
  for (let i = 0; i < 3; i++) {
    const e = edges[i];
    const res = raySegmentClosest(ox, oy, oz, dx, dy, dz, tMin, tMax, e[0], e[1], e[2], e[3], e[4], e[5]);
    const coneR = res.t * tanAlpha;
    if (res.dist <= coneR && res.t < bestT) {
      bestT = res.t;
      bestDist = res.dist;
      // Nudge slightly toward triangle centroid so downstream thickness probes start inside the face rather than on an edge.
      const mx = (ax + bx + cx) / 3,
        my = (ay + by + cy) / 3,
        mz = (az + bz + cz) / 3;
      px = res.px + (mx - res.px) * 0.05;
      py = res.py + (my - res.py) * 0.05;
      pz = res.pz + (mz - res.pz) * 0.05;
    }
  }
  return bestT <= tMax ? { t: bestT, dist: bestDist, px, py, pz } : null;
}

/**
 * Builds a compact binary AABB BVH over a triangle mesh (indexed or non-indexed Float32 positions).
 * Zero allocations during traversal; intended to be cached per geometry in a WeakMap.
 *
 * @param {ArrayLike<number>} positions Flat `[x0, y0, z0, ...]` coordinates.
 * @param {ArrayLike<number> | null} [indices=null] Triangle vertex indices, or null for non-indexed.
 * @param {number} [start=0] First index/vertex of the draw range.
 * @param {number} [count] Number of indices/vertices in the draw range.
 * @returns {object | null} BVH structure, or null when empty.
 */
function buildMeshBvh(positions, indices = null, start = 0, count = indices ? indices.length : Math.floor(positions.length / 3)) {
  const triCount = Math.floor(count / 3);
  if (triCount <= 0) return null;
  // Flatten triangle vertex positions once so ray tests stay contiguous and independent of index buffer widths.
  const verts = new Float32Array(triCount * 9);
  const centroids = new Float32Array(triCount * 3);
  const triOrder = new Int32Array(triCount);
  let valid = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = (indices ? indices[start + t * 3] : start + t * 3) * 3;
    const i1 = (indices ? indices[start + t * 3 + 1] : start + t * 3 + 1) * 3;
    const i2 = (indices ? indices[start + t * 3 + 2] : start + t * 3 + 2) * 3;
    const ax = positions[i0],
      ay = positions[i0 + 1],
      az = positions[i0 + 2];
    const bx = positions[i1],
      by = positions[i1 + 1],
      bz = positions[i1 + 2];
    const cx = positions[i2],
      cy = positions[i2 + 1],
      cz = positions[i2 + 2];
    if (!Number.isFinite(ax + ay + az + bx + by + bz + cx + cy + cz)) continue;
    const o = valid * 9;
    verts[o] = ax;
    verts[o + 1] = ay;
    verts[o + 2] = az;
    verts[o + 3] = bx;
    verts[o + 4] = by;
    verts[o + 5] = bz;
    verts[o + 6] = cx;
    verts[o + 7] = cy;
    verts[o + 8] = cz;
    centroids[valid * 3] = (ax + bx + cx) / 3;
    centroids[valid * 3 + 1] = (ay + by + cy) / 3;
    centroids[valid * 3 + 2] = (az + bz + cz) / 3;
    triOrder[valid] = valid;
    valid++;
  }
  if (!valid) return null;
  const maxNodes = Math.max(1, valid * 2);
  const bounds = new Float32Array(maxNodes * 6);
  const leftOrFirst = new Int32Array(maxNodes);
  const rightOrCount = new Int32Array(maxNodes); // positive = right child index, negative = -(leaf tri count)
  let nodeCount = 0;
  const LEAF_SIZE = 4;

  function build(first, end) {
    const id = nodeCount++;
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity;
    let cx0 = Infinity,
      cy0 = Infinity,
      cz0 = Infinity,
      cx1 = -Infinity,
      cy1 = -Infinity,
      cz1 = -Infinity;
    for (let i = first; i < end; i++) {
      const t = triOrder[i],
        o = t * 9;
      for (let k = 0; k < 9; k += 3) {
        const vx = verts[o + k],
          vy = verts[o + k + 1],
          vz = verts[o + k + 2];
        if (vx < x0) x0 = vx;
        if (vx > x1) x1 = vx;
        if (vy < y0) y0 = vy;
        if (vy > y1) y1 = vy;
        if (vz < z0) z0 = vz;
        if (vz > z1) z1 = vz;
      }
      const c = t * 3;
      if (centroids[c] < cx0) cx0 = centroids[c];
      if (centroids[c] > cx1) cx1 = centroids[c];
      if (centroids[c + 1] < cy0) cy0 = centroids[c + 1];
      if (centroids[c + 1] > cy1) cy1 = centroids[c + 1];
      if (centroids[c + 2] < cz0) cz0 = centroids[c + 2];
      if (centroids[c + 2] > cz1) cz1 = centroids[c + 2];
    }
    const b = id * 6;
    bounds[b] = x0;
    bounds[b + 1] = y0;
    bounds[b + 2] = z0;
    bounds[b + 3] = x1;
    bounds[b + 4] = y1;
    bounds[b + 5] = z1;
    const span = end - first;
    if (span <= LEAF_SIZE) {
      leftOrFirst[id] = first;
      rightOrCount[id] = -span;
      return id;
    }
    const sx = cx1 - cx0,
      sy = cy1 - cy0,
      sz = cz1 - cz0;
    const axis = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    const midVal = axis === 0 ? (cx0 + cx1) * 0.5 : axis === 1 ? (cy0 + cy1) * 0.5 : (cz0 + cz1) * 0.5;
    let i = first,
      j = end - 1;
    while (i <= j) {
      if (centroids[triOrder[i] * 3 + axis] < midVal) i++;
      else {
        const tmp = triOrder[i];
        triOrder[i] = triOrder[j];
        triOrder[j] = tmp;
        j--;
      }
    }
    let split = i;
    if (split <= first || split >= end) split = (first + end) >> 1;
    leftOrFirst[id] = build(first, split);
    rightOrCount[id] = build(split, end);
    return id;
  }

  build(0, valid);
  return {
    verts,
    triOrder,
    bounds: bounds.subarray(0, nodeCount * 6),
    leftOrFirst: leftOrFirst.subarray(0, nodeCount),
    rightOrCount: rightOrCount.subarray(0, nodeCount),
    triangles: valid,
    stack: new Int32Array(64),
  };
}

/** Raycast against a BVH in its own local space. Returns `{ t, tri }` or `null`. */
function raycastBvh(bvh, ox, oy, oz, dx, dy, dz, tMin, tMax, side = 2) {
  if (!bvh) return null;
  const { verts, triOrder, bounds, leftOrFirst, rightOrCount, stack } = bvh;
  let sp = 0,
    bestT = tMax,
    bestTri = -1;
  stack[sp++] = 0;
  while (sp > 0) {
    const id = stack[--sp],
      b = id * 6;
    if (rayAabb(ox, oy, oz, dx, dy, dz, bounds[b], bounds[b + 1], bounds[b + 2], bounds[b + 3], bounds[b + 4], bounds[b + 5], bestT) < 0)
      continue;
    const rc = rightOrCount[id];
    if (rc < 0) {
      const first = leftOrFirst[id],
        end = first - rc;
      for (let i = first; i < end; i++) {
        const tri = triOrder[i],
          o = tri * 9;
        const t = rayTriangle(
          ox,
          oy,
          oz,
          dx,
          dy,
          dz,
          verts[o],
          verts[o + 1],
          verts[o + 2],
          verts[o + 3],
          verts[o + 4],
          verts[o + 5],
          verts[o + 6],
          verts[o + 7],
          verts[o + 8],
          tMin,
          bestT,
          side,
        );
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestTri = tri;
        }
      }
    } else {
      stack[sp++] = leftOrFirst[id];
      stack[sp++] = rc;
    }
  }
  return bestTri >= 0 ? { t: bestT, tri: bestTri } : null;
}

/** Narrow cone query against a BVH in its local space (`tanAlpha = faceRadius / reach`). Returns `{ t, tri, dist, px, py, pz }` or `null`. */
function coneRaycastBvh(bvh, ox, oy, oz, dx, dy, dz, tMin, tMax, tanAlpha, side = 2) {
  if (!bvh) return null;
  const { verts, triOrder, bounds, leftOrFirst, rightOrCount, stack } = bvh;
  const padMax = tMax * tanAlpha;
  let sp = 0,
    bestT = tMax,
    bestTri = -1,
    bestDist = Infinity,
    bestPx = 0,
    bestPy = 0,
    bestPz = 0;
  stack[sp++] = 0;
  while (sp > 0) {
    const id = stack[--sp],
      b = id * 6;
    // Conservative padded AABB test: expand by cone radius at the farthest point of the box along the ray.
    const pad = Math.min(padMax, bestT * tanAlpha);
    if (
      rayAabb(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        bounds[b] - pad,
        bounds[b + 1] - pad,
        bounds[b + 2] - pad,
        bounds[b + 3] + pad,
        bounds[b + 4] + pad,
        bounds[b + 5] + pad,
        bestT,
      ) < 0
    )
      continue;
    const rc = rightOrCount[id];
    if (rc < 0) {
      const first = leftOrFirst[id],
        end = first - rc;
      for (let i = first; i < end; i++) {
        const tri = triOrder[i],
          o = tri * 9;
        const hit = coneHitsTriangle(
          ox,
          oy,
          oz,
          dx,
          dy,
          dz,
          tMin,
          bestT,
          tanAlpha,
          verts[o],
          verts[o + 1],
          verts[o + 2],
          verts[o + 3],
          verts[o + 4],
          verts[o + 5],
          verts[o + 6],
          verts[o + 7],
          verts[o + 8],
          side,
        );
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          bestTri = tri;
          bestDist = hit.dist;
          bestPx = hit.px;
          bestPy = hit.py;
          bestPz = hit.pz;
        }
      }
    } else {
      stack[sp++] = leftOrFirst[id];
      stack[sp++] = rc;
    }
  }
  return bestTri >= 0 ? { t: bestT, tri: bestTri, dist: bestDist, px: bestPx, py: bestPy, pz: bestPz } : null;
}

/** Transforms a ray `(O, D)` by a column-major 4x4 inverse matrix `m` (16 floats). Returns `{ ox, oy, oz, dx, dy, dz, scale }`. */
function transformRay(ox, oy, oz, dx, dy, dz, m) {
  const lox = m[0] * ox + m[4] * oy + m[8] * oz + m[12];
  const loy = m[1] * ox + m[5] * oy + m[9] * oz + m[13];
  const loz = m[2] * ox + m[6] * oy + m[10] * oz + m[14];
  const rdx = m[0] * dx + m[4] * dy + m[8] * dz;
  const rdy = m[1] * dx + m[5] * dy + m[9] * dz;
  const rdz = m[2] * dx + m[6] * dy + m[10] * dz;
  const scale = Math.hypot(rdx, rdy, rdz) || 1;
  return { ox: lox, oy: loy, oz: loz, dx: rdx / scale, dy: rdy / scale, dz: rdz / scale, scale };
}

/** Tests a single world-space ray against one obstacle descriptor. Returns `{ t, part? }` or `null`. */
function rayObstacle(obstacle, ox, oy, oz, dx, dy, dz, tMin, tMax, limits) {
  switch (obstacle.kind) {
    case 'line':
    case 'cylinder': {
      const [ax, ay, az] = obstacle.a,
        [bx, by, bz] = obstacle.b;
      const t = rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, obstacle.radius, tMax);
      return t >= 0 && t <= tMax ? { t } : null;
    }
    case 'box': {
      const t = rayBox(ox, oy, oz, dx, dy, dz, obstacle, tMax);
      return t >= 0 && t <= tMax ? { t } : null;
    }
    case 'body': {
      let best = Infinity,
        part = '';
      for (let i = 0; i < obstacle.parts.length; i++) {
        const p = obstacle.parts[i];
        const t = rayCapsule(ox, oy, oz, dx, dy, dz, p.a[0], p.a[1], p.a[2], p.b[0], p.b[1], p.b[2], p.radius, Math.min(tMax, best));
        if (t >= 0 && t < best) {
          best = t;
          part = p.part || 'body';
        }
      }
      return best <= tMax ? { t: best, part } : null;
    }
    case 'mesh': {
      const side = obstacle.side ?? 2;
      const m = obstacle.invMatrix;
      if (m) {
        const lr = transformRay(ox, oy, oz, dx, dy, dz, m);
        const hit = raycastBvh(obstacle.bvh, lr.ox, lr.oy, lr.oz, lr.dx, lr.dy, lr.dz, tMin * lr.scale, tMax * lr.scale, side);
        return hit ? { t: hit.t / lr.scale, tri: hit.tri } : null;
      }
      const hit = raycastBvh(obstacle.bvh, ox, oy, oz, dx, dy, dz, tMin, tMax, side);
      return hit ? { t: hit.t, tri: hit.tri } : null;
    }
    case 'ground': {
      const sample = obstacle.sample;
      if (typeof sample !== 'function') return null;
      const step = limits.groundStep,
        tol = limits.groundTol;
      if (oy < sample(ox, oz) - tol) return { t: 0 };
      let prevT = tMin;
      for (let t = tMin + step; t <= tMax + 1e-6; t += step) {
        const s = Math.min(t, tMax);
        const px = ox + dx * s,
          py = oy + dy * s,
          pz = oz + dz * s;
        if (py < sample(px, pz) - tol) {
          let lo = prevT,
            hi = s;
          for (let k = 0; k < 5; k++) {
            const mid = (lo + hi) * 0.5;
            if (oy + dy * mid < sample(ox + dx * mid, oz + dz * mid) - tol) hi = mid;
            else lo = mid;
          }
          return { t: hi };
        }
        prevT = s;
      }
      return null;
    }
    default:
      return null;
  }
}

/** Computes an orthonormal camera basis `{ eye, forward, right, up, halfTanY, halfTanX }` from `camera`. */
function cameraBasis(camera) {
  const eye = camera.eye;
  let fx, fy, fz;
  if (camera.forward) {
    [fx, fy, fz] = camera.forward;
  } else {
    fx = camera.aim[0] - eye[0];
    fy = camera.aim[1] - eye[1];
    fz = camera.aim[2] - eye[2];
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }
  let rx, ry, rz;
  if (camera.right) {
    [rx, ry, rz] = camera.right;
  } else {
    // world up (0, 1, 0) cross forward -> right = forward cross up
    rx = -fz;
    ry = 0;
    rz = fx;
    const rl = Math.hypot(rx, ry, rz);
    if (rl < 1e-5) {
      rx = 1;
      ry = 0;
      rz = 0;
    } else {
      rx /= rl;
      rz /= rl;
    }
  }
  let ux, uy, uz;
  if (camera.up) {
    [ux, uy, uz] = camera.up;
  } else {
    ux = ry * fz - rz * fy;
    uy = rz * fx - rx * fz;
    uz = rx * fy - ry * fx;
  }
  const fovRad = ((camera.fov || 50) * Math.PI) / 180;
  const aspect = camera.aspect || 16 / 9;
  const halfTanY = Math.tan(fovRad * 0.5);
  const halfTanX = halfTanY * aspect;
  return { eye, forward: [fx, fy, fz], right: [rx, ry, rz], up: [ux, uy, uz], halfTanX, halfTanY };
}

/**
 * Estimates the true projected width share (`0..1` of picture width) and world thickness (m) of a feature hit by a ray
 * on a mesh or box by probing outward along 4 axes perpendicular to the ray at the hit depth.
 */
function probeFeatureThickness(obstacle, eye, dir, right, up, hitT, halfTanX, limits) {
  const depthTol = Math.max(0.35, hitT * 0.14);
  const viewWidth = Math.max(0.05, 2 * hitT * halfTanX);
  const maxStep = Math.min(viewWidth * 0.5, 6);
  const steps = [0.004, 0.008, 0.015, 0.03, 0.06, 0.12, 0.25, 0.5, 1.0, 2.0, 4.0];
  let minSpan = Infinity,
    maxSpan = 0;
  for (let a = 0; a < PROBE_AXES.length; a++) {
    const [cx, cy] = PROBE_AXES[a];
    const ax = right[0] * cx + up[0] * cy;
    const ay = right[1] * cx + up[1] * cy;
    const az = right[2] * cx + up[2] * cy;
    let span = 0;
    for (const sign of [-1, 1]) {
      let reached = 0;
      let missAt = maxStep;
      for (let s = 0; s < steps.length; s++) {
        const off = steps[s];
        if (off > maxStep) break;
        const tx = eye[0] + dir[0] * hitT + ax * sign * off;
        const ty = eye[1] + dir[1] * hitT + ay * sign * off;
        const tz = eye[2] + dir[2] * hitT + az * sign * off;
        const rdx = tx - eye[0],
          rdy = ty - eye[1],
          rdz = tz - eye[2];
        const rlen = Math.hypot(rdx, rdy, rdz) || 1;
        const hit = rayObstacle(
          obstacle,
          eye[0],
          eye[1],
          eye[2],
          rdx / rlen,
          rdy / rlen,
          rdz / rlen,
          Math.max(0, hitT - depthTol),
          hitT + depthTol,
          limits,
        );
        if (hit) reached = off;
        else {
          missAt = off;
          break;
        }
      }
      // One bisection step sharpens the boundary between thin ropes and wider posts.
      if (missAt > reached) {
        const mid = (reached + missAt) * 0.5;
        const tx = eye[0] + dir[0] * hitT + ax * sign * mid;
        const ty = eye[1] + dir[1] * hitT + ay * sign * mid;
        const tz = eye[2] + dir[2] * hitT + az * sign * mid;
        const rdx = tx - eye[0],
          rdy = ty - eye[1],
          rdz = tz - eye[2];
        const rlen = Math.hypot(rdx, rdy, rdz) || 1;
        if (
          rayObstacle(
            obstacle,
            eye[0],
            eye[1],
            eye[2],
            rdx / rlen,
            rdy / rlen,
            rdz / rlen,
            Math.max(0, hitT - depthTol),
            hitT + depthTol,
            limits,
          )
        )
          reached = mid;
      }
      span += reached;
    }
    // Any hit triangle has non-zero width; use at least the finest probe step if the centre hit was a hairline.
    const measured = Math.max(span, steps[0] * 1.5);
    if (measured < minSpan) minSpan = measured;
    if (measured > maxSpan) maxSpan = measured;
  }
  return { worldThickness: minSpan, aspect: maxSpan / Math.max(minSpan, 1e-4), widthShare: clamp(minSpan / viewWidth, 0, 1) };
}

/** Computes width share (`0..1` of picture width) for any obstacle hit at `hitT`. */
function widthShareOf(obstacle, hitT, basis, rayDir, limits) {
  const viewWidth = Math.max(0.05, 2 * Math.max(hitT, 0.05) * basis.halfTanX);
  if (obstacle.kind === 'line' || obstacle.kind === 'cylinder') {
    const worldThickness = obstacle.radius * 2;
    return { worldThickness, aspect: 10, widthShare: clamp(worldThickness / viewWidth, 0, 1) };
  }
  if (obstacle.kind === 'body') {
    const r = obstacle.hitRadius ?? obstacle.parts[0]?.radius ?? 0.22;
    const worldThickness = r * 2;
    return { worldThickness, aspect: 2, widthShare: clamp(worldThickness / viewWidth, 0, 1) };
  }
  if (obstacle.kind === 'ground') return { worldThickness: viewWidth, aspect: 1, widthShare: 1 };
  return probeFeatureThickness(obstacle, basis.eye, rayDir, basis.right, basis.up, Math.max(hitT, 0.08), basis.halfTanX, limits);
}

/** Measures the fraction of the 5x5 picture grid blocked by `obstacle` nearer than `maxDist`. */
function measurePictureCover(obstacle, basis, maxDist, limits) {
  let blocked = 0;
  const total = GRID_5.length * GRID_5.length;
  const [ex, ey, ez] = basis.eye;
  const [fx, fy, fz] = basis.forward;
  const [rx, ry, rz] = basis.right;
  const [ux, uy, uz] = basis.up;
  for (let i = 0; i < GRID_5.length; i++) {
    const nx = GRID_5[i] * basis.halfTanX;
    for (let j = 0; j < GRID_5.length; j++) {
      const ny = GRID_5[j] * basis.halfTanY;
      const dx = fx + rx * nx + ux * ny;
      const dy = fy + ry * nx + uy * ny;
      const dz = fz + rz * nx + uz * ny;
      const len = Math.hypot(dx, dy, dz) || 1;
      if (rayObstacle(obstacle, ex, ey, ez, dx / len, dy / len, dz / len, 0, maxDist, limits)) blocked++;
    }
  }
  return blocked / total;
}

/** Builds a descriptive blocker label from obstacle metadata and measured cross-section. */
function classifyBlocker(obstacle, part, metrics) {
  if (obstacle.kind === 'body') {
    const who = obstacle.name || obstacle.actorId || 'body';
    return part && part !== 'body' ? `${part} (${who})` : `body (${who})`;
  }
  if (obstacle.kind === 'ground') return obstacle.name || 'ground';
  if (obstacle.name) {
    if (obstacle.kind === 'mesh' && obstacle.autoClassify) {
      const shape =
        metrics.worldThickness < 0.09 && metrics.aspect > 2.2
          ? 'rope'
          : metrics.worldThickness < 0.72 && metrics.aspect > 2.2
            ? 'mast/post'
            : obstacle.materialKind || 'set piece';
      return obstacle.name.toLowerCase().includes(shape.split('/')[0]) ? obstacle.name : `${shape} (${obstacle.name})`;
    }
    return obstacle.name;
  }
  if (obstacle.kind === 'line') return 'rope';
  if (obstacle.kind === 'cylinder') return 'mast';
  if (obstacle.kind === 'box') return 'wall';
  if (metrics.worldThickness < 0.09 && metrics.aspect > 2.2) return 'rope';
  if (metrics.worldThickness < 0.72 && metrics.aspect > 2.2) return 'mast/post';
  return obstacle.materialKind || 'set piece';
}

/**
 * Evaluates one frame of rays from the camera lens to each target (speaking or shot-named heads, and the shot's aim)
 * against `obstacles`.
 *
 * @param {{ camera: object, targets: object[], obstacles: object[] }} sceneFrame
 * @param {Partial<typeof LENS_LIMITS>} [limits]
 * @returns {Array<{ targetKind: string, targetId: string, speaking: boolean, blocker: string, blockerKind: string,
 *   dist: number, widthShare: number, faceCover: number, pictureCover: number }>}
 */
function checkShotLens(sceneFrame, limits) {
  const at = { ...LENS_LIMITS, ...limits };
  const basis = cameraBasis(sceneFrame.camera);
  const [ex, ey, ez] = basis.eye;
  const targets = sceneFrame.targets || [];
  const obstacles = sceneFrame.obstacles || [];
  const headTargetIds = new Set(targets.filter(t => t.kind === 'head' && t.actorId).map(t => t.actorId));
  const nearClip = sceneFrame.camera.near ?? at.nearMargin;
  const hits = [];

  for (let ti = 0; ti < targets.length; ti++) {
    const target = targets[ti];
    const [tx, ty, tz] = target.point;
    const vx = tx - ex,
      vy = ty - ey,
      vz = tz - ez;
    const reach = Math.hypot(vx, vy, vz);
    if (reach < 0.25) continue;
    const dx = vx / reach,
      dy = vy / reach,
      dz = vz / reach;
    const maxDist = Math.max(0.05, reach - Math.min(at.endMargin, reach * 0.2));

    if (target.kind === 'head') {
      const faceR = target.radius ?? at.headRadius;
      const tanAlpha = faceR / reach;
      // Local right/up perpendicular to the lens->head ray for the face disc fan.
      let sx = -dz,
        sy = 0,
        sz = dx;
      const sl = Math.hypot(sx, sz);
      if (sl < 1e-5) {
        sx = 1;
        sz = 0;
      } else {
        sx /= sl;
        sz /= sl;
      }
      const uy = dz * sx - dx * sz,
        ux = -sz * dy,
        uz = sx * dy;
      const ul = Math.hypot(ux, uy, uz) || 1;
      const rux = ux / ul,
        ruy = uy / ul,
        ruz = uz / ul;

      let bestHit = null;
      for (let oi = 0; oi < obstacles.length; oi++) {
        const obs = obstacles[oi];
        if (obs.kind === 'body' && target.actorId && obs.actorId === target.actorId) continue;
        if (obs.kind === 'body' && obs.actorId && target.ignoreActorIds?.includes(obs.actorId)) continue;
        // 1. Check narrow cone / closest approach so thin ropes never slip between grid rays.
        let coneT = -1,
          coneDist = Infinity,
          coneDir = null,
          hitPart = '',
          hitRadius = obs.radius;
        if (obs.kind === 'line' || obs.kind === 'cylinder') {
          const close = raySegmentClosest(ex, ey, ez, dx, dy, dz, 0, maxDist, obs.a[0], obs.a[1], obs.a[2], obs.b[0], obs.b[1], obs.b[2]);
          const faceRAtT = Math.max(0.005, close.t * tanAlpha);
          if (close.dist <= obs.radius + faceRAtT) {
            coneT = close.t;
            coneDist = close.dist;
          } else continue;
        } else if (obs.kind === 'body') {
          let any = false;
          for (let p = 0; p < obs.parts.length; p++) {
            const part = obs.parts[p];
            const close = raySegmentClosest(
              ex,
              ey,
              ez,
              dx,
              dy,
              dz,
              0,
              maxDist,
              part.a[0],
              part.a[1],
              part.a[2],
              part.b[0],
              part.b[1],
              part.b[2],
            );
            if (close.dist <= part.radius + close.t * tanAlpha && close.t < (coneT < 0 ? Infinity : coneT)) {
              any = true;
              coneT = close.t;
              coneDist = close.dist;
              hitPart = part.part || 'body';
              hitRadius = part.radius;
            }
          }
          if (!any) continue;
        } else if (obs.kind === 'mesh') {
          const m = obs.invMatrix;
          const lr = m ? transformRay(ex, ey, ez, dx, dy, dz, m) : { ox: ex, oy: ey, oz: ez, dx, dy, dz, scale: 1 };
          const cone = coneRaycastBvh(
            obs.bvh,
            lr.ox,
            lr.oy,
            lr.oz,
            lr.dx,
            lr.dy,
            lr.dz,
            nearClip * lr.scale,
            maxDist * lr.scale,
            tanAlpha,
            obs.side ?? 2,
          );
          if (!cone) continue;
          coneT = cone.t / lr.scale;
          coneDist = cone.dist / lr.scale;
          // Transform the local triangle hit point back to world space (if matrix supplied) to aim thickness probes at the feature.
          const wm = obs.matrix;
          const wx = wm ? wm[0] * cone.px + wm[4] * cone.py + wm[8] * cone.pz + wm[12] : cone.px;
          const wy = wm ? wm[1] * cone.px + wm[5] * cone.py + wm[9] * cone.pz + wm[13] : cone.py;
          const wz = wm ? wm[2] * cone.px + wm[6] * cone.py + wm[10] * cone.pz + wm[14] : cone.pz;
          const hdx = wx - ex,
            hdy = wy - ey,
            hdz = wz - ez;
          const hlen = Math.hypot(hdx, hdy, hdz) || 1;
          coneDir = [hdx / hlen, hdy / hlen, hdz / hlen];
        }

        // 2. Cast 9-ray fan across the face disc to measure face coverage.
        let blocked = 0,
          nearestT = Infinity,
          rayPart = hitPart,
          hitDir = coneDir || [dx, dy, dz];
        for (let k = 0; k < FACE_OFFSETS.length; k++) {
          const [oxf, oyf] = FACE_OFFSETS[k];
          const px = tx + (sx * oxf + rux * oyf) * faceR;
          const py = ty + (sy * oxf + ruy * oyf) * faceR;
          const pz = tz + (sz * oxf + ruz * oyf) * faceR;
          const rx = px - ex,
            ry = py - ey,
            rz = pz - ez;
          const rlen = Math.hypot(rx, ry, rz) || 1;
          const hit = rayObstacle(obs, ex, ey, ez, rx / rlen, ry / rlen, rz / rlen, obs.kind === 'mesh' ? nearClip : 0, maxDist, at);
          if (hit) {
            blocked++;
            if (hit.t < nearestT) {
              nearestT = hit.t;
              hitDir = [rx / rlen, ry / rlen, rz / rlen];
              if (hit.part) rayPart = hit.part;
            }
          }
        }
        const hitT = nearestT < Infinity ? nearestT : coneT;
        if (hitT < 0 || hitT > maxDist) continue;

        let faceCover = blocked / FACE_OFFSETS.length;
        // Analytical strip coverage for thin lines/capsules (and thin mesh hits caught by the cone between grid samples).
        if (obs.kind === 'line' || obs.kind === 'cylinder') {
          const faceRAtT = Math.max(0.005, hitT * tanAlpha);
          const strip = discStripShare((coneDist - obs.radius) / faceRAtT, (coneDist + obs.radius) / faceRAtT);
          faceCover = Math.max(faceCover, strip);
        } else if (obs.kind === 'mesh' && blocked === 0 && coneT >= 0) {
          // Ray missed the 9 samples because the mesh feature (e.g. thin rope) sits between them; probe its true width at the hit.
          const metrics = widthShareOf(obs, coneT, basis, hitDir, at);
          const faceRAtT = Math.max(0.005, coneT * tanAlpha);
          const halfThick = metrics.worldThickness * 0.5;
          faceCover = discStripShare((coneDist - halfThick) / faceRAtT, (coneDist + halfThick) / faceRAtT);
          if (faceCover <= 0 && metrics.widthShare < at.thinWidthShare) continue;
          const blocker = classifyBlocker(obs, rayPart, metrics);
          const cand = {
            targetKind: 'head',
            targetId: target.id,
            speaking: Boolean(target.speaking),
            blocker,
            blockerKind: obs.kind,
            blockerId: obs.actorId ?? obs.objectId ?? null,
            dist: coneT,
            widthShare: metrics.widthShare,
            faceCover: Math.max(faceCover, 0.05),
            pictureCover: metrics.widthShare,
          };
          if (!bestHit || cand.dist < bestHit.dist) bestHit = cand;
          continue;
        }
        if (faceCover <= 0) continue;

        const probeObs = obs.kind === 'body' ? { ...obs, hitRadius } : obs;
        const metrics = widthShareOf(probeObs, hitT, basis, hitDir, at);
        // Secondary (non-speaking, non-camOn) actors completely behind a solid wall/ground are in another room or off-set,
        // not part of the visible shot; still flag ropes, masts, passing bodies, and partial foreground obstructions on them.
        if (
          target.primary === false &&
          (obs.kind === 'mesh' || obs.kind === 'box' || obs.kind === 'ground') &&
          faceCover >= 0.95 &&
          metrics.widthShare >= 0.15 &&
          !(metrics.worldThickness < 0.72 && metrics.aspect > 2.2)
        ) {
          continue;
        }
        const blocker = classifyBlocker(obs, rayPart, metrics);
        const cand = {
          targetKind: 'head',
          targetId: target.id,
          speaking: Boolean(target.speaking),
          blocker,
          blockerKind: obs.kind,
          blockerId: obs.actorId ?? obs.objectId ?? null,
          dist: hitT,
          widthShare: metrics.widthShare,
          faceCover,
          pictureCover:
            obs.kind === 'box' || obs.kind === 'ground' || (obs.kind === 'mesh' && metrics.widthShare >= 0.08)
              ? measurePictureCover(obs, basis, maxDist, at)
              : metrics.widthShare,
        };
        if (!bestHit || cand.dist < bestHit.dist) bestHit = cand;
      }
      if (bestHit) hits.push(bestHit);
    } else {
      // Shot aim: stop short of the subject zone around the aim so objects/people BEING filmed at the aim are not flagged.
      const aimMaxDist = Math.max(0.05, Math.min(reach * 0.74, reach - Math.max(at.endMargin, 1.2)));
      const aimConeTan = basis.halfTanX * 0.035;
      let bestHit = null;
      for (let oi = 0; oi < obstacles.length; oi++) {
        const obs = obstacles[oi];
        // People who are the shot's own subjects are what the camera aims at, not obstructions blocking the aim.
        if (obs.kind === 'body' && obs.actorId && headTargetIds.has(obs.actorId)) continue;
        let blocked = 0,
          nearestT = Infinity,
          rayPart = '',
          hitDir = [dx, dy, dz];
        const rayMin = obs.kind === 'mesh' ? nearClip : 0;
        for (let k = 0; k < AIM_INNER.length; k++) {
          const [ax, ay] = AIM_INNER[k];
          const rdx = dx + basis.right[0] * ax * basis.halfTanX + basis.up[0] * ay * basis.halfTanY;
          const rdy = dy + basis.right[1] * ax * basis.halfTanX + basis.up[1] * ay * basis.halfTanY;
          const rdz = dz + basis.right[2] * ax * basis.halfTanX + basis.up[2] * ay * basis.halfTanY;
          const rlen = Math.hypot(rdx, rdy, rdz) || 1;
          const hit = rayObstacle(obs, ex, ey, ez, rdx / rlen, rdy / rlen, rdz / rlen, rayMin, aimMaxDist, at);
          if (hit) {
            blocked++;
            if (hit.t < nearestT) {
              nearestT = hit.t;
              rayPart = hit.part || '';
              hitDir = [rdx / rlen, rdy / rlen, rdz / rlen];
            }
          }
        }
        // Thin rigging crossing the exact aim centre: check line/cylinder distance or narrow mesh cone.
        if (!blocked && (obs.kind === 'line' || obs.kind === 'cylinder')) {
          const close = raySegmentClosest(
            ex,
            ey,
            ez,
            dx,
            dy,
            dz,
            rayMin,
            aimMaxDist,
            obs.a[0],
            obs.a[1],
            obs.a[2],
            obs.b[0],
            obs.b[1],
            obs.b[2],
          );
          const aimSlack = close.t * basis.halfTanX * 0.03;
          if (close.dist <= obs.radius + aimSlack) {
            blocked = 1;
            nearestT = close.t;
          }
        } else if (!blocked && obs.kind === 'mesh') {
          const m = obs.invMatrix;
          const lr = m ? transformRay(ex, ey, ez, dx, dy, dz, m) : { ox: ex, oy: ey, oz: ez, dx, dy, dz, scale: 1 };
          const cone = coneRaycastBvh(
            obs.bvh,
            lr.ox,
            lr.oy,
            lr.oz,
            lr.dx,
            lr.dy,
            lr.dz,
            nearClip * lr.scale,
            aimMaxDist * lr.scale,
            aimConeTan,
            obs.side ?? 2,
          );
          if (cone) {
            blocked = 1;
            nearestT = cone.t / lr.scale;
            const wm = obs.matrix;
            const wx = wm ? wm[0] * cone.px + wm[4] * cone.py + wm[8] * cone.pz + wm[12] : cone.px;
            const wy = wm ? wm[1] * cone.px + wm[5] * cone.py + wm[9] * cone.pz + wm[13] : cone.py;
            const wz = wm ? wm[2] * cone.px + wm[6] * cone.py + wm[10] * cone.pz + wm[14] : cone.pz;
            const hdx = wx - ex,
              hdy = wy - ey,
              hdz = wz - ez;
            const hlen = Math.hypot(hdx, hdy, hdz) || 1;
            hitDir = [hdx / hlen, hdy / hlen, hdz / hlen];
          }
        }
        if (!blocked || nearestT > aimMaxDist) continue;
        // Skip tiny distant threads or minor props on aim shots unless they meaningfully cover the picture or are foreground rigging.
        const metrics = widthShareOf(obs, nearestT, basis, hitDir, at);
        const pictureCover =
          obs.kind === 'line' || obs.kind === 'cylinder'
            ? metrics.widthShare
            : Math.max(metrics.widthShare, measurePictureCover(obs, basis, aimMaxDist, at));
        const isRig =
          obs.kind === 'line' || obs.kind === 'cylinder' || (obs.kind === 'mesh' && metrics.worldThickness < 0.72 && metrics.aspect > 2.2);
        if (isRig ? metrics.widthShare < 0.008 && pictureCover < 0.08 : metrics.widthShare < 0.04 && pictureCover < 0.08) continue;
        const blocker = classifyBlocker(obs, rayPart, metrics);
        const cand = {
          targetKind: 'aim',
          targetId: target.id || 'aim',
          speaking: false,
          blocker,
          blockerKind: obs.kind,
          blockerId: obs.actorId ?? obs.objectId ?? null,
          dist: nearestT,
          widthShare: metrics.widthShare,
          faceCover: 0,
          pictureCover,
        };
        if (!bestHit || cand.dist < bestHit.dist) bestHit = cand;
      }
      if (bestHit) hits.push(bestHit);
    }
  }
  return hits;
}

/** Formats a single obstruction report line in plain English. */
function formatLensMeasure(entry) {
  const pct = v => `${Math.round(v * 100)}%`;
  const cover = entry.targetKind === 'head' ? `${pct(entry.faceCover)} of face` : `${pct(entry.pictureCover)} of picture`;
  return `${entry.blocker} covers ${cover} (${(entry.widthShare * 100).toFixed(1)}% width) for ${entry.duration.toFixed(1)} s`;
}

/** Severity score used to sort reported faults worst first. */
function lensSeverity(entry) {
  const weight = entry.targetKind === 'head' ? (entry.speaking ? 2.5 : 1.8) : 1.0;
  const cover = Math.max(entry.faceCover, entry.pictureCover, entry.widthShare);
  return weight * cover * Math.min(entry.duration, 15);
}

/**
 * Tracks lens obstructions from frame to frame across a film and reports qualifying faults, worst first.
 *
 * A blocker thinner than `thinWidthShare` (1% of picture width) that crosses for under `thinCrossSeconds` (0.5 s)
 * is ignored. Spans reset on camera cuts so each shot is judged cleanly.
 *
 * @param {Partial<typeof LENS_LIMITS>} [limits]
 * @returns {{ frame: (now: object, onFault?: Function) => void, finish: (onFault?: Function) => void,
 *   faults: () => Array<object>, spans: () => Array<object> }}
 */
function createLensJudge(limits) {
  const at = { ...LENS_LIMITS, ...limits };
  const active = new Map(); // key -> ongoing obstruction span
  const closed = [];
  const worst = new Map(); // key -> worst fault recorded
  let lastCut = -Infinity;

  function commitSpan(span, onFault) {
    const thin = span.maxWidthShare < at.thinWidthShare;
    if (thin && span.duration < at.thinCrossSeconds) return;
    const minSec =
      span.blockerKind === 'edge' ? at.edgeSeconds : span.targetKind === 'aim' ? Math.max(at.thickMinSeconds, 0.3) : at.thickMinSeconds;
    if (!thin && span.duration < minSec) return;
    const entry = {
      kind: 'LENS',
      film: span.film,
      body: span.targetId,
      targetId: span.targetId,
      targetKind: span.targetKind,
      speaking: span.speaking,
      blocker: span.blocker,
      blockerKind: span.blockerKind,
      t: +span.startT.toFixed(2),
      duration: +span.duration.toFixed(2),
      widthShare: +span.maxWidthShare.toFixed(4),
      faceCover: +span.maxFaceCover.toFixed(3),
      pictureCover: +span.maxPictureCover.toFixed(3),
      dist: +span.minDist.toFixed(2),
      severity: 0,
      measure: '',
    };
    entry.severity = +lensSeverity(entry).toFixed(3);
    entry.measure = formatLensMeasure(entry);
    closed.push(entry);
    const key = `${entry.targetId}::${entry.blocker}`;
    if (!(entry.severity <= worst.get(key)?.severity)) {
      worst.set(key, entry);
      if (typeof onFault === 'function') onFault('LENS', entry.targetId, entry.t, entry.severity, entry.measure);
    }
  }

  function closeAll(onFault) {
    for (const span of active.values()) commitSpan(span, onFault);
    active.clear();
  }

  function frame(now, onFault) {
    if (!now || !now.lens) return;
    const { t = 0, dt = 1 / 30, cut = false, film = '' } = now;
    if (cut) {
      closeAll(onFault);
      lastCut = t;
    }
    const hits = Array.isArray(now.lens.hits) ? now.lens.hits : checkShotLens(now.lens, at);
    const seen = new Set();
    const quiet = t - lastCut < at.atCut && t > 0;
    if (!quiet) {
      for (let i = 0; i < hits.length; i++) {
        const h = hits[i];
        if (Math.max(h.faceCover, h.pictureCover, h.widthShare) < at.minCover && h.widthShare < at.thinWidthShare) continue;
        const key = `${h.targetKind}:${h.targetId}:${h.blocker}`;
        seen.add(key);
        let span = active.get(key);
        if (!span) {
          span = {
            film: film || now.lens.film || '',
            targetKind: h.targetKind,
            targetId: h.targetId,
            speaking: Boolean(h.speaking),
            blocker: h.blocker,
            blockerKind: h.blockerKind,
            startT: t,
            duration: 0,
            maxWidthShare: 0,
            maxFaceCover: 0,
            maxPictureCover: 0,
            minDist: Infinity,
          };
          active.set(key, span);
        }
        span.duration += dt;
        if (h.widthShare > span.maxWidthShare) span.maxWidthShare = h.widthShare;
        if (h.faceCover > span.maxFaceCover) span.maxFaceCover = h.faceCover;
        if (h.pictureCover > span.maxPictureCover) span.maxPictureCover = h.pictureCover;
        if (h.dist < span.minDist) span.minDist = h.dist;
        // Emit live into movement-check's fault callback as soon as a span crosses the threshold so mid-stream callers see it
        // even without calling finish().
        const thin = span.maxWidthShare < at.thinWidthShare;
        if (
          typeof onFault === 'function' &&
          ((!thin && span.duration >= at.thickMinSeconds) || (thin && span.duration >= at.thinCrossSeconds))
        ) {
          const entry = {
            targetKind: span.targetKind,
            speaking: span.speaking,
            blocker: span.blocker,
            duration: span.duration,
            widthShare: span.maxWidthShare,
            faceCover: span.maxFaceCover,
            pictureCover: span.maxPictureCover,
          };
          onFault('LENS', span.targetId, span.startT, lensSeverity(entry), formatLensMeasure(entry));
        }
      }
    }
    for (const [key, span] of active) {
      if (!seen.has(key)) {
        commitSpan(span, onFault);
        active.delete(key);
      }
    }
  }

  function finish(onFault) {
    closeAll(onFault);
  }

  return {
    frame,
    finish,
    /** Worst fault per `(target, blocker)` pair, sorted worst first. */
    faults: () => {
      closeAll();
      return [...worst.values()].sort((a, b) => b.severity - a.severity || a.t - b.t);
    },
    /** Every distinct qualifying span across the film, sorted worst first. */
    spans: () => {
      closeAll();
      return [...closed].sort((a, b) => b.severity - a.severity || a.t - b.t);
    },
  };
}

// Per-judge WeakMap keyed on movement-check's `fault` callback so movement-check.cjs needs only one line with no extra state.
const JUDGES = new WeakMap();

/** Single-line hook called from movement-check.cjs `frame(now)`. */
function judgeLensFrame(now, fault, limits) {
  if (!now?.lens) return;
  let judge = JUDGES.get(fault);
  if (!judge) JUDGES.set(fault, (judge = createLensJudge(limits)));
  judge.frame(now, fault);
}

module.exports = {
  LENS_LIMITS,
  buildMeshBvh,
  cameraBasis,
  checkShotLens,
  coneHitsTriangle,
  coneRaycastBvh,
  createLensJudge,
  discStripShare,
  formatLensMeasure,
  judgeLensFrame,
  lensSeverity,
  rayAabb,
  rayBox,
  rayCapsule,
  raySegmentClosest,
  raySphere,
  rayTriangle,
  raycastBvh,
};
