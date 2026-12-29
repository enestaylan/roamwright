/**
 * Worker-safe instance placement planner: samples `(x, z)` points over a ground sampler and fills compact column-major
 * 4×4 transform buffers per variant bucket with zero Three.js dependency or per-instance object allocation.
 *
 * ```js
 * const { squares, total } = planTreeGrove({ ground: groundAt, random: mulberry32(7), rx: 40, rz: 30, count: 60 });
 * ```
 *
 * @level matter
 * @need a wood, or stones and bushes strewn over the ground, planned on a worker
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

const DEFAULT_SPREAD_METRES = 40;
const MATRIX_STRIDE = 16;

/**
 * Samples candidate `(x, z)` placements across `attempts` iterations, distributes accepted points round-robin into
 * `buckets` variant pools (`i % buckets`), grounds each at `groundAt(x, z) - sink`, applies a random Y-axis yaw and
 * uniform scale `scaleRange[0] + random() * scaleRange[1]`, and writes column-major 4×4 transform matrices into compact
 * `Float32Array` buffers ready for `THREE.InstancedMesh` or structured transfer from a worker.
 *
 * @param {object} [options] - Placement parameters.
 * @param {number} [options.attempts=90] - Number of candidate samples to draw.
 * @param {number} [options.maxPerBucket=32] - Maximum accepted instances per bucket.
 * @param {number} [options.buckets=1] - Number of variant buckets (round-robin by attempt index `i % buckets`).
 * @param {(attempt: number) => [number, number] | null | undefined} [options.sample] - Returns `[x, z]` in metres or a falsy value to reject the candidate. Defaults to uniform random points in a 40 m square.
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y` in metres (defaults to flat `0`).
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)` (defaults to `mulberry32(1)`).
 * @param {[number, number]} [options.scaleRange=[1, 0]] - Uniform scale `[minScale, scaleSpan]`: each instance receives `scaleRange[0] + random() * scaleRange[1]`.
 * @param {number} [options.sink=0] - Vertical sink below `groundAt(x, z)` in metres so trunks and roots seat cleanly on slopes.
 * @param {boolean} [options.stopWhenFull=false] - When `true`, stops sampling once every bucket reaches `maxPerBucket`. Leave `false` when callers rely on a fixed `attempts` draw count against a shared PRNG.
 * @returns {{ buckets: Array<{ count: number, matrices: Float32Array }>, total: number }} Per-bucket counts and tightly sized 4×4 transform buffers, plus total placed count.
 */
export function planScatterInstances({
  attempts = 90,
  maxPerBucket = 32,
  buckets = 1,
  sample,
  groundAt = () => 0,
  random = mulberry32(1),
  scaleRange = [1, 0],
  sink = 0,
  stopWhenFull = false,
} = {}) {
  if (!Number.isInteger(buckets) || buckets < 1) throw new RangeError('buckets must be a positive integer');
  if (!Number.isInteger(maxPerBucket) || maxPerBucket < 0) throw new RangeError('maxPerBucket must be a non-negative integer');
  if (!Number.isInteger(attempts) || attempts < 0) throw new RangeError('attempts must be a non-negative integer');

  const samplePoint = sample ?? (() => [(random() - 0.5) * DEFAULT_SPREAD_METRES, (random() - 0.5) * DEFAULT_SPREAD_METRES]);
  const buffers = Array.from({ length: buckets }, () => new Float32Array(maxPerBucket * MATRIX_STRIDE));
  const counts = new Int32Array(buckets);
  const maxTotal = buckets * maxPerBucket;
  const minScale = scaleRange[0];
  const scaleSpan = scaleRange[1];
  let total = 0;

  for (let i = 0; i < attempts; i++) {
    if (stopWhenFull && total >= maxTotal) break;
    const point = samplePoint(i);
    if (!point) continue;
    const bucketIndex = i % buckets;
    const count = counts[bucketIndex];
    if (count >= maxPerBucket) continue;

    const tx = point[0];
    const tz = point[1];
    const ty = groundAt(tx, tz) - sink;
    const yaw = random() * TAU;
    const scale = minScale + random() * scaleSpan;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    const matrices = buffers[bucketIndex];
    const offset = count * MATRIX_STRIDE;
    matrices[offset] = cos * scale;
    matrices[offset + 1] = 0;
    matrices[offset + 2] = -sin * scale;
    matrices[offset + 3] = 0;
    matrices[offset + 4] = 0;
    matrices[offset + 5] = scale;
    matrices[offset + 6] = 0;
    matrices[offset + 7] = 0;
    matrices[offset + 8] = sin * scale;
    matrices[offset + 9] = 0;
    matrices[offset + 10] = cos * scale;
    matrices[offset + 11] = 0;
    matrices[offset + 12] = tx;
    matrices[offset + 13] = ty;
    matrices[offset + 14] = tz;
    matrices[offset + 15] = 1;

    counts[bucketIndex] = count + 1;
    total++;
  }

  return {
    buckets: buffers.map((buffer, index) => {
      const count = counts[index];
      return {
        count,
        matrices: count === maxPerBucket ? buffer : buffer.slice(0, count * MATRIX_STRIDE),
      };
    }),
    total,
  };
}

/**
 * Default grid tiling, LOD transition, scale, lean, tint and trunk collider settings for
 * {@link planTreeGrove} and `scatterTreeGrove`.
 */
export const TREE_GROVE = Object.freeze({
  /** Grid square edge length in metres used to batch neighbouring trees into one LOD stand. */
  squareSize: 80,
  /** Distance in metres at which each tiled stand switches from near to far geometry. */
  nearDistance: 340,
  /** Vertical sink below the sampled ground surface in metres. */
  sink: 0.15,
  /** Uniform tree scale `[minScale, scaleSpan]`. */
  scaleRange: Object.freeze([0.8, 0.55]),
  /** Maximum trunk pitch lean span in radians (`[-leanSpan/2, +leanSpan/2]`). */
  leanSpan: 0.06,
  /** Greyscale tint multiplier `[minShade, shadeSpan]`. */
  shadeRange: Object.freeze([0.82, 0.3]),
  /** Trunk circle-collider radius per unit scale in metres. */
  colliderRadius: 0.6,
  /** Default number of tree variants built when no prebuilt models are supplied. */
  variants: 3,
});

/**
 * Plan a wood or grove of trees over a rectangle `[x - rx, x + rx] × [z - rz, z + rz]` in a local
 * frame anchored at `origin`, skipping points where `clear(px, pz)` is truthy, binning accepted
 * trees into `squareSize`-metre tiles and recording circle trunk colliders. Worker-safe.
 *
 * @param {object} [options]
 * @param {{ x: number, z: number }} [options.origin={ x: 0, z: 0 }] - Local frame world origin in metres.
 * @param {(x: number, z: number) => number} [options.ground] - Local ground elevation sampler `(px, pz) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Grove centre local X in metres.
 * @param {number} [options.z=0] - Grove centre local Z in metres.
 * @param {number} [options.rx=40] - Grove half-width along X in metres.
 * @param {number} [options.rz=40] - Grove half-depth along Z in metres.
 * @param {number} [options.count=40] - Candidate tree positions to sample.
 * @param {(px: number, pz: number) => boolean} [options.clear] - Exclusion predicate in local coordinates.
 * @param {number} [options.squareSize=TREE_GROVE.squareSize] - Tile square edge length in metres.
 * @param {number} [options.sink=TREE_GROVE.sink] - Vertical sink below `ground(px, pz)` in metres.
 * @param {readonly [number, number]} [options.scaleRange=TREE_GROVE.scaleRange] - Scale `[min, span]`.
 * @param {number} [options.leanSpan=TREE_GROVE.leanSpan] - Trunk lean span in radians.
 * @param {readonly [number, number]} [options.shadeRange=TREE_GROVE.shadeRange] - Greyscale shade `[min, span]`.
 * @param {number} [options.colliderRadius=TREE_GROVE.colliderRadius] - Trunk collider radius per unit scale in metres.
 * @returns {{
 *   squares: Array<{ key: number, mid: [number, number, number], trees: Array<[number, number, number, number, number, number, number]> }>,
 *   solids: Array<{ x: number, z: number, r: number }>,
 *   total: number,
 * }}
 */
export function planTreeGrove({
  origin = { x: 0, z: 0 },
  ground = () => 0,
  random = mulberry32(1),
  x = 0,
  z = 0,
  rx = 40,
  rz = 40,
  count = 40,
  clear = () => false,
  squareSize = TREE_GROVE.squareSize,
  sink = TREE_GROVE.sink,
  scaleRange = TREE_GROVE.scaleRange,
  leanSpan = TREE_GROVE.leanSpan,
  shadeRange = TREE_GROVE.shadeRange,
  colliderRadius = TREE_GROVE.colliderRadius,
} = {}) {
  const buckets = new Map();
  const solids = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const px = x + (random() * 2 - 1) * rx;
    const pz = z + (random() * 2 - 1) * rz;
    if (clear(px, pz)) continue;
    const size = scaleRange[0] + random() * scaleRange[1];
    const key = Math.floor(px / squareSize) * 1e4 + Math.floor(pz / squareSize);
    let trees = buckets.get(key);
    if (!trees) {
      trees = [];
      buckets.set(key, trees);
    }
    const wx = origin.x + px;
    const wz = origin.z + pz;
    trees.push([
      wx,
      ground(px, pz) - sink,
      wz,
      size,
      random() * TAU,
      (random() - 0.5) * leanSpan,
      shadeRange[0] + random() * shadeRange[1],
    ]);
    solids.push({ x: wx, z: wz, r: colliderRadius * size });
    total++;
  }
  const squares = [];
  for (const [key, trees] of buckets) {
    const mid = trees.reduce((m, t) => [m[0] + t[0] / trees.length, m[1] + t[1] / trees.length, m[2] + t[2] / trees.length], [0, 0, 0]);
    squares.push({ key, mid, trees });
  }
  return { squares, solids, total };
}
