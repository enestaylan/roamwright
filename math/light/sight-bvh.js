/**
 * A tree of boxes over a mesh's triangles, for asking what a line of sight meets: `buildSightBvh` makes it, once a mesh
 * (`growSightBvh` a little at a time), `querySightBvh` asks it. Of a mesh as large as a city only the triangles near the lines to be asked are kept.
 * Pure: no Three.js, no DOM.
 *
 * ```js
 * const tree = buildSightBvh([-1, 0, 5, 1, 0, 5, 0, 2, 5]);
 * const far = querySightBvh(tree, { ...createSightRay(), to: 20 }, 2); // metres, or -1
 * ```
 *
 * @level matter
 * @need to know quickly whether a heavy mesh stands between the eye and a thing
 * @module
 */
import { coneHitsTriangle, createSightRay } from './sight-rays.js';

const LEAF = 4, // triangles a leaf holds at most
  A_REST = 6000, // triangles looked through between two rests
  PAST = 0.01; // metres past a box that a cone is still asked for

/**
 * Builds the tree, a rest (`yield`) between two pieces of the work, so that a large mesh is shared among many frames.
 * @param {ArrayLike<number>} positions - The mesh's points, `[x0, y0, z0, ...]`.
 * @param {ArrayLike<number> | null} [indices=null] - Three points to a triangle; null when the points stand in order.
 * @param {number} [start=0] - The first index (or point) drawn.
 * @param {number} [count] - How many of them are drawn.
 * @param {Array<ArrayLike<number>> | null} [clip=null] - Boxes `[x0, y0, z0, x1, y1, z1]` in the mesh's own frame: only the
 *   triangles that reach into one of them are kept.
 * @yields {void}
 * @returns {Generator<void, object | null>} Gives the tree, or null when no triangle is left.
 */
export function* growSightBvh(
  positions,
  indices = null,
  start = 0,
  count = indices ? indices.length : Math.floor(positions.length / 3),
  clip = null,
) {
  const triCount = Math.floor(count / 3);
  const point = (t, k) => (indices ? indices[start + t * 3 + k] : start + t * 3 + k) * 3;
  const reachesIn = (i0, i1, i2) => {
    for (let n = 0; n < clip.length; n++) {
      const b = clip[n];
      let out = false;
      for (let k = 0; k < 3 && !out; k++) {
        const p = positions[i0 + k],
          q = positions[i1 + k],
          r = positions[i2 + k];
        out = (p < b[k] && q < b[k] && r < b[k]) || (p > b[k + 3] && q > b[k + 3] && r > b[k + 3]);
      }
      if (!out) return true;
    }
    return false;
  };
  const kept = clip ? [] : null;
  if (kept) {
    for (let t = 0; t < triCount; t++) {
      if (reachesIn(point(t, 0), point(t, 1), point(t, 2))) kept.push(t);
      if (t % A_REST === A_REST - 1) yield;
    }
  }
  const most = kept ? kept.length : triCount;
  if (most <= 0) return null;

  const verts = new Float32Array(most * 9);
  const centroids = new Float32Array(most * 3);
  const triOrder = new Int32Array(most);
  let valid = 0;
  for (let n = 0; n < most; n++) {
    if (n % A_REST === A_REST - 1) yield;
    const t = kept ? kept[n] : n,
      o = valid * 9;
    let sum = 0;
    for (let k = 0; k < 3; k++) {
      const p = point(t, k);
      for (let axis = 0; axis < 3; axis++) sum += verts[o + k * 3 + axis] = positions[p + axis];
    }
    if (!Number.isFinite(sum)) continue;
    for (let axis = 0; axis < 3; axis++) centroids[valid * 3 + axis] = (verts[o + axis] + verts[o + 3 + axis] + verts[o + 6 + axis]) / 3;
    triOrder[valid] = valid;
    valid++;
  }
  if (!valid) return null;
  const maxNodes = Math.max(1, valid * 2);
  const bounds = new Float32Array(maxNodes * 6);
  const leftOrFirst = new Int32Array(maxNodes);
  const rightOrCount = new Int32Array(maxNodes);
  const middles = new Float64Array(6); // the box about the middles of a branch's triangles

  // The box of the triangles `first` to `end` into `bounds`, and that of their middles.
  function measure(id, first, end) {
    const box = id * 6;
    for (let k = 0; k < 3; k++) {
      bounds[box + k] = middles[k] = Infinity;
      bounds[box + k + 3] = middles[k + 3] = -Infinity;
    }
    for (let i = first; i < end; i++) {
      const t = triOrder[i];
      for (let k = 0; k < 3; k++) {
        const o = t * 9 + k,
          p = verts[o],
          q = verts[o + 3],
          r = verts[o + 6],
          low = p < q ? (p < r ? p : r) : q < r ? q : r,
          high = p > q ? (p > r ? p : r) : q > r ? q : r,
          middle = centroids[t * 3 + k];
        if (low < bounds[box + k]) bounds[box + k] = low;
        if (high > bounds[box + k + 3]) bounds[box + k + 3] = high;
        if (middle < middles[k]) middles[k] = middle;
        if (middle > middles[k + 3]) middles[k + 3] = middle;
      }
    }
  }

  // Sorts a branch's triangles to either side of the middle of its longest way, and says where the second half begins.
  function halve(first, end) {
    const sx = middles[3] - middles[0],
      sy = middles[4] - middles[1],
      sz = middles[5] - middles[2],
      axis = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2,
      middle = (middles[axis] + middles[axis + 3]) * 0.5;
    let i = first,
      j = end - 1;
    while (i <= j) {
      if (centroids[triOrder[i] * 3 + axis] < middle) i++;
      else {
        const other = triOrder[i];
        triOrder[i] = triOrder[j];
        triOrder[j--] = other;
      }
    }
    return i <= first || i >= end ? (first + end) >> 1 : i;
  }

  let nodeCount = 0,
    sorted = 0; // triangles since the last rest
  const branches = [0, valid, -1]; // still to be made: `first`, `end` and the branch whose second half it is, or -1
  while (branches.length) {
    const second = branches.pop(),
      end = branches.pop(),
      first = branches.pop(),
      id = nodeCount++;
    if (second >= 0) rightOrCount[second] = id;
    measure(id, first, end);
    if (end - first <= LEAF) {
      leftOrFirst[id] = first;
      rightOrCount[id] = first - end;
      continue;
    }
    const split = halve(first, end);
    leftOrFirst[id] = id + 1; // its first half is made next
    branches.push(split, end, id, first, split, -1);
    sorted += end - first;
    if (sorted >= A_REST) {
      sorted = 0;
      yield;
    }
  }
  return {
    verts,
    triOrder,
    bounds: bounds.subarray(0, nodeCount * 6),
    leftOrFirst: leftOrFirst.subarray(0, nodeCount),
    rightOrCount: rightOrCount.subarray(0, nodeCount),
    stack: new Int32Array(64),
    entered: new Float64Array(64),
  };
}

/**
 * Builds the tree at once: `growSightBvh` without its rests.
 * @param {...any} mesh - As `growSightBvh` takes it.
 * @returns {object | null} The tree, or null when no triangle is left.
 */
export function buildSightBvh(...mesh) {
  const growing = growSightBvh(...mesh);
  let made = growing.next();
  while (!made.done) made = growing.next();
  return made.value;
}

const _asked = createSightRay(),
  STILL = 1e-12, // a ray that goes no further than so along an axis runs beside its boxes
  FAST = 1e30;

const inverseOf = d => (Math.abs(d) < STILL ? FAST : 1 / d);

// How far along the ray a box of the tree is entered, or -1: `rayAabb` for thousands of boxes a line, so it is written out, and
// `ix`, `iy` and `iz` are one over the ray's direction. A cone is as wide there as at the box's far end, and no wider.
function enters(ray, bounds, o, ix, iy, iz) {
  const { x, y, z, to, spread } = ray;
  let x0 = bounds[o] - x,
    y0 = bounds[o + 1] - y,
    z0 = bounds[o + 2] - z,
    x1 = bounds[o + 3] - x,
    y1 = bounds[o + 4] - y,
    z1 = bounds[o + 5] - z;
  if (spread > 0) {
    const { dx, dy, dz } = ray,
      deep = (dx > 0 ? x1 : x0) * dx + (dy > 0 ? y1 : y0) * dy + (dz > 0 ? z1 : z0) * dz,
      far = (deep > 0 ? deep : 0) + PAST,
      pad = ((far < to ? far : to) * spread) / (1 - (spread < 0.5 ? spread : 0.5));
    x0 -= pad;
    y0 -= pad;
    z0 -= pad;
    x1 += pad;
    y1 += pad;
    z1 += pad;
  }
  let near = 0,
    end = to,
    first = (ix > 0 ? x0 : x1) * ix,
    last = (ix > 0 ? x1 : x0) * ix;
  if (first > near) near = first;
  if (last < end) end = last;
  if (near > end) return -1;
  first = (iy > 0 ? y0 : y1) * iy;
  last = (iy > 0 ? y1 : y0) * iy;
  if (first > near) near = first;
  if (last < end) end = last;
  if (near > end) return -1;
  first = (iz > 0 ? z0 : z1) * iz;
  last = (iz > 0 ? z1 : z0) * iz;
  if (first > near) near = first;
  if (last < end) end = last;
  return near > end ? -1 : near;
}

/**
 * What a line of sight, or a narrow cone about it, meets in a tree, in the mesh's own frame.
 * @param {object | null} bvh - The tree `buildSightBvh` made; null for a mesh of which nothing is near.
 * @param {import('./sight-rays.js').SightRay} ray - Left as it is.
 * @param {number} side - Which face of its triangles is there, as Three.js has it: 0 the front only, 1 the back only, 2 both.
 * @param {boolean} [anyHit=false] - Answer the first triangle found, not the nearest: enough to know that something is there.
 * @returns {number} How far along the ray it is met, or -1.
 */
export function querySightBvh(bvh, ray, side, anyHit = false) {
  if (!bvh) return -1;
  const { verts, triOrder, bounds, leftOrFirst, rightOrCount, stack, entered } = bvh,
    asked = _asked, // its `to` comes nearer with every triangle that is met
    ix = inverseOf(ray.dx),
    iy = inverseOf(ray.dy),
    iz = inverseOf(ray.dz);
  asked.x = ray.x;
  asked.y = ray.y;
  asked.z = ray.z;
  asked.dx = ray.dx;
  asked.dy = ray.dy;
  asked.dz = ray.dz;
  asked.from = ray.from;
  asked.to = ray.to;
  asked.spread = ray.spread;
  let waiting = 0,
    found = false;
  if (enters(asked, bounds, 0, ix, iy, iz) < 0) return -1;
  entered[0] = 0;
  stack[waiting++] = 0;
  while (waiting > 0) {
    const id = stack[--waiting];
    if (entered[waiting] > asked.to) continue;
    const right = rightOrCount[id];
    if (right >= 0) {
      // the nearer of its two boxes is asked first: what is met there spares most of the other
      const left = leftOrFirst[id],
        a = enters(asked, bounds, left * 6, ix, iy, iz),
        b = enters(asked, bounds, right * 6, ix, iy, iz),
        leftLast = a > b;
      if (a >= 0 && leftLast) ((entered[waiting] = a), (stack[waiting++] = left));
      if (b >= 0) ((entered[waiting] = b), (stack[waiting++] = right));
      if (a >= 0 && !leftLast) ((entered[waiting] = a), (stack[waiting++] = left));
      continue;
    }
    const first = leftOrFirst[id],
      end = first - right;
    for (let i = first; i < end; i++) {
      const reached = coneHitsTriangle(asked, verts, triOrder[i] * 9, side);
      if (reached < 0 || reached >= asked.to) continue;
      if (anyHit) return reached;
      asked.to = reached;
      found = true;
    }
  }
  return found ? asked.to : -1;
}
