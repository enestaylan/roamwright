/**
 * Oriented-box occluder packing and slab ray-casting for CPU interior light baking (worker-safe).
 *
 * @level matter
 * @module
 */

/** Floats per packed oriented box occluder (`cx, cy, cz, hx, hy, hz, cosY, sinY`). */
export const OCC_STRIDE = 8;
/** Floats per packed world-space AABB (`minX, maxX, minY, maxY, minZ, maxZ`). */
export const AABB_STRIDE = 6;
/** Default minimum corner ambient-occlusion floor keeping shadowed architectural corners readable. */
export const AO_MIN_FLOOR = 0.28;
/** Minimum box half-height (metres) for a full-height partition wall blocking indirect room bounce. */
export const PARTITION_HALF_HEIGHT_METERS = 1.05;
// Metres of a box's surface that count as outside it.
const SKIN = 1e-4,
  GRAZE = 2e-3; // and of a ray from there: one that has left the box by then was never in it

/**
 * Slab intersection distance along a ray `(ox, oy, oz) + t * (dx, dy, dz)` against packed OBB `boxIndex`.
 * Returns hit `t` in `(0, maxT)`, or `maxT` when missed.
 *
 * @param {Float32Array} occ The boxes that block light, `OCC_STRIDE` numbers each.
 */
export function intersectPackedBox(occ, boxIndex, ox, oy, oz, dx, dy, dz, maxT) {
  const base = boxIndex * OCC_STRIDE;
  const rx = ox - occ[base];
  const ry = oy - occ[base + 1];
  const rz = oz - occ[base + 2];
  const hx = occ[base + 3];
  const hy = occ[base + 4];
  const hz = occ[base + 5];
  const cosY = occ[base + 6];
  const sinY = occ[base + 7];

  // Rotate ray into box-local frame (inverse of +ry yaw about +Y).
  const lx = cosY * rx - sinY * rz;
  const lz = sinY * rx + cosY * rz;
  const ldx = cosY * dx - sinY * dz;
  const ldz = sinY * dx + cosY * dz;

  let tMin = 0;
  let tMax = maxT;

  if (Math.abs(ldx) < 1e-7) {
    if (lx < -hx || lx > hx) return maxT;
  } else {
    const inv = 1 / ldx;
    let t1 = (-hx - lx) * inv;
    let t2 = (hx - lx) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return maxT;
  }

  if (Math.abs(dy) < 1e-7) {
    if (ry < -hy || ry > hy) return maxT;
  } else {
    const inv = 1 / dy;
    let t1 = (-hy - ry) * inv;
    let t2 = (hy - ry) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return maxT;
  }

  if (Math.abs(ldz) < 1e-7) {
    if (lz < -hz || lz > hz) return maxT;
  } else {
    const inv = 1 / ldz;
    let t1 = (-hz - lz) * inv;
    let t2 = (hz - lz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return maxT;
  }

  return tMin > 0 ? tMin : tMax > GRAZE ? tMax : maxT;
}

/**
 * Fast segment occlusion test from `(ox, oy, oz)` to `(ox + dx * maxT, ...)` against a filtered box index list.
 *
 * @param {Float32Array} occ The boxes that block light, packed.
 * @param {Float32Array} aabb The upright box round each of them, six numbers each, which is tested first.
 * @param {ArrayLike<number>} indices The boxes worth testing.
 * @param {number} indexCount How many of `indices` count.
 * @param {number} ox Where the segment starts, metres; `oy` and `oz` with it.
 * @param {number} dx Its direction; `dy` and `dz` with it.
 * @param {number} maxT How far it runs, in lengths of the direction.
 * @returns {boolean} Whether any box stands in the way.
 */
export function isSegmentBlocked(occ, aabb, indices, indexCount, ox, oy, oz, dx, dy, dz, maxT) {
  if (maxT <= 1e-4 || indexCount === 0) return false;
  const ex = ox + dx * maxT;
  const ey = oy + dy * maxT;
  const ez = oz + dz * maxT;
  const segMinX = ox < ex ? ox : ex;
  const segMaxX = ox > ex ? ox : ex;
  const segMinY = oy < ey ? oy : ey;
  const segMaxY = oy > ey ? oy : ey;
  const segMinZ = oz < ez ? oz : ez;
  const segMaxZ = oz > ez ? oz : ez;

  for (let i = 0; i < indexCount; i++) {
    const idx = indices[i];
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
    if (intersectPackedBox(occ, idx, ox, oy, oz, dx, dy, dz, maxT) < maxT) return true;
  }
  return false;
}

/**
 * Whether `(px, py, pz)` lies strictly inside packed OBB `boxIndex` (shrunk by `SKIN`: a point on its face
 * is outside). A thicker skin would leave points that are neither, dark among bright ones: every ray from them starts within the box.
 *
 * @param {Float32Array} occ The boxes that block light, packed.
 */
export function pointInsidePackedBox(occ, boxIndex, px, py, pz) {
  const base = boxIndex * OCC_STRIDE;
  const hy = occ[base + 4] - SKIN;
  const ry = py - occ[base + 1];
  if (ry < -hy || ry > hy) return false;
  const rx = px - occ[base];
  const rz = pz - occ[base + 2];
  const hx = occ[base + 3] - SKIN;
  const hz = occ[base + 5] - SKIN;
  const cosY = occ[base + 6];
  const sinY = occ[base + 7];
  const lx = cosY * rx - sinY * rz;
  const lz = sinY * rx + cosY * rz;
  return lx > -hx && lx < hx && lz > -hz && lz < hz;
}

/** Numbers to a lamp in `lampData`: its place, colour, strength, range, how much of it falls down only, and what the floor under it throws back: how high that lies, in which colour and how broad a piece of it. */
export const LAMP_STRIDE = 14;

// The lamps: each one's place, colour, strength and range.
function packLamps(lamps) {
  const lampCount = lamps ? lamps.length : 0;
  const lampData = new Float32Array(lampCount * LAMP_STRIDE);
  for (let l = 0; l < lampCount; l++) {
    const src = lamps[l];
    const power = src.power ?? 1;
    const range = Math.max(0.5, src.range ?? 6);
    const base = l * LAMP_STRIDE;
    lampData[base] = src.x;
    lampData[base + 1] = src.y;
    lampData[base + 2] = src.z;
    lampData[base + 3] = src.r ?? 1;
    lampData[base + 4] = src.g ?? 0.66;
    lampData[base + 5] = src.b ?? 0.32;
    lampData[base + 6] = power;
    lampData[base + 7] = range;
    lampData[base + 8] = src.down ?? 0;
    if (src.back) lampData.set([src.back.y, src.back.r, src.back.g, src.back.b, src.back.round ** 2], base + 9);
  }
  return { lampCount, lampData };
}

// The windows: each one's place, the way it looks, its two half ways across, its area and weight, and the patch of floor it lights.
function packWindows(windows, bounds) {
  const winCount = windows ? windows.length : 0;
  const winData = new Float32Array(winCount * 15);
  for (let index = 0; index < winCount; index++) {
    const win = windows[index];
    let wnx = win.nx ?? 0;
    let wny = win.ny ?? 0;
    let wnz = win.nz ?? 0;
    const nLen = Math.hypot(wnx, wny, wnz) || 1;
    wnx /= nLen;
    wny /= nLen;
    wnz /= nLen;

    // Horizontal tangent U and vertical/in-plane tangent V across the window opening.
    let ux;
    let uy;
    let uz;
    if (Math.abs(wny) < 0.85) {
      const hLen = Math.hypot(wnx, wnz) || 1;
      ux = -wnz / hLen;
      uy = 0;
      uz = wnx / hLen;
    } else {
      // A roof light can run along either axis or across a room on a slant.
      ux = win.turn ? Math.cos(win.turn) : 1;
      uy = 0;
      uz = win.turn ? -Math.sin(win.turn) : 0;
    }
    const vx = wny * uz - wnz * uy;
    const vy = wnz * ux - wnx * uz;
    const vz = wnx * uy - wny * ux;

    const width = Math.max(0.05, win.w ?? 1);
    const height = Math.max(0.05, win.h ?? 1);
    const base = index * 15;
    winData[base] = win.x;
    winData[base + 1] = win.y;
    winData[base + 2] = win.z;
    winData[base + 3] = wnx;
    winData[base + 4] = wny;
    winData[base + 5] = wnz;
    winData[base + 6] = ux * width;
    winData[base + 7] = uy * width;
    winData[base + 8] = uz * width;
    winData[base + 9] = vx * height;
    winData[base + 10] = vy * height;
    winData[base + 11] = vz * height;
    winData[base + 12] = width * height;
    winData[base + 13] = win.weight ?? 1;
    // Virtual floor/opposite-wall bounce patch 2.1 m inside the room from the opening.
    winData[base + 14] = bounds ? Math.max(bounds.y0 + 0.25, win.y - 0.55) : win.y - 0.55;
  }
  return { winCount, winData };
}

// What stands in the room, as the bake reads it: each box's middle, half sizes and turn, and the upright box about it.
function packBoxes(occluders) {
  const rawCount = occluders ? occluders.length : 0;
  const occ = new Float32Array(rawCount * OCC_STRIDE);
  const aabb = new Float32Array(rawCount * AABB_STRIDE);
  let boxCount = 0;
  for (let i = 0; i < rawCount; i++) {
    const box = occluders[i];
    const hx = box.hx ?? 0;
    const hy = box.hy ?? 0;
    const hz = box.hz ?? 0;
    if (!(hx > 1e-4 && hy > 1e-4 && hz > 1e-4)) continue;
    const ry = box.ry || 0;
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const base = boxCount * OCC_STRIDE;
    occ[base] = box.x;
    occ[base + 1] = box.y;
    occ[base + 2] = box.z;
    occ[base + 3] = hx;
    occ[base + 4] = hy;
    occ[base + 5] = hz;
    occ[base + 6] = cosY;
    occ[base + 7] = sinY;

    const worldHx = Math.abs(cosY) * hx + Math.abs(sinY) * hz;
    const worldHz = Math.abs(sinY) * hx + Math.abs(cosY) * hz;
    const ab = boxCount * AABB_STRIDE;
    aabb[ab] = box.x - worldHx;
    aabb[ab + 1] = box.x + worldHx;
    aabb[ab + 2] = box.y - hy;
    aabb[ab + 3] = box.y + hy;
    aabb[ab + 4] = box.z - worldHz;
    aabb[ab + 5] = box.z + worldHz;
    boxCount++;
  }
  return { occ, aabb, boxCount };
}

/**
 * Pack a room's occluders, window apertures, lamps, and lighting settings into flat typed arrays
 * so multiple meshes or time-sliced passes can share one re-entrant bake context without global scratch state.
 *
 * @param {object} [options]
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number } | null} [options.bounds] Room interior AABB in world units.
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [options.occluders] Oriented box occluders centred at `(x, y, z)`.
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number, turn?: number }>} [options.windows] Window/doorway openings with inward unit normal `(nx, ny, nz)`. On a horizontal light `turn` rotates its width from +x towards -z in radians.
 * @param {Array<{ x: number, y: number, z: number, r?: number, g?: number, b?: number, power?: number, range?: number, down?: number }>} [options.lamps] Point/hearth light emitters; `down` 1 is a lamp in a
 *   ceiling, which lights what is under it and leaves the ceiling and the top of the walls to what the room throws back, 0 (unless given) one that shines all round.
 * @param {number} [options.aoRadius] Maximum corner occlusion ray reach in world units.
 * @param {number} [options.aoStrength] Corner occlusion strength in [0..1].
 * @param {number} [options.aoMin] Minimum ambient occlusion floor in [0.05..1].
 * @param {number} [options.windowBounce] Single-bounce diffuse daylight fill weight inside the room.
 * @param {number} [options.lampBounce] Single-bounce diffuse lamp/hearth fill weight inside each emitter's range.
 * @returns {object} Packed bake context for interior light baking.
 */
export function prepareInteriorBake({
  bounds = null,
  occluders = [],
  windows = [],
  lamps = [],
  aoRadius = 1.7,
  aoStrength = 0.66,
  aoMin = AO_MIN_FLOOR,
  windowBounce = 0.18,
  lampBounce = 0.15,
} = {}) {
  const { occ, aabb, boxCount } = packBoxes(occluders);

  const { winCount, winData } = packWindows(windows, bounds);

  const { lampCount, lampData } = packLamps(lamps);

  const hasBounds = Boolean(bounds && bounds.x1 > bounds.x0 && bounds.y1 > bounds.y0 && bounds.z1 > bounds.z0);
  return {
    boxCount,
    occ,
    aabb,
    nearIdx: new Int32Array(boxCount),
    winCount,
    winData,
    lampCount,
    lampData,
    hasBounds,
    bx0: hasBounds ? bounds.x0 : 0,
    bx1: hasBounds ? bounds.x1 : 0,
    by0: hasBounds ? bounds.y0 : 0,
    by1: hasBounds ? bounds.y1 : 0,
    bz0: hasBounds ? bounds.z0 : 0,
    bz1: hasBounds ? bounds.z1 : 0,
    aoRadius,
    aoStrength,
    clampedAoMin: Math.max(0.05, Math.min(1, aoMin)),
    invAoRadius: aoRadius > 1e-4 ? 1 / aoRadius : 0,
    windowBounce,
    lampBounce,
  };
}
