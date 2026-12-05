/**
 * CPU interior light baker and material shader patch for enclosed architectural spaces.
 * Computes per-vertex corner ambient occlusion, directional per-side window sky light with single-bounce
 * room fill, and box-occluded lamp/hearth irradiance at build time using allocation-free slab ray-casting.
 * @module
 */

import * as THREE from 'three';
import { releaseArray } from '../geometry/builder.js';

const AO_RAY_COUNT = 14;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const NORMAL_BIAS_METERS = 0.035;
const LAMP_STOP_MARGIN_METERS = 0.12;
const WINDOW_STOP_MARGIN_METERS = 0.08;
const PARTITION_HALF_HEIGHT_METERS = 1.05;
const AO_MIN_FLOOR = 0.28;

// Cosine-weighted Fibonacci hemisphere samples in tangent space (+Y along vertex normal).
// Because elevation follows sqrt((i + 0.5) / N), every ray carries equal 1 / N Monte Carlo weight.
const HEMI_X = new Float32Array(AO_RAY_COUNT);
const HEMI_Y = new Float32Array(AO_RAY_COUNT);
const HEMI_Z = new Float32Array(AO_RAY_COUNT);
for (let i = 0; i < AO_RAY_COUNT; i++) {
  const ny = Math.sqrt((i + 0.5) / AO_RAY_COUNT);
  const radial = Math.sqrt(Math.max(0, 1 - ny * ny));
  const phi = i * GOLDEN_ANGLE;
  HEMI_X[i] = Math.cos(phi) * radial;
  HEMI_Y[i] = ny;
  HEMI_Z[i] = Math.sin(phi) * radial;
}

// Stratified 5-point aperture quadrature in normalized window coordinates [-0.5, 0.5]^2.
const WIN_SAMPLE_U = new Float32Array([0, -0.32, 0.32, -0.32, 0.32]);
const WIN_SAMPLE_V = new Float32Array([0, -0.32, -0.32, 0.32, 0.32]);
const WIN_SAMPLE_W = new Float32Array([0.28, 0.18, 0.18, 0.18, 0.18]);

const OCC_STRIDE = 8; // cx, cy, cz, hx, hy, hz, cosY, sinY
const AABB_STRIDE = 6; // minX, maxX, minY, maxY, minZ, maxZ

// Module-level reusable buffers grown only when an interior exceeds prior occluder counts.
let scratchOcc = new Float32Array(64 * OCC_STRIDE);
let scratchAabb = new Float32Array(64 * AABB_STRIDE);
let scratchNearIdx = new Int32Array(64);
let scratchActiveIdx = new Int32Array(64);
let scratchPartitionIdx = new Int32Array(64);

function ensureScratchCapacity(boxCount) {
  if (boxCount <= scratchNearIdx.length) return;
  let cap = scratchNearIdx.length;
  while (cap < boxCount) cap *= 2;
  scratchOcc = new Float32Array(cap * OCC_STRIDE);
  scratchAabb = new Float32Array(cap * AABB_STRIDE);
  scratchNearIdx = new Int32Array(cap);
  scratchActiveIdx = new Int32Array(cap);
  scratchPartitionIdx = new Int32Array(cap);
}

function packOccluders(occluders) {
  const count = occluders ? occluders.length : 0;
  ensureScratchCapacity(count);
  let valid = 0;
  for (let i = 0; i < count; i++) {
    const b = occluders[i];
    const hx = b.hx ?? 0;
    const hy = b.hy ?? 0;
    const hz = b.hz ?? 0;
    if (!(hx > 1e-4 && hy > 1e-4 && hz > 1e-4)) continue;
    const ry = b.ry || 0;
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const base = valid * OCC_STRIDE;
    scratchOcc[base] = b.x;
    scratchOcc[base + 1] = b.y;
    scratchOcc[base + 2] = b.z;
    scratchOcc[base + 3] = hx;
    scratchOcc[base + 4] = hy;
    scratchOcc[base + 5] = hz;
    scratchOcc[base + 6] = cosY;
    scratchOcc[base + 7] = sinY;

    const worldHx = Math.abs(cosY) * hx + Math.abs(sinY) * hz;
    const worldHz = Math.abs(sinY) * hx + Math.abs(cosY) * hz;
    const ab = valid * AABB_STRIDE;
    scratchAabb[ab] = b.x - worldHx;
    scratchAabb[ab + 1] = b.x + worldHx;
    scratchAabb[ab + 2] = b.y - hy;
    scratchAabb[ab + 3] = b.y + hy;
    scratchAabb[ab + 4] = b.z - worldHz;
    scratchAabb[ab + 5] = b.z + worldHz;
    valid++;
  }
  return valid;
}

// Slab intersection distance along a unit/non-unit ray (ox, oy, oz) + t * (dx, dy, dz) against packed OBB `boxIndex`.
// Returns hit t in (0, maxT), or maxT when missed.
function intersectPackedBox(boxIndex, ox, oy, oz, dx, dy, dz, maxT) {
  const base = boxIndex * OCC_STRIDE;
  const rx = ox - scratchOcc[base];
  const ry = oy - scratchOcc[base + 1];
  const rz = oz - scratchOcc[base + 2];
  const hx = scratchOcc[base + 3];
  const hy = scratchOcc[base + 4];
  const hz = scratchOcc[base + 5];
  const cosY = scratchOcc[base + 6];
  const sinY = scratchOcc[base + 7];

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

  return tMin > 0 ? tMin : tMax > 0 ? tMax : maxT;
}

// Fast segment occlusion test from (ox, oy, oz) to (ox + dx * maxT, ...) against a filtered index list.
function isSegmentBlocked(indices, indexCount, ox, oy, oz, dx, dy, dz, maxT) {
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
      segMaxX < scratchAabb[ab] ||
      segMinX > scratchAabb[ab + 1] ||
      segMaxY < scratchAabb[ab + 2] ||
      segMinY > scratchAabb[ab + 3] ||
      segMaxZ < scratchAabb[ab + 4] ||
      segMinZ > scratchAabb[ab + 5]
    ) {
      continue;
    }
    if (intersectPackedBox(idx, ox, oy, oz, dx, dy, dz, maxT) < maxT) return true;
  }
  return false;
}

function pointInsidePackedBox(boxIndex, px, py, pz) {
  const base = boxIndex * OCC_STRIDE;
  const hy = scratchOcc[base + 4] - 0.004;
  const ry = py - scratchOcc[base + 1];
  if (ry < -hy || ry > hy) return false;
  const rx = px - scratchOcc[base];
  const rz = pz - scratchOcc[base + 2];
  const hx = scratchOcc[base + 3] - 0.004;
  const hz = scratchOcc[base + 5] - 0.004;
  const cosY = scratchOcc[base + 6];
  const sinY = scratchOcc[base + 7];
  const lx = cosY * rx - sinY * rz;
  const lz = sinY * rx + cosY * rz;
  return lx > -hx && lx < hx && lz > -hz && lz < hz;
}

/**
 * Create uniform wrappers shared by materials patched with {@link patchInteriorMaterial}.
 *
 * @param {object} [options]
 * @param {THREE.Color} [options.windowSky] Sky irradiance tint entering window apertures.
 * @param {THREE.Color} [options.windowSun] Warm bounce tint entering sun-facing windows.
 * @param {number} [options.lampGlow] Multiplier on baked lamp and hearth irradiance.
 * @param {THREE.Color} [options.shadowLift] Subtle ambient floor keeping deep stone/timber shadows readable.
 * @param {THREE.Vector3} [options.sunDir] Unit direction toward the sun in world coordinates.
 * @param {number} [options.sunBend] Fraction [0..1] by which level floors/tables bend toward low sun for direct light.
 */
export function createInteriorLightUniforms({
  windowSky = new THREE.Color(0.55, 0.66, 0.82),
  windowSun = new THREE.Color(0.32, 0.24, 0.14),
  lampGlow = 1,
  shadowLift = new THREE.Color(0.035, 0.036, 0.042),
  sunDir = new THREE.Vector3(0.4, 0.6, 0.3).normalize(),
  sunBend = 0.38,
} = {}) {
  return {
    uWindowSky: { value: windowSky.clone() },
    uWindowSun: { value: windowSun.clone() },
    uLampGlow: { value: lampGlow },
    uShadowLift: { value: shadowLift.clone() },
    uSunDir: { value: sunDir.clone() },
    uSunBend: { value: sunBend },
  };
}

/**
 * Bake per-vertex interior ambient occlusion, cosine-weighted per-side window sky light, and
 * box-occluded RGB lamp/hearth irradiance onto a `BufferGeometry` or `{ position, normal }` buffer set.
 * Writes `aInteriorSky` (`vec4`: `ao`, `windowLight`, `winDirX`, `winDirZ`) and `aInteriorLamp` (`vec3`: RGB).
 *
 * @param {THREE.BufferGeometry | { position: Float32Array, normal: Float32Array | Int8Array, aInteriorSky?: Float32Array, aInteriorLamp?: Float32Array }} target
 * @param {object} [options]
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number } | null} [options.bounds] Room interior AABB in world units.
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [options.occluders] Oriented box occluders centred at `(x, y, z)`.
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number }>} [options.windows] Window/doorway openings with inward unit normal `(nx, ny, nz)`.
 * @param {Array<{ x: number, y: number, z: number, r?: number, g?: number, b?: number, power?: number, range?: number }>} [options.lamps] Point/hearth light emitters.
 * @param {number} [options.aoRadius] Maximum corner occlusion ray reach in world units.
 * @param {number} [options.aoStrength] Corner occlusion strength in [0..1].
 * @param {number} [options.aoMin] Minimum ambient occlusion floor in [0.05..1].
 * @param {number} [options.windowBounce] Single-bounce diffuse daylight fill weight inside the room.
 * @param {number} [options.lampBounce] Single-bounce diffuse lamp/hearth fill weight inside each emitter's range.
 * @param {boolean} [options.releaseOnUpload] Release CPU typed arrays once Three.js uploads the attributes to the GPU.
 */
export function bakeInteriorLight(
  target,
  {
    bounds = null,
    occluders = [],
    windows = [],
    lamps = [],
    aoRadius = 1.7,
    aoStrength = 0.66,
    aoMin = AO_MIN_FLOOR,
    windowBounce = 0.18,
    lampBounce = 0.15,
    releaseOnUpload = false,
  } = {},
) {
  const isGeometry = Boolean(target && target.isBufferGeometry);
  const posAttr = isGeometry ? target.getAttribute('position') : null;
  const normAttr = isGeometry ? target.getAttribute('normal') : null;
  const posArray = isGeometry ? posAttr?.array : target?.position;
  const normArray = isGeometry ? normAttr?.array : target?.normal;
  if (!posArray || !normArray) {
    throw new TypeError('bakeInteriorLight requires position and normal vertex buffers');
  }

  const posStride = isGeometry ? posAttr.itemSize : 3;
  const normStride = isGeometry ? normAttr.itemSize : Math.max(3, Math.round(normArray.length / (posArray.length / 3)) || 3);
  const vertexCount = isGeometry ? posAttr.count : Math.floor(posArray.length / posStride);
  const normScale = normArray instanceof Int8Array ? 1 / 127 : 1;

  const sky = new Float32Array(vertexCount * 4);
  const lamp = new Float32Array(vertexCount * 3);
  if (vertexCount === 0) {
    if (isGeometry) {
      target.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
      target.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
    } else {
      target.aInteriorSky = sky;
      target.aInteriorLamp = lamp;
    }
    return { sky, lamp };
  }

  const boxCount = packOccluders(occluders);
  const clampedAoMin = Math.max(0.05, Math.min(1, aoMin));
  const invAoRadius = aoRadius > 1e-4 ? 1 / aoRadius : 0;

  // Precompute window tangent axes and areas once per room.
  const winCount = windows ? windows.length : 0;
  const winData = new Float32Array(winCount * 15);
  for (let w = 0; w < winCount; w++) {
    const win = windows[w];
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
      ux = 1;
      uy = 0;
      uz = 0;
    }
    const vx = wny * uz - wnz * uy;
    const vy = wnz * ux - wnx * uz;
    const vz = wnx * uy - wny * ux;

    const width = Math.max(0.05, win.w ?? 1);
    const height = Math.max(0.05, win.h ?? 1);
    const base = w * 15;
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

  const lampCount = lamps ? lamps.length : 0;
  const lampData = new Float32Array(lampCount * 8);
  for (let l = 0; l < lampCount; l++) {
    const src = lamps[l];
    const power = src.power ?? 1;
    const range = Math.max(0.5, src.range ?? 6);
    const base = l * 8;
    lampData[base] = src.x;
    lampData[base + 1] = src.y;
    lampData[base + 2] = src.z;
    lampData[base + 3] = src.r ?? 1;
    lampData[base + 4] = src.g ?? 0.66;
    lampData[base + 5] = src.b ?? 0.32;
    lampData[base + 6] = power;
    lampData[base + 7] = range;
  }

  const hasBounds = Boolean(bounds && bounds.x1 > bounds.x0 && bounds.y1 > bounds.y0 && bounds.z1 > bounds.z0);
  const bx0 = hasBounds ? bounds.x0 : 0;
  const bx1 = hasBounds ? bounds.x1 : 0;
  const by0 = hasBounds ? bounds.y0 : 0;
  const by1 = hasBounds ? bounds.y1 : 0;
  const bz0 = hasBounds ? bounds.z0 : 0;
  const bz1 = hasBounds ? bounds.z1 : 0;

  for (let v = 0; v < vertexCount; v++) {
    const pi = v * posStride;
    const ni = v * normStride;
    const px = posArray[pi];
    const py = posArray[pi + 1];
    const pz = posArray[pi + 2];

    let nx = normArray[ni] * normScale;
    let ny = normArray[ni + 1] * normScale;
    let nz = normArray[ni + 2] * normScale;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-6) {
      const invN = 1 / nLen;
      nx *= invN;
      ny *= invN;
      nz *= invN;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }

    const ox = px + nx * NORMAL_BIAS_METERS;
    const oy = py + ny * NORMAL_BIAS_METERS;
    const oz = pz + nz * NORMAL_BIAS_METERS;

    // Filter occluders once for this vertex: skip any box containing (ox, oy, oz) to prevent self-occlusion.
    let nearCount = 0;
    let activeCount = 0;
    let partitionCount = 0;
    for (let b = 0; b < boxCount; b++) {
      const ab = b * AABB_STRIDE;
      const inAabb =
        ox > scratchAabb[ab] &&
        ox < scratchAabb[ab + 1] &&
        oy > scratchAabb[ab + 2] &&
        oy < scratchAabb[ab + 3] &&
        oz > scratchAabb[ab + 4] &&
        oz < scratchAabb[ab + 5];
      if (inAabb && pointInsidePackedBox(b, ox, oy, oz)) continue;

      scratchActiveIdx[activeCount++] = b;
      if (scratchOcc[b * OCC_STRIDE + 4] >= PARTITION_HALF_HEIGHT_METERS) {
        scratchPartitionIdx[partitionCount++] = b;
      }
      if (
        aoRadius > 0 &&
        ox + aoRadius >= scratchAabb[ab] &&
        ox - aoRadius <= scratchAabb[ab + 1] &&
        oy + aoRadius >= scratchAabb[ab + 2] &&
        oy - aoRadius <= scratchAabb[ab + 3] &&
        oz + aoRadius >= scratchAabb[ab + 4] &&
        oz - aoRadius <= scratchAabb[ab + 5]
      ) {
        scratchNearIdx[nearCount++] = b;
      }
    }

    // Orthonormal tangent basis (T, B, N) using Duff's branch-safe construction.
    const signZ = nz >= 0 ? 1 : -1;
    const a = -1 / (signZ + nz);
    const bTerm = nx * ny * a;
    const tx = 1 + signZ * nx * nx * a;
    const ty = signZ * bTerm;
    const tz = -signZ * nx;
    const bx = bTerm;
    const by = signZ + ny * ny * a;
    const bz = -ny;

    // 1. Corner & furniture ambient occlusion.
    let ao = 1;
    if (aoRadius > 0 && aoStrength > 0) {
      const inShell =
        hasBounds && ox >= bx0 - 0.08 && ox <= bx1 + 0.08 && oy >= by0 - 0.08 && oy <= by1 + 0.08 && oz >= bz0 - 0.08 && oz <= bz1 + 0.08;
      let occSum = 0;
      if (inShell || nearCount > 0) {
        for (let s = 0; s < AO_RAY_COUNT; s++) {
          const hx = HEMI_X[s];
          const hy = HEMI_Y[s];
          const hz = HEMI_Z[s];
          const dx = hx * tx + hy * nx + hz * bx;
          const dy = hx * ty + hy * ny + hz * by;
          const dz = hx * tz + hy * nz + hz * bz;
          let nearest = aoRadius;

          if (inShell) {
            if (dx > 1e-5 && ox < bx1) {
              const t = (bx1 - ox) / dx;
              if (t > 0.02 && t < nearest) nearest = t;
            } else if (dx < -1e-5 && ox > bx0) {
              const t = (bx0 - ox) / dx;
              if (t > 0.02 && t < nearest) nearest = t;
            }
            if (dy > 1e-5 && oy < by1) {
              const t = (by1 - oy) / dy;
              if (t > 0.02 && t < nearest) nearest = t;
            } else if (dy < -1e-5 && oy > by0) {
              const t = (by0 - oy) / dy;
              if (t > 0.02 && t < nearest) nearest = t;
            }
            if (dz > 1e-5 && oz < bz1) {
              const t = (bz1 - oz) / dz;
              if (t > 0.02 && t < nearest) nearest = t;
            } else if (dz < -1e-5 && oz > bz0) {
              const t = (bz0 - oz) / dz;
              if (t > 0.02 && t < nearest) nearest = t;
            }
          }

          for (let j = 0; j < nearCount; j++) {
            const t = intersectPackedBox(scratchNearIdx[j], ox, oy, oz, dx, dy, dz, nearest);
            if (t < nearest) nearest = t;
          }

          if (nearest < aoRadius) {
            const u = nearest * invAoRadius;
            occSum += 1 - u * u;
          }
        }
        ao = Math.max(clampedAoMin, 1 - (occSum / AO_RAY_COUNT) * aoStrength);
      }
    }

    // 2. Cosine-weighted window sky light + single-bounce daylight fill + weighted compass side.
    let winIrradiance = 0;
    let sideSumX = 0;
    let sideSumZ = 0;
    let sideWeightSum = 0;
    for (let w = 0; w < winCount; w++) {
      const wb = w * 15;
      const wx = winData[wb];
      const wy = winData[wb + 1];
      const wz = winData[wb + 2];
      const wnx = winData[wb + 3];
      const wny = winData[wb + 4];
      const wnz = winData[wb + 5];
      const area = winData[wb + 12];
      const wWeight = winData[wb + 13];

      const toCenterX = wx - ox;
      const toCenterY = wy - oy;
      const toCenterZ = wz - oz;
      // Signed distance inward from the window plane.
      const inwardDepth = -(toCenterX * wnx + toCenterY * wny + toCenterZ * wnz);
      if (inwardDepth < -0.25) continue;

      const centerDistSq = toCenterX * toCenterX + toCenterY * toCenterY + toCenterZ * toCenterZ;
      const multiSample = area > 0.32 && centerDistSq < area * 22;
      const sampleCount = multiSample ? 5 : 1;

      let directWin = 0;
      for (let s = 0; s < sampleCount; s++) {
        const su = multiSample ? WIN_SAMPLE_U[s] : 0;
        const sv = multiSample ? WIN_SAMPLE_V[s] : 0;
        const sw = multiSample ? WIN_SAMPLE_W[s] : 1;
        const sx = wx + winData[wb + 6] * su + winData[wb + 9] * sv - ox;
        const sy = wy + winData[wb + 7] * su + winData[wb + 10] * sv - oy;
        const sz = wz + winData[wb + 8] * su + winData[wb + 11] * sv - oz;
        const dSq = sx * sx + sy * sy + sz * sz;
        if (dSq < 1e-5) continue;
        const dist = Math.sqrt(dSq);
        const invD = 1 / dist;
        const dx = sx * invD;
        const dy = sy * invD;
        const dz = sz * invD;

        const cosSurf = dx * nx + dy * ny + dz * nz;
        const cosWin = -(dx * wnx + dy * wny + dz * wnz);
        if (cosSurf <= 0.001 || cosWin <= 0.02) continue;

        const maxT = dist - WINDOW_STOP_MARGIN_METERS;
        if (maxT > 0.04 && isSegmentBlocked(scratchActiveIdx, activeCount, ox, oy, oz, dx, dy, dz, maxT)) {
          continue;
        }
        const solidAngle = Math.min(2.1, (area * cosWin) / (dSq + 0.35 * area));
        directWin += sw * cosSurf * solidAngle;
      }

      // Single-bounce room daylight reflected from the lit floor/interior patch in front of the opening.
      let bounceWin = 0;
      if (windowBounce > 0) {
        const vbx = wx + wnx * 2.1 - ox;
        const vby = winData[wb + 14] - oy;
        const vbz = wz + wnz * 2.1 - oz;
        const bDistSq = vbx * vbx + vby * vby + vbz * vbz;
        const bDist = Math.sqrt(bDistSq) + 1e-5;
        // Partition walls block indirect room bounce unless the doorway between rooms is clear.
        const blockedByWall = isSegmentBlocked(
          scratchPartitionIdx,
          partitionCount,
          ox,
          oy,
          oz,
          vbx / bDist,
          vby / bDist,
          vbz / bDist,
          bDist - 0.15,
        );
        if (!blockedByWall) {
          const cosBounce = 0.45 + 0.55 * Math.max(0, (vbx * nx + vby * ny + vbz * nz) / bDist);
          bounceWin = windowBounce * (area / (3.8 + bDistSq * 0.32)) * cosBounce * ao;
        }
      }

      const contrib = (directWin + bounceWin) * wWeight;
      if (contrib > 0) {
        winIrradiance += contrib;
        const sideW = directWin * wWeight + bounceWin * wWeight * 0.5;
        sideSumX += sideW * wnx;
        sideSumZ += sideW * wnz;
        sideWeightSum += sideW;
      }
    }

    // Softly compress very close window-reveal peaks while preserving smooth falloff across the room.
    const compressedWin = winIrradiance / (1 + 0.28 * winIrradiance);
    const invSide = sideWeightSum > 1e-5 ? 1 / sideWeightSum : 0;
    const si = v * 4;
    sky[si] = ao;
    sky[si + 1] = compressedWin;
    sky[si + 2] = Math.max(-1, Math.min(1, sideSumX * invSide));
    sky[si + 3] = Math.max(-1, Math.min(1, sideSumZ * invSide));

    // 3. Box-occluded RGB lamp & hearth light + partition-gated room bounce.
    let lr = 0;
    let lg = 0;
    let lb = 0;
    for (let l = 0; l < lampCount; l++) {
      const lBase = l * 8;
      const lx = lampData[lBase] - ox;
      const ly = lampData[lBase + 1] - oy;
      const lz = lampData[lBase + 2] - oz;
      const range = lampData[lBase + 7];
      const dSq = lx * lx + ly * ly + lz * lz;
      if (dSq >= range * range) continue;

      const dist = Math.sqrt(dSq);
      const invD = 1 / (dist + 1e-6);
      const dx = lx * invD;
      const dy = ly * invD;
      const dz = lz * invD;

      const q = dist / range;
      const rangeFall = (1 - q * q) * (1 - q * q);
      const atten = (lampData[lBase + 6] * rangeFall) / (0.38 + dSq * 0.55);
      if (atten <= 1e-4) continue;

      const cosL = dx * nx + dy * ny + dz * nz;
      let directL = 0;
      if (cosL > -0.14) {
        const maxT = dist - LAMP_STOP_MARGIN_METERS;
        if (!(maxT > 0.04 && isSegmentBlocked(scratchActiveIdx, activeCount, ox, oy, oz, dx, dy, dz, maxT))) {
          directL = ((cosL + 0.14) / 1.14) * atten;
        }
      }

      let bounceL = 0;
      if (lampBounce > 0) {
        const maxT = dist - LAMP_STOP_MARGIN_METERS;
        const wallBlocked = maxT > 0.1 && isSegmentBlocked(scratchPartitionIdx, partitionCount, ox, oy, oz, dx, dy, dz, maxT);
        if (!wallBlocked) {
          bounceL = lampBounce * atten * ao * (0.52 + 0.48 * Math.max(0, cosL));
        }
      }

      const totalL = directL + bounceL;
      if (totalL > 0) {
        lr += totalL * lampData[lBase + 3];
        lg += totalL * lampData[lBase + 4];
        lb += totalL * lampData[lBase + 5];
      }
    }

    const li = v * 3;
    lamp[li] = lr;
    lamp[li + 1] = lg;
    lamp[li + 2] = lb;
  }

  if (isGeometry) {
    const skyAttr = new THREE.BufferAttribute(sky, 4);
    const lampAttr = new THREE.BufferAttribute(lamp, 3);
    if (releaseOnUpload) {
      skyAttr.onUpload(releaseArray);
      lampAttr.onUpload(releaseArray);
    }
    target.setAttribute('aInteriorSky', skyAttr);
    target.setAttribute('aInteriorLamp', lampAttr);
  } else {
    target.aInteriorSky = sky;
    target.aInteriorLamp = lamp;
  }

  return { sky, lamp };
}

function expandDirectionalSunBendChunk() {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const dirMarker = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  const dirStart = chunk.indexOf(dirMarker);
  if (dirStart < 0) return chunk;
  const dirEnd = chunk.indexOf('#endif', chunk.indexOf('#pragma unroll_loop_end', dirStart));
  if (dirEnd < 0) return chunk;

  const dirSection = chunk.slice(dirStart, dirEnd);
  const targetCall =
    'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  if (!dirSection.includes(targetCall)) return chunk;

  const bentSetup = /* glsl */ `
  vec3 interiorWorldN = inverseTransformDirection( geometryNormal, viewMatrix );
  float interiorLevelBend = smoothstep( 0.75, 0.92, interiorWorldN.y ) * clamp( uSunBend, 0.0, 0.85 ) * step( 0.005, uSunDir.y );
  vec3 interiorSunTarget = normalize( vec3( uSunDir.x, max( uSunDir.y, 0.36 ), uSunDir.z ) + vec3( 0.0, 1e-5, 0.0 ) );
  vec3 interiorDirectNormal = interiorLevelBend > 0.001
    ? transformDirection( normalize( mix( interiorWorldN, interiorSunTarget, interiorLevelBend ) ), viewMatrix )
    : geometryNormal;`;

  const patchedDirSection = dirSection
    .replace(dirMarker, dirMarker + '\n' + bentSetup)
    .replace(
      targetCall,
      'RE_Direct( directLight, geometryPosition, interiorDirectNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    );
  return chunk.slice(0, dirStart) + patchedDirSection + chunk.slice(dirEnd);
}

let cachedBentLightsBegin = null;

/**
 * Patch a `MeshStandardMaterial` (or clone it first when `options.clone` is true) so shaders combine
 * CPU-baked corner AO, compass-weighted window sky/sun bounce, box-occluded lamp/hearth glow,
 * a subtle unlit shadow lift, and a level-surface (`N.y > 0.75`) direct-sun normal bend.
 *
 * @param {THREE.MeshStandardMaterial} material
 * @param {ReturnType<typeof createInteriorLightUniforms>} uniforms
 * @param {object} [options]
 * @param {boolean} [options.clone] Clone `material` before attaching the interior shader hook so shared outdoor materials stay untouched.
 * @param {string} [options.cacheKey] Optional suffix distinguishing shader variants.
 */
export function patchInteriorMaterial(material, uniforms, { clone = false, cacheKey = 'interior-bake' } = {}) {
  // The material's own hook and cache key, taken as they are now, the key bound to the material. A material patched in place
  // (no clone) has both replaced on it below: read through the material's property after that, the new key would call itself
  // and never return.
  const baseOnBeforeCompile = material.onBeforeCompile;
  const baseCacheKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => 'meshstandard';

  const target = clone ? material.clone() : material;
  cachedBentLightsBegin ??= expandDirectionalSunBendChunk();

  target.onBeforeCompile = (shader, renderer) => {
    if (baseOnBeforeCompile) baseOnBeforeCompile.call(target, shader, renderer);
    shader.uniforms.uWindowSky = uniforms.uWindowSky;
    shader.uniforms.uWindowSun = uniforms.uWindowSun;
    shader.uniforms.uLampGlow = uniforms.uLampGlow;
    shader.uniforms.uShadowLift = uniforms.uShadowLift;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunBend = uniforms.uSunBend;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
attribute vec4 aInteriorSky;
attribute vec3 aInteriorLamp;
varying vec4 vInteriorSky;
varying vec3 vInteriorLamp;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
vInteriorSky = aInteriorSky;
vInteriorLamp = aInteriorLamp;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform vec3 uWindowSky;
uniform vec3 uWindowSun;
uniform float uLampGlow;
uniform vec3 uShadowLift;
uniform vec3 uSunDir;
uniform float uSunBend;
varying vec4 vInteriorSky;
varying vec3 vInteriorLamp;`,
      )
      .replace('#include <lights_fragment_begin>', cachedBentLightsBegin)
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
{
  // Unbaked meshes have default attribute aInteriorSky.x == 0.0 and fall back cleanly to ao = 1.0.
  float intAo = vInteriorSky.x < 0.01 ? 1.0 : vInteriorSky.x;
  reflectedLight.indirectDiffuse *= intAo;

  // Outward horizontal direction of the window(s) lighting this vertex (-inwardNormal.xz).
  float intSideLen = length( vInteriorSky.zw );
  vec2 intSunHoriz = length( uSunDir.xz ) > 1e-4 ? normalize( uSunDir.xz ) : vec2( 1.0, 0.0 );
  float intSunSide = intSideLen > 0.05 ? dot( -vInteriorSky.zw / intSideLen, intSunHoriz ) : 0.0;
  float intSunUp = smoothstep( -0.05, 0.25, uSunDir.y );
  vec3 intWinIrradiance = (
    uWindowSky * ( 0.80 + 0.30 * ( 0.5 + 0.5 * intSunSide ) ) +
    uWindowSun * ( max( intSunSide, 0.0 ) * intSunUp )
  ) * vInteriorSky.y;

  vec3 intLampIrradiance = vInteriorLamp * max( uLampGlow, 0.0 );

  // Micro-surface neutral scatter keeps dark timber and rough stone readable in dim rooms without flattening contrast.
  float intLuma = max( dot( material.diffuseContribution, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.008 );
  vec3 intSoftAlbedo = mix( material.diffuseContribution, vec3( sqrt( intLuma ) ), 0.14 );
  vec3 intLiftAlbedo = mix( material.diffuseContribution, vec3( sqrt( intLuma ) ), 0.34 );

  reflectedLight.indirectDiffuse += intSoftAlbedo * ( intWinIrradiance + intLampIrradiance );
  reflectedLight.indirectDiffuse += intLiftAlbedo * uShadowLift * ( 0.42 + 0.58 * intAo );
}`,
      );
  };

  target.customProgramCacheKey = () => `${baseCacheKey()}:${cacheKey}`;
  return target;
}
