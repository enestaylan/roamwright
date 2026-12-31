/**
 * Pure CPU interior light baker for enclosed architectural spaces (worker-safe, no Three.js dependency).
 * Computes per-vertex corner ambient occlusion, directional per-side window sky light with single-bounce
 * room fill, and box-occluded lamp/hearth irradiance using slab ray-casting.
 *
 * ```js
 * const { sky, lamp } = bakeInteriorLightBuffers({
 *   ...{ position: new Float32Array([-1, 0, -1, 1, 0, -1, 0, 0, 1]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]) }, // a floor's three corners
 *   ...{ bounds: { x0: -2, x1: 2, y0: 0, y1: 3, z0: -2, z1: 2 }, lamps: [{ x: 0, y: 2, z: 0 }] },
 *   windows: [{ x: 0, y: 1.5, z: -2, w: 1, h: 1.2, nx: 0, nz: 1 }],
 * });
 * ```
 *
 * @level matter
 * @need a room's light worked out on a worker: its windows, its lamps, its dark corners
 * @module
 */

import { LAMP_STRIDE, intersectPackedBox, prepareInteriorBake as packInteriorBake } from './room-bake-boxes.js';
import {
  BAKE_CACHE_MASK,
  attachBakeAccel,
  floatBits,
  isSegmentBlockedBvh,
  nextBakeCacheGen,
  probeBakeCache,
  queryNearBoxes,
  storeBakeCache,
} from './room-bake-bvh.js';

/**
 * Pack a room's occluders, windows, lamps, and BVH acceleration structures into one re-entrant bake context.
 * @param {object} [options] Same options accepted by `room-bake-boxes.js` `prepareInteriorBake`.
 * @returns {object} Packed bake context with `occBvh`, `partBvh`, reusable traversal stack, and vertex cache.
 */
export function prepareInteriorBake(options = {}) {
  return attachBakeAccel(packInteriorBake(options));
}

const AO_RAY_COUNT = 14;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const NORMAL_BIAS_METERS = 0.035;
const LAMP_STOP_MARGIN_METERS = 0.12;
// How a lamp's light falls off with the square of the way.
const LAMP_NEAR = 0.38,
  LAMP_FALL = 0.55,
  LAMP_BROAD = 0.9, // added for one that shines down: a flat lamp as long as an arm has no bright point right beside it
  BESIDE = 0.07; // of its light, what one that shines down gives level with itself and to the ceiling

// The share of the light of a lamp that shines down only, on a way that rises by `rise` (the sine of its angle) to the lamp.
const downShare = rise => (rise <= 0 ? BESIDE : BESIDE + (1 - BESIDE) * rise);

/**
 * How bright lamps make a level place under them, nothing standing between: what the bake gives a floor or a table top there, without what the walls throw back.
 *
 * @param {{ x: number, y: number, z: number, power: number, range: number, down?: number }[]} lamps
 * @param {number} x @param {number} y @param {number} z
 * @returns {number} 1 is a place as bright as `power` 1 makes it at about 80 centimetres.
 */
export function lampsOnLevel(lamps, x, y, z) {
  let sum = 0;
  for (const lamp of lamps) {
    const square = (lamp.x - x) ** 2 + (lamp.y - y) ** 2 + (lamp.z - z) ** 2,
      rise = (lamp.y - y) / Math.sqrt(square || 1),
      left = Math.max(0, 1 - square / lamp.range ** 2);
    if (rise > 0)
      sum +=
        ((rise + 0.14) / 1.14) *
        ((lamp.power * left * left * (1 - (lamp.down ?? 0) * (1 - downShare(rise)))) /
          (LAMP_NEAR + (lamp.down ?? 0) * LAMP_BROAD + square * LAMP_FALL));
  }
  return sum;
}
const WINDOW_STOP_MARGIN_METERS = 0.08;

/** Default maximum vertices sent in one worker chunk so large rooms bake in parallel across cores. */
export const INTERIOR_BAKE_CHUNK_VERTICES = 8192;
/** Default main-thread slice budget (milliseconds) when baking without a worker pool. */
export const INTERIOR_BAKE_SLICE_MS = 6;
/** Vertices baked between slice-budget clock checks during main-thread time-slicing. */
const DEFAULT_BATCH_VERTICES = 256;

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

/**
 * Bake interior light for vertices in `[startVertex, endVertex)` into `sky` (4 floats/vertex)
 * and `lamp` (3 floats/vertex), starting at vertex index `outOffset` in the output buffers.
 *
 * @param {object} context The room, its openings and its lamps as made ready for baking (`prepareInteriorBake`).
 * @param {ArrayLike<number>} posArray Positions of the vertices, metres.
 * @param {ArrayLike<number>} normArray Their normals.
 * @param {object} options
 * @param {number} options.posStride Numbers from one position to the next.
 * @param {number} options.normStride Numbers from one normal to the next.
 * @param {number} options.normScale What a stored normal is multiplied by to be one long: 1 for floats, 1 / 127 for bytes.
 * @param {number} options.startVertex The first vertex baked.
 * @param {number} options.endVertex The one after the last.
 * @param {Float32Array} options.sky Takes the light of the sky.
 * @param {Float32Array} options.lamp Takes the light of the lamps.
 * @param {number} [options.outOffset=startVertex] The place of the first vertex in both.
 */
function bakeInteriorLightRange(
  context,
  posArray,
  normArray,
  { posStride, normStride, normScale, startVertex, endVertex, sky, lamp, outOffset = startVertex },
) {
  const {
    occ,
    aabb,
    occBvh,
    partBvh,
    bvhStack,
    nearIdx,
    winCount,
    winData,
    lampCount,
    lampData,
    hasBounds,
    bx0,
    bx1,
    by0,
    by1,
    bz0,
    bz1,
    aoRadius,
    aoStrength,
    clampedAoMin,
    invAoRadius,
    windowBounce,
    lampBounce,
  } = context;

  const gen = nextBakeCacheGen(context, outOffset);
  const posBits = posArray instanceof Float32Array ? new Int32Array(posArray.buffer, posArray.byteOffset, posArray.length) : null;
  const normInt8 = normArray instanceof Int8Array;
  const normBits = normArray instanceof Float32Array ? new Int32Array(normArray.buffer, normArray.byteOffset, normArray.length) : null;

  for (let v = startVertex; v < endVertex; v++) {
    const placeEntry = v * posStride;
    const normalEntry = v * normStride;
    const outIdx = outOffset + (v - startVertex);
    const skyEntry = outIdx * 4;
    const lampEntry = outIdx * 3;

    const bxKey = posBits ? posBits[placeEntry] : floatBits(posArray[placeEntry]);
    const byKey = posBits ? posBits[placeEntry + 1] : floatBits(posArray[placeEntry + 1]);
    const bzKey = posBits ? posBits[placeEntry + 2] : floatBits(posArray[placeEntry + 2]);
    const nkx = normInt8 ? normArray[normalEntry] : normBits ? normBits[normalEntry] : floatBits(normArray[normalEntry]);
    const nky = normInt8 ? normArray[normalEntry + 1] : normBits ? normBits[normalEntry + 1] : floatBits(normArray[normalEntry + 1]);
    const nkz = normInt8 ? normArray[normalEntry + 2] : normBits ? normBits[normalEntry + 2] : floatBits(normArray[normalEntry + 2]);
    const slot =
      (Math.imul(bxKey, 73856093) ^
        Math.imul(byKey, 19349663) ^
        Math.imul(bzKey, 83492791) ^
        Math.imul(nkx, 2654435761) ^
        Math.imul(nky, 2246822519) ^
        Math.imul(nkz, 3266489917)) &
      BAKE_CACHE_MASK;

    if (probeBakeCache(context, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, sky, skyEntry, lamp, lampEntry)) continue;

    const px = posArray[placeEntry];
    const py = posArray[placeEntry + 1];
    const pz = posArray[placeEntry + 2];

    let nx = normArray[normalEntry] * normScale;
    let ny = normArray[normalEntry + 1] * normScale;
    let nz = normArray[normalEntry + 2] * normScale;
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

    // Collect only occluders within aoRadius of (ox, oy, oz) via the room BVH.
    const nearCount = aoRadius > 0 && aoStrength > 0 ? queryNearBoxes(occBvh, occ, aabb, ox, oy, oz, aoRadius, nearIdx, bvhStack) : 0;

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
            const t = intersectPackedBox(occ, nearIdx[j], ox, oy, oz, dx, dy, dz, nearest);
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
      const windowEntry = w * 15;
      const wx = winData[windowEntry];
      const wy = winData[windowEntry + 1];
      const wz = winData[windowEntry + 2];
      const wnx = winData[windowEntry + 3];
      const wny = winData[windowEntry + 4];
      const wnz = winData[windowEntry + 5];
      const area = winData[windowEntry + 12];
      const wWeight = winData[windowEntry + 13];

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
        const sampleWeight = multiSample ? WIN_SAMPLE_W[s] : 1;
        const sx = wx + winData[windowEntry + 6] * su + winData[windowEntry + 9] * sv - ox;
        const sy = wy + winData[windowEntry + 7] * su + winData[windowEntry + 10] * sv - oy;
        const sz = wz + winData[windowEntry + 8] * su + winData[windowEntry + 11] * sv - oz;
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
        if (maxT > 0.04 && isSegmentBlockedBvh(occBvh, occ, aabb, ox, oy, oz, dx, dy, dz, maxT, bvhStack)) {
          continue;
        }
        const solidAngle = Math.min(2.1, (area * cosWin) / (dSq + 0.35 * area));
        directWin += sampleWeight * cosSurf * solidAngle;
      }

      // Single-bounce room daylight reflected from the lit floor/interior patch in front of the opening.
      let bounceWin = 0;
      if (windowBounce > 0) {
        const vbx = wx + wnx * 2.1 - ox;
        const vby = winData[windowEntry + 14] - oy;
        const vbz = wz + wnz * 2.1 - oz;
        const bDistSq = vbx * vbx + vby * vby + vbz * vbz;
        const bDist = Math.sqrt(bDistSq) + 1e-5;
        // Partition walls block indirect room bounce unless the doorway between rooms is clear.
        const blockedByWall = isSegmentBlockedBvh(
          partBvh,
          occ,
          aabb,
          ox,
          oy,
          oz,
          vbx / bDist,
          vby / bDist,
          vbz / bDist,
          bDist - 0.15,
          bvhStack,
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
    const sxOut = Math.max(-1, Math.min(1, sideSumX * invSide));
    const szOut = Math.max(-1, Math.min(1, sideSumZ * invSide));
    sky[skyEntry] = ao;
    sky[skyEntry + 1] = compressedWin;
    sky[skyEntry + 2] = sxOut;
    sky[skyEntry + 3] = szOut;

    // 3. Box-occluded RGB lamp & hearth light + partition-gated room bounce.
    let lampRed = 0;
    let lampGreen = 0;
    let lampBlue = 0;
    for (let l = 0; l < lampCount; l++) {
      const lBase = l * LAMP_STRIDE;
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

      // What the floor under it throws back, up to the ceiling and on to the walls. What stands in between is left out: it is as wide as the lamp's own light.
      if (lampData[lBase + 10] > 0) {
        const fy = lampData[lBase + 9] - oy;
        const fSq = lx * lx + fy * fy + lz * lz;
        if (fy < 0 && fSq < range * range) {
          const facing = lx * nx + fy * ny + lz * nz;
          if (facing > 0) {
            const share = ((ao * facing * -fy) / (Math.max(0.01, fSq) * (fSq + lampData[lBase + 13]))) * (1 - fSq / (range * range));
            lampRed += share * lampData[lBase + 10];
            lampGreen += share * lampData[lBase + 11];
            lampBlue += share * lampData[lBase + 12];
          }
        }
      }

      const q = dist / range;
      const rangeFall = (1 - q * q) * (1 - q * q);
      const atten =
        (lampData[lBase + 6] * rangeFall * (1 - lampData[lBase + 8] * (1 - downShare(dy)))) /
        (LAMP_NEAR + lampData[lBase + 8] * LAMP_BROAD + dSq * LAMP_FALL);
      if (atten <= 1e-4) continue;

      const cosL = dx * nx + dy * ny + dz * nz;
      let directL = 0;
      if (cosL > -0.14) {
        const maxT = dist - LAMP_STOP_MARGIN_METERS;
        if (!(maxT > 0.04 && isSegmentBlockedBvh(occBvh, occ, aabb, ox, oy, oz, dx, dy, dz, maxT, bvhStack))) {
          directL = ((cosL + 0.14) / 1.14) * atten;
        }
      }

      let bounceL = 0;
      if (lampBounce > 0) {
        const maxT = dist - LAMP_STOP_MARGIN_METERS;
        const wallBlocked = maxT > 0.1 && isSegmentBlockedBvh(partBvh, occ, aabb, ox, oy, oz, dx, dy, dz, maxT, bvhStack);
        if (!wallBlocked) {
          bounceL = lampBounce * atten * ao * (0.52 + 0.48 * Math.max(0, cosL));
        }
      }

      const totalL = directL + bounceL;
      if (totalL > 0) {
        lampRed += totalL * lampData[lBase + 3];
        lampGreen += totalL * lampData[lBase + 4];
        lampBlue += totalL * lampData[lBase + 5];
      }
    }

    lamp[lampEntry] = lampRed;
    lamp[lampEntry + 1] = lampGreen;
    lamp[lampEntry + 2] = lampBlue;
    storeBakeCache(context, slot, gen, bxKey, byKey, bzKey, nkx, nky, nkz, ao, compressedWin, sxOut, szOut, lampRed, lampGreen, lampBlue);
  }
}

function resolveBufferLayout(input) {
  const posArray = input?.position;
  const normArray = input?.normal;
  if (!posArray || !normArray) {
    throw new TypeError('bakeInteriorLight requires position and normal vertex buffers');
  }
  const posStride = input.posStride ?? 3;
  const totalVertices = input.vertexCount ?? Math.floor(posArray.length / posStride);
  const normStride = input.normStride ?? Math.max(3, Math.round(normArray.length / (posArray.length / posStride)) || 3);
  const normScale = normArray instanceof Int8Array ? 1 / 127 : 1;
  return { posArray, normArray, posStride, normStride, totalVertices, normScale };
}

/**
 * Synchronously compute baked interior light buffers (`sky`: 4 floats/vertex, `lamp`: 3 floats/vertex)
 * from raw `position` and `normal` typed arrays. Worker-safe: both inputs and outputs survive structured
 * cloning and buffer transfer.
 *
 * @param {object} input
 * @param {Float32Array} input.position Vertex positions (`posStride` floats per vertex).
 * @param {Float32Array | Int8Array} input.normal Vertex normals (`normStride` components per vertex; `Int8Array` normalized by `1 / 127`).
 * @param {number} [input.posStride=3] Components per vertex in `position`.
 * @param {number} [input.normStride] Components per vertex in `normal` (inferred from length ratio if omitted).
 * @param {number} [input.vertexCount] Total vertices in `position` (inferred if omitted).
 * @param {number} [input.startVertex=0] Inclusive start vertex for partial/chunked bakes.
 * @param {number} [input.endVertex] Exclusive end vertex for partial/chunked bakes (defaults to `vertexCount`).
 * @param {object} [input.context] Pre-packed context from {@link prepareInteriorBake}; otherwise built from `input`.
 * @returns {{ sky: Float32Array, lamp: Float32Array }}
 */
export function bakeInteriorLightBuffers(input) {
  const { posArray, normArray, posStride, normStride, totalVertices, normScale } = resolveBufferLayout(input);
  const startVertex = Math.max(0, input.startVertex ?? 0);
  const endVertex = Math.min(totalVertices, input.endVertex ?? totalVertices);
  const count = Math.max(0, endVertex - startVertex);
  const sky = new Float32Array(count * 4);
  const lamp = new Float32Array(count * 3);
  if (count === 0) return { sky, lamp };

  const context = input.context ?? prepareInteriorBake(input);
  bakeInteriorLightRange(context, posArray, normArray, {
    posStride,
    normStride,
    normScale,
    startVertex,
    endVertex,
    sky,
    lamp,
    outOffset: 0,
  });
  return { sky, lamp };
}

const defaultYield = () => new Promise(resolve => setTimeout(resolve, 0));

/**
 * Asynchronously bake interior light buffers across time-sliced main-thread turns, yielding whenever
 * a slice reaches `budgetMs`. Produces output bit-identical to {@link bakeInteriorLightBuffers}.
 *
 * @param {object} input Same input accepted by {@link bakeInteriorLightBuffers}.
 * @param {object} [options]
 * @param {number} [options.budgetMs] Milliseconds of work per slice before yielding.
 * @param {number} [options.batchVertices] Vertices baked between clock checks.
 * @param {() => Promise<void>} [options.yieldFrame] Async yield hook between slices (defaults to a macrotask turn).
 * @param {() => number} [options.now] Monotonic clock in milliseconds (defaults to `performance.now`).
 * @returns {Promise<{ sky: Float32Array, lamp: Float32Array }>}
 */
export async function bakeInteriorLightSliced(
  input,
  {
    budgetMs = INTERIOR_BAKE_SLICE_MS,
    batchVertices = DEFAULT_BATCH_VERTICES,
    yieldFrame = defaultYield,
    now = () => performance.now(),
  } = {},
) {
  const { posArray, normArray, posStride, normStride, totalVertices, normScale } = resolveBufferLayout(input);
  const startVertex = Math.max(0, input.startVertex ?? 0);
  const endVertex = Math.min(totalVertices, input.endVertex ?? totalVertices);
  const count = Math.max(0, endVertex - startVertex);
  const sky = new Float32Array(count * 4);
  const lamp = new Float32Array(count * 3);
  if (count === 0) return { sky, lamp };

  const context = input.context ?? prepareInteriorBake(input);
  const step = Math.max(1, Math.floor(batchVertices));
  let sliceStart = now();
  for (let v = startVertex; v < endVertex; v += step) {
    const batchEnd = Math.min(endVertex, v + step);
    bakeInteriorLightRange(context, posArray, normArray, {
      posStride,
      normStride,
      normScale,
      startVertex: v,
      endVertex: batchEnd,
      sky,
      lamp,
      outOffset: v - startVertex,
    });
    if (batchEnd < endVertex && now() - sliceStart >= budgetMs) {
      await yieldFrame();
      sliceStart = now();
    }
  }
  return { sky, lamp };
}
