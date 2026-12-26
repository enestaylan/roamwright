/**
 * Flat binary AABB BVH over packed oriented-box occluders for CPU interior light baking (worker-safe).
 * Accelerates ambient-occlusion neighbourhood queries and window/lamp segment occlusion while preserving
 * bit-identical results against exhaustive linear scans.
 *
 * @level matter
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
/**
 * Reinterpret a finite float32 number as its signed 32-bit IEEE 754 bit pattern.
 *
 * @param {number} x The number.
 * @returns {number} Its bits: two numbers have the same bits only when they are the same, which makes them good keys.
 */
export function floatBits(x) {
  _f32[0] = x;
  return _i32[0];
}

/**
 * Probe the direct-mapped vertex cache; on a hit copies baked `(sky, lamp)` outputs and returns `true`.
 *
 * @param {object} ctx The bake's context, which holds the cache.
 * @param {number} slot The slot this vertex falls in.
 * @param {number} gen The generation now ({@link nextBakeCacheGen}): a slot of an older one is empty.
 * @param {number} bxKey The bits of the vertex's x; `byKey` and `bzKey` of its y and z.
 * @param {number} nkx Its normal's x as a whole number; `nky` and `nkz` with it.
 * @param {Float32Array} sky Where the sky's four numbers go, from index `skyEntry`.
 * @param {Float32Array} lamp Where the lamps' three numbers go, from index `lampEntry`.
 */
export function probeBakeCache(ctx, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, sky, skyEntry, lamp, lampEntry) {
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
  const cachedSky = slot * 4;
  const cachedLamp = slot * 3;
  sky[skyEntry] = ctx.cacheSky[cachedSky];
  sky[skyEntry + 1] = ctx.cacheSky[cachedSky + 1];
  sky[skyEntry + 2] = ctx.cacheSky[cachedSky + 2];
  sky[skyEntry + 3] = ctx.cacheSky[cachedSky + 3];
  lamp[lampEntry] = ctx.cacheLamp[cachedLamp];
  lamp[lampEntry + 1] = ctx.cacheLamp[cachedLamp + 1];
  lamp[lampEntry + 2] = ctx.cacheLamp[cachedLamp + 2];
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
 *
 * @param {object} ctx The bake's context, which holds the cache.
 * @param {number} outOffset Where in the output this slice starts: 0 for the first slice of a geometry.
 * @returns {number} The generation to read and write slots with.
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

/**
 * Store baked `(sky, lamp)` outputs for a `(position, normal)` integer key into `slot`.
 *
 * @param {object} ctx The bake's context, which holds the cache.
 * @param {number} slot The slot to write.
 * @param {number} gen The generation now ({@link nextBakeCacheGen}).
 * @param {number} bxKey The bits of the vertex's x; `byKey` and `bzKey` of its y and z.
 * @param {number} nkx Its normal's x as a whole number; `nky` and `nkz` with it.
 * @param {number} ao How open it is to the room, 0 to 1.
 * @param {number} win Light from the windows.
 * @param {number} sx Where that light comes from, across; `sz` along.
 * @param {number} lampRed The lamps' red, linear; `lampGreen` and `lampBlue` green and blue.
 */
export function storeBakeCache(ctx, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, ao, win, sx, sz, lampRed, lampGreen, lampBlue) {
  ctx.cacheValid[slot] = gen;
  ctx.cachePx[slot] = bxKey;
  ctx.cachePy[slot] = byKey;
  ctx.cachePz[slot] = bzKey;
  ctx.cacheNx[slot] = nkx;
  ctx.cacheNy[slot] = nky;
  ctx.cacheNz[slot] = nkz;
  const cachedSky = slot * 4;
  const cachedLamp = slot * 3;
  ctx.cacheSky[cachedSky] = ao;
  ctx.cacheSky[cachedSky + 1] = win;
  ctx.cacheSky[cachedSky + 2] = sx;
  ctx.cacheSky[cachedSky + 3] = sz;
  ctx.cacheLamp[cachedLamp] = lampRed;
  ctx.cacheLamp[cachedLamp + 1] = lampGreen;
  ctx.cacheLamp[cachedLamp + 2] = lampBlue;
}

/**
 * Build a flat binary AABB BVH over a subset of packed occluder indices.
 *
 * @param {Float32Array} aabb Packed world-space AABBs (`AABB_STRIDE` floats per box).
 * @param {ArrayLike<number>} indices Box indices to index into the BVH.
 * @returns {{ bounds: Float32Array, left: Int32Array, right: Int32Array, order: Int32Array } | null}
 */
function buildBoxBvh(aabb, indices) {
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
 *
 * @param {object} bvh The tree of boxes (`buildBoxBvh`), or null for none.
 * @param {Float32Array} occ The boxes that block light, packed.
 * @param {Float32Array} aabb The upright box round each of them, six numbers each.
 * @param {number} ox The point; `oy` and `oz` with it, metres.
 * @param {number} radius How far from it to look, metres.
 * @param {Int32Array} outIdx Filled with the boxes found.
 * @param {Int32Array} stack Working room for the walk down the tree.
 * @returns {number} How many were found.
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
  let waiting = 0,
    nearCount = 0;
  stack[waiting++] = 0;
  while (waiting > 0) {
    const node = stack[--waiting];
    const nodeEntry = node * AABB_STRIDE;
    if (
      qMaxX < bounds[nodeEntry] ||
      qMinX > bounds[nodeEntry + 1] ||
      qMaxY < bounds[nodeEntry + 2] ||
      qMinY > bounds[nodeEntry + 3] ||
      qMaxZ < bounds[nodeEntry + 4] ||
      qMinZ > bounds[nodeEntry + 5]
    ) {
      continue;
    }
    const leftChild = left[node];
    if (leftChild < 0) {
      const start = ~leftChild,
        end = start + right[node];
      for (let i = start; i < end; i++) {
        const box = order[i];
        const boxEntry = box * AABB_STRIDE;
        if (
          qMaxX < aabb[boxEntry] ||
          qMinX > aabb[boxEntry + 1] ||
          qMaxY < aabb[boxEntry + 2] ||
          qMinY > aabb[boxEntry + 3] ||
          qMaxZ < aabb[boxEntry + 4] ||
          qMinZ > aabb[boxEntry + 5]
        ) {
          continue;
        }
        if (
          ox > aabb[boxEntry] &&
          ox < aabb[boxEntry + 1] &&
          oy > aabb[boxEntry + 2] &&
          oy < aabb[boxEntry + 3] &&
          oz > aabb[boxEntry + 4] &&
          oz < aabb[boxEntry + 5] &&
          pointInsidePackedBox(occ, box, ox, oy, oz)
        ) {
          continue;
        }
        outIdx[nearCount++] = box;
      }
    } else {
      stack[waiting++] = right[node];
      stack[waiting++] = leftChild;
    }
  }
  return nearCount;
}

/**
 * BVH-accelerated segment occlusion test from `(ox, oy, oz)` along `(dx, dy, dz)` up to `maxT`.
 * Skips any box strictly containing `(ox, oy, oz)` for bit-identical self-occlusion semantics.
 *
 * @param {object} bvh The tree of boxes (`buildBoxBvh`), a bounding volume hierarchy.
 * @param {Float32Array} occ The boxes that block light, packed.
 * @param {Float32Array} aabb The upright box round each of them, six numbers each.
 * @param {Int32Array} stack Working room for the walk down the tree.
 * @returns {boolean} Whether any box stands in the way.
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
  let waiting = 0;
  stack[waiting++] = 0;
  while (waiting > 0) {
    const node = stack[--waiting];
    const nodeEntry = node * AABB_STRIDE;
    if (
      segMaxX < bounds[nodeEntry] ||
      segMinX > bounds[nodeEntry + 1] ||
      segMaxY < bounds[nodeEntry + 2] ||
      segMinY > bounds[nodeEntry + 3] ||
      segMaxZ < bounds[nodeEntry + 4] ||
      segMinZ > bounds[nodeEntry + 5]
    ) {
      continue;
    }
    let tMin = 0,
      tMax = maxT;
    if (invDx !== 0) {
      const t1 = (bounds[nodeEntry] - SLAB_PAD - ox) * invDx;
      const t2 = (bounds[nodeEntry + 1] + SLAB_PAD - ox) * invDx;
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
      const t1 = (bounds[nodeEntry + 2] - SLAB_PAD - oy) * invDy;
      const t2 = (bounds[nodeEntry + 3] + SLAB_PAD - oy) * invDy;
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
      const t1 = (bounds[nodeEntry + 4] - SLAB_PAD - oz) * invDz;
      const t2 = (bounds[nodeEntry + 5] + SLAB_PAD - oz) * invDz;
      if (t1 < t2) {
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
      } else {
        if (t2 > tMin) tMin = t2;
        if (t1 < tMax) tMax = t1;
      }
      if (tMin >= tMax) continue;
    }

    const leftChild = left[node];
    if (leftChild < 0) {
      const start = ~leftChild,
        end = start + right[node];
      for (let i = start; i < end; i++) {
        const box = order[i];
        const boxEntry = box * AABB_STRIDE;
        if (
          segMaxX < aabb[boxEntry] ||
          segMinX > aabb[boxEntry + 1] ||
          segMaxY < aabb[boxEntry + 2] ||
          segMinY > aabb[boxEntry + 3] ||
          segMaxZ < aabb[boxEntry + 4] ||
          segMinZ > aabb[boxEntry + 5]
        ) {
          continue;
        }
        if (
          ox > aabb[boxEntry] &&
          ox < aabb[boxEntry + 1] &&
          oy > aabb[boxEntry + 2] &&
          oy < aabb[boxEntry + 3] &&
          oz > aabb[boxEntry + 4] &&
          oz < aabb[boxEntry + 5] &&
          pointInsidePackedBox(occ, box, ox, oy, oz)
        ) {
          continue;
        }
        if (intersectPackedBox(occ, box, ox, oy, oz, dx, dy, dz, maxT) < maxT) return true;
      }
    } else {
      stack[waiting++] = right[node];
      stack[waiting++] = leftChild;
    }
  }
  return false;
}
