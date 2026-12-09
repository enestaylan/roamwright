/**
 * Flat binary AABB BVH over packed oriented-box occluders for CPU interior light baking (worker-safe).
 * Accelerates ambient-occlusion neighbourhood queries and window/lamp segment occlusion while preserving
 * bit-identical results against exhaustive linear scans.
 * @module
 */

import { AABB_STRIDE, OCC_STRIDE, PARTITION_HALF_HEIGHT_METERS, intersectPackedBox, pointInsidePackedBox } from './room-bake-boxes.js';

const SLAB_PAD = 1e-2;
/** Slot count for the per-bake direct-mapped `(position, normal)` vertex cache (power of two). */
export const BAKE_CACHE_SLOTS = 2048;
/** Bit mask for indexing into the direct-mapped vertex cache. */
export const BAKE_CACHE_MASK = BAKE_CACHE_SLOTS - 1;

const _f32 = new Float32Array(1);
const _i32 = new Int32Array(_f32.buffer);
/** Reinterpret a finite float32 number as its signed 32-bit IEEE 754 bit pattern. */
export function floatBits(x) {
  _f32[0] = x;
  return _i32[0];
}

/** Probe the direct-mapped vertex cache; on a hit copies baked `(sky, lamp)` outputs and returns `true`. */
export function probeBakeCache(ctx, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, sky, si, lamp, li) {
  if (
    ctx.cacheValid[slot] !== gen ||
    ctx.cachePx[slot] !== bxKey ||
    ctx.cachePy[slot] !== byKey ||
    ctx.cachePz[slot] !== bzKey ||
    ctx.cacheNx[slot] !== nkx ||
    ctx.cacheNy[slot] !== nky ||
    ctx.cacheNz[slot] !== nkz
  ) {
    return false;
  }
  const csi = slot * 4;
  const cli = slot * 3;
  sky[si] = ctx.cacheSky[csi];
  sky[si + 1] = ctx.cacheSky[csi + 1];
  sky[si + 2] = ctx.cacheSky[csi + 2];
  sky[si + 3] = ctx.cacheSky[csi + 3];
  lamp[li] = ctx.cacheLamp[cli];
  lamp[li + 1] = ctx.cacheLamp[cli + 1];
  lamp[li + 2] = ctx.cacheLamp[cli + 2];
  return true;
}

/**
 * Attach BVH acceleration structures (`occBvh`, `partBvh`, reusable traversal stack) and a
 * zero-allocation direct-mapped vertex cache onto a packed interior-bake context.
 *
 * @param {object} ctx Packed context returned by `room-bake-boxes.js` `prepareInteriorBake`.
 * @returns {object} The same context with acceleration fields attached.
 */
export function attachBakeAccel(ctx) {
  const { boxCount, occ, aabb } = ctx;
  const allIndices = new Int32Array(boxCount);
  const partList = [];
  for (let i = 0; i < boxCount; i++) {
    allIndices[i] = i;
    if (occ[i * OCC_STRIDE + 4] >= PARTITION_HALF_HEIGHT_METERS) partList.push(i);
  }
  ctx.occBvh = buildBoxBvh(aabb, allIndices);
  ctx.partBvh = buildBoxBvh(aabb, partList);
  ctx.bvhStack = new Int32Array(Math.max(64, boxCount * 2));
  ctx.cacheValid = new Uint32Array(BAKE_CACHE_SLOTS);
  ctx.cacheGen = 0;
  ctx.cachePx = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cachePy = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cachePz = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cacheNx = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cacheNy = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cacheNz = new Int32Array(BAKE_CACHE_SLOTS);
  ctx.cacheSky = new Float32Array(BAKE_CACHE_SLOTS * 4);
  ctx.cacheLamp = new Float32Array(BAKE_CACHE_SLOTS * 3);
  return ctx;
}

/**
 * Advance the direct-mapped vertex-cache generation counter once per geometry bake while keeping
 * cached entries alive across consecutive slices (`outOffset > 0`) of the same buffer.
 */
export function nextBakeCacheGen(ctx, outOffset) {
  if (outOffset === 0 || ctx.cacheGen === 0) {
    if (++ctx.cacheGen === 0) {
      ctx.cacheValid.fill(0);
      ctx.cacheGen = 1;
    }
  }
  return ctx.cacheGen;
}

/** Store baked `(sky, lamp)` outputs for a `(position, normal)` integer key into `slot`. */
export function storeBakeCache(ctx, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, ao, win, sx, sz, lr, lg, lb) {
  ctx.cacheValid[slot] = gen;
  ctx.cachePx[slot] = bxKey;
  ctx.cachePy[slot] = byKey;
  ctx.cachePz[slot] = bzKey;
  ctx.cacheNx[slot] = nkx;
  ctx.cacheNy[slot] = nky;
  ctx.cacheNz[slot] = nkz;
  const csi = slot * 4;
  const cli = slot * 3;
  ctx.cacheSky[csi] = ao;
  ctx.cacheSky[csi + 1] = win;
  ctx.cacheSky[csi + 2] = sx;
  ctx.cacheSky[csi + 3] = sz;
  ctx.cacheLamp[cli] = lr;
  ctx.cacheLamp[cli + 1] = lg;
  ctx.cacheLamp[cli + 2] = lb;
}

/**
 * Build a flat binary AABB BVH over a subset of packed occluder indices.
 *
 * @param {Float32Array} aabb Packed world-space AABBs (`AABB_STRIDE` floats per box).
 * @param {ArrayLike<number>} indices Box indices to index into the BVH.
 * @returns {{ bounds: Float32Array, left: Int32Array, right: Int32Array, order: Int32Array } | null}
 */
export function buildBoxBvh(aabb, indices) {
  const count = indices.length;
  if (count === 0) return null;
  const order = new Int32Array(indices);
  const maxNodes = Math.max(1, count * 2);
  const bounds = new Float32Array(maxNodes * AABB_STRIDE);
  const left = new Int32Array(maxNodes);
  const right = new Int32Array(maxNodes);
  let nextNode = 0;

  function buildNode(start, end) {
    const node = nextNode++;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    let cMinX = Infinity,
      cMaxX = -Infinity,
      cMinY = Infinity,
      cMaxY = -Infinity,
      cMinZ = Infinity,
      cMaxZ = -Infinity;
    for (let i = start; i < end; i++) {
      const ab = order[i] * AABB_STRIDE;
      const x0 = aabb[ab],
        x1 = aabb[ab + 1],
        y0 = aabb[ab + 2],
        y1 = aabb[ab + 3],
        z0 = aabb[ab + 4],
        z1 = aabb[ab + 5];
      if (x0 < minX) minX = x0;
      if (x1 > maxX) maxX = x1;
      if (y0 < minY) minY = y0;
      if (y1 > maxY) maxY = y1;
      if (z0 < minZ) minZ = z0;
      if (z1 > maxZ) maxZ = z1;
      const cx = (x0 + x1) * 0.5,
        cy = (y0 + y1) * 0.5,
        cz = (z0 + z1) * 0.5;
      if (cx < cMinX) cMinX = cx;
      if (cx > cMaxX) cMaxX = cx;
      if (cy < cMinY) cMinY = cy;
      if (cy > cMaxY) cMaxY = cy;
      if (cz < cMinZ) cMinZ = cz;
      if (cz > cMaxZ) cMaxZ = cz;
    }
    const nb = node * AABB_STRIDE;
    bounds[nb] = minX;
    bounds[nb + 1] = maxX;
    bounds[nb + 2] = minY;
    bounds[nb + 3] = maxY;
    bounds[nb + 4] = minZ;
    bounds[nb + 5] = maxZ;

    const n = end - start;
    if (n <= 4) {
      left[node] = ~start;
      right[node] = n;
      return node;
    }

    const ex = cMaxX - cMinX,
      ey = cMaxY - cMinY,
      ez = cMaxZ - cMinZ;
    let axis = 0,
      split = (cMinX + cMaxX) * 0.5;
    if (ey > ex && ey >= ez) {
      axis = 2;
      split = (cMinY + cMaxY) * 0.5;
    } else if (ez > ex && ez > ey) {
      axis = 4;
      split = (cMinZ + cMaxZ) * 0.5;
    }

    let mid = start;
    if (Math.max(ex, ey, ez) > 1e-6) {
      for (let i = start; i < end; i++) {
        const ab = order[i] * AABB_STRIDE;
        if ((aabb[ab + axis] + aabb[ab + axis + 1]) * 0.5 < split) {
          const tmp = order[mid];
          order[mid] = order[i];
          order[i] = tmp;
          mid++;
        }
      }
    }
    if (mid === start || mid === end) mid = (start + end) >> 1;

    left[node] = buildNode(start, mid);
    right[node] = buildNode(mid, end);
    return node;
  }

  buildNode(0, count);
  return {
    bounds: bounds.subarray(0, nextNode * AABB_STRIDE),
    left: left.subarray(0, nextNode),
    right: right.subarray(0, nextNode),
    order,
  };
}

/**
 * Collect all occluder indices whose AABB overlaps the AO query cube around `(ox, oy, oz)`
 * and that do not strictly contain `(ox, oy, oz)` (preventing self-occlusion).
 */
export function queryNearBoxes(bvh, occ, aabb, ox, oy, oz, radius, outIdx, stack) {
  if (!bvh) return 0;
  const qMinX = ox - radius,
    qMaxX = ox + radius,
    qMinY = oy - radius,
    qMaxY = oy + radius,
    qMinZ = oz - radius,
    qMaxZ = oz + radius;
  const { bounds, left, right, order } = bvh;
  let sp = 0,
    nearCount = 0;
  stack[sp++] = 0;
  while (sp > 0) {
    const node = stack[--sp];
    const nb = node * AABB_STRIDE;
    if (
      qMaxX < bounds[nb] ||
      qMinX > bounds[nb + 1] ||
      qMaxY < bounds[nb + 2] ||
      qMinY > bounds[nb + 3] ||
      qMaxZ < bounds[nb + 4] ||
      qMinZ > bounds[nb + 5]
    ) {
      continue;
    }
    const lc = left[node];
    if (lc < 0) {
      const start = ~lc,
        end = start + right[node];
      for (let i = start; i < end; i++) {
        const idx = order[i];
        const ab = idx * AABB_STRIDE;
        if (
          qMaxX < aabb[ab] ||
          qMinX > aabb[ab + 1] ||
          qMaxY < aabb[ab + 2] ||
          qMinY > aabb[ab + 3] ||
          qMaxZ < aabb[ab + 4] ||
          qMinZ > aabb[ab + 5]
        ) {
          continue;
        }
        if (
          ox > aabb[ab] &&
          ox < aabb[ab + 1] &&
          oy > aabb[ab + 2] &&
          oy < aabb[ab + 3] &&
          oz > aabb[ab + 4] &&
          oz < aabb[ab + 5] &&
          pointInsidePackedBox(occ, idx, ox, oy, oz)
        ) {
          continue;
        }
        outIdx[nearCount++] = idx;
      }
    } else {
      stack[sp++] = right[node];
      stack[sp++] = lc;
    }
  }
  return nearCount;
}

/**
 * BVH-accelerated segment occlusion test from `(ox, oy, oz)` along `(dx, dy, dz)` up to `maxT`.
 * Skips any box strictly containing `(ox, oy, oz)` for bit-identical self-occlusion semantics.
 */
export function isSegmentBlockedBvh(bvh, occ, aabb, ox, oy, oz, dx, dy, dz, maxT, stack) {
  if (!bvh || maxT <= 1e-4) return false;
  const ex = ox + dx * maxT,
    ey = oy + dy * maxT,
    ez = oz + dz * maxT;
  const segMinX = ox < ex ? ox : ex,
    segMaxX = ox > ex ? ox : ex,
    segMinY = oy < ey ? oy : ey,
    segMaxY = oy > ey ? oy : ey,
    segMinZ = oz < ez ? oz : ez,
    segMaxZ = oz > ez ? oz : ez;
  const invDx = Math.abs(dx) > 1e-7 ? 1 / dx : 0,
    invDy = Math.abs(dy) > 1e-7 ? 1 / dy : 0,
    invDz = Math.abs(dz) > 1e-7 ? 1 / dz : 0;
  const { bounds, left, right, order } = bvh;
  let sp = 0;
  stack[sp++] = 0;
  while (sp > 0) {
    const node = stack[--sp];
    const nb = node * AABB_STRIDE;
    if (
      segMaxX < bounds[nb] ||
      segMinX > bounds[nb + 1] ||
      segMaxY < bounds[nb + 2] ||
      segMinY > bounds[nb + 3] ||
      segMaxZ < bounds[nb + 4] ||
      segMinZ > bounds[nb + 5]
    ) {
      continue;
    }
    let tMin = 0,
      tMax = maxT;
    if (invDx !== 0) {
      const t1 = (bounds[nb] - SLAB_PAD - ox) * invDx;
      const t2 = (bounds[nb + 1] + SLAB_PAD - ox) * invDx;
      if (t1 < t2) {
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
      } else {
        if (t2 > tMin) tMin = t2;
        if (t1 < tMax) tMax = t1;
      }
      if (tMin >= tMax) continue;
    }
    if (invDy !== 0) {
      const t1 = (bounds[nb + 2] - SLAB_PAD - oy) * invDy;
      const t2 = (bounds[nb + 3] + SLAB_PAD - oy) * invDy;
      if (t1 < t2) {
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
      } else {
        if (t2 > tMin) tMin = t2;
        if (t1 < tMax) tMax = t1;
      }
      if (tMin >= tMax) continue;
    }
    if (invDz !== 0) {
      const t1 = (bounds[nb + 4] - SLAB_PAD - oz) * invDz;
      const t2 = (bounds[nb + 5] + SLAB_PAD - oz) * invDz;
      if (t1 < t2) {
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
      } else {
        if (t2 > tMin) tMin = t2;
        if (t1 < tMax) tMax = t1;
      }
      if (tMin >= tMax) continue;
    }

    const lc = left[node];
    if (lc < 0) {
      const start = ~lc,
        end = start + right[node];
      for (let i = start; i < end; i++) {
        const idx = order[i];
        const ab = idx * AABB_STRIDE;
        if (
          segMaxX < aabb[ab] ||
          segMinX > aabb[ab + 1] ||
          segMaxY < aabb[ab + 2] ||
          segMinY > aabb[ab + 3] ||
          segMaxZ < aabb[ab + 4] ||
          segMinZ > aabb[ab + 5]
        ) {
          continue;
        }
        if (
          ox > aabb[ab] &&
          ox < aabb[ab + 1] &&
          oy > aabb[ab + 2] &&
          oy < aabb[ab + 3] &&
          oz > aabb[ab + 4] &&
          oz < aabb[ab + 5] &&
          pointInsidePackedBox(occ, idx, ox, oy, oz)
        ) {
          continue;
        }
        if (intersectPackedBox(occ, idx, ox, oy, oz, dx, dy, dz, maxT) < maxT) return true;
      }
    } else {
      stack[sp++] = right[node];
      stack[sp++] = lc;
    }
  }
  return false;
}
