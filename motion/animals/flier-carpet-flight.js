/**
 * Flowing ground-carpet swarm motion: hundreds of small creatures pouring along a heading in a tapered carpet over arbitrary
 * terrain, weaving laterally, climbing over one another in the thick of the tide, optionally trailing and milling behind a
 * moving lead, and bucketing each creature into its distance level of detail and stride moment.
 * Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const flood = createCarpetFlight({ count: 300, length: 30, width: 4 });
 * ```
 *
 * @level place
 * @need a flood of rats or locusts that pours along the ground
 * @module
 */

import { createHash } from '../../math/numbers/random.js';

const DEFAULT_HASH = createHash(0),
  AT_ORIGIN = { x: 0, y: 0, z: 0 };

/**
 * Default carpet swarm dimensions and motion parameters (metres and seconds).
 */
export const CARPET_DEFAULTS = Object.freeze({
  length: 22,
  width: 13,
  behind: 0.3,
  pace: [1.6, 1.8],
  mill: 0.35,
  swerve: 0.25,
  climbing: 0.22,
  climb: 0.05,
});

/**
 * Builds a zero-allocation carpet-flow placer for `count` creatures distributed across distance LOD levels and stride moments.
 *
 * @param {object} options
 * @param {number} options.count Total creature instances in the carpet.
 * @param {number} [options.spread=1] Scales carpet length, width, and internal running pace.
 * @param {number} [options.size=1] Uniform creature scale applied to each instance matrix.
 * @param {number} [options.stride=1] Metres covered per full stride cycle at unit scale.
 * @param {number} [options.moments=1] Number of baked stride frames per LOD level.
 * @param {number[]} [options.reach=[0]] Distance thresholds in metres where each LOD level starts.
 * @param {number} [options.length=22] Base carpet length along its heading in metres.
 * @param {number} [options.width=13] Base carpet width across its heading in metres.
 * @param {number} [options.behind=0.3] Share of carpet length that the carpet centre trails behind a lead.
 * @param {[number, number]} [options.pace=[1.6, 1.8]] Base and random extra speed through the carpet in metres per second.
 * @param {number} [options.mill=0.35] Share of running pace retained when the lead stands still.
 * @param {number} [options.swerve=0.25] Lateral weave amplitude in metres.
 * @param {number} [options.climbing=0.22] Share of creatures climbing over others in the dense core.
 * @param {number} [options.climb=0.05] Vertical lift of climbing creatures in metres.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] Deterministic `[0, 1)` 2D hash function.
 * @returns {{ place: (t: number, x0: number, z0: number, yaw: number, ground: (x: number, z: number) => number, eyeX: number, eyeZ: number, matrices: Float32Array[][], counts: Int32Array[], speed?: number | null, base?: { x: number, y: number, z: number }) => void }}
 *   `place` writes each creature's matrix counted from `base`, where the meshes stand.
 */
export function createCarpetFlight({
  count,
  spread = 1,
  size = 1,
  stride = 1,
  moments = 1,
  reach = [0],
  length = CARPET_DEFAULTS.length,
  width = CARPET_DEFAULTS.width,
  behind = CARPET_DEFAULTS.behind,
  pace = CARPET_DEFAULTS.pace,
  mill = CARPET_DEFAULTS.mill,
  swerve = CARPET_DEFAULTS.swerve,
  climbing = CARPET_DEFAULTS.climbing,
  climb = CARPET_DEFAULTS.climb,
  hash = DEFAULT_HASH,
}) {
  const reachSq = Float32Array.from(reach, r => r * r),
    levelCount = reachSq.length,
    carpetLength = length * spread,
    carpetWidth = width * spread,
    paceBase = pace[0],
    paceRange = pace[1];

  function place(t, x0, z0, yaw, ground, eyeX, eyeZ, matrices, counts, speed = null, base = AT_ORIGIN) {
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      led = speed !== null,
      cx = led ? x0 - fx * carpetLength * behind : x0,
      cz = led ? z0 - fz * carpetLength * behind : z0,
      keep = led ? Math.min(1, mill + speed / 4) : 1;

    for (let l = 0; l < levelCount; l++) {
      const row = counts[l];
      for (let k = 0; k < moments; k++) row[k] = 0;
    }

    for (let i = 0; i < count; i++) {
      const paceI = (paceBase + paceRange * hash(i, 3, 931)) * spread * keep,
        runs = (((hash(i, 1, 932) * carpetLength + t * paceI) % carpetLength) + carpetLength) % carpetLength,
        along = runs - carpetLength / 2,
        thin = 1 - Math.abs(along) / (carpetLength / 2),
        weave = t * (1.1 + hash(i, 6, 936)) + i,
        across = (hash(i, 2, 933) - 0.5) * carpetWidth * (0.25 + 0.75 * Math.sqrt(thin)) + Math.sin(weave) * swerve,
        x = cx + fx * along + fz * across,
        z = cz + fz * along - fx * across,
        grow = (0.85 + 0.35 * hash(i, 4, 934)) * Math.min(1, thin * 6),
        over = hash(i, 5, 935) < climbing ? climb * Math.min(1, thin * 2) : 0,
        ahead = (led ? speed : 0) + paceI,
        swerveAngle = Math.atan2(swerve * (1.1 + hash(i, 6, 936)) * Math.cos(weave), Math.max(0.5, ahead)),
        strideLen = stride * size * grow || 1,
        moment = Math.floor(((((hash(i, 7, 937) + (t * ahead) / strideLen) % 1) + 1) % 1) * moments) % moments,
        dx = x - eyeX,
        dz = z - eyeZ,
        squared = dx * dx + dz * dz;

      let level = 0;
      while (level + 1 < levelCount && squared >= reachSq[level + 1]) level++;

      const idx = counts[level][moment]++,
        matrix = matrices[level][moment],
        offset = idx * 16,
        scale = size * grow,
        half = (yaw + swerveAngle) * 0.5,
        qy = Math.sin(half),
        cosHalf = Math.cos(half),
        y2 = qy + qy,
        yy = qy * y2,
        wy = cosHalf * y2,
        // Match Three.js Matrix4.compose(pos, quat, scale) pure-Y rotation signed zero so Float32 bytes stay bit-identical.
        yz = qy * 0 - cosHalf * 0;
      matrix[offset] = (1 - yy) * scale;
      matrix[offset + 1] = 0;
      matrix[offset + 2] = (0 - wy) * scale;
      matrix[offset + 3] = 0;
      matrix[offset + 4] = yz * scale;
      matrix[offset + 5] = scale;
      matrix[offset + 6] = 0;
      matrix[offset + 7] = 0;
      matrix[offset + 8] = wy * scale;
      matrix[offset + 9] = yz * scale;
      matrix[offset + 10] = (1 - yy) * scale;
      matrix[offset + 11] = 0;
      matrix[offset + 12] = x - base.x;
      matrix[offset + 13] = ground(x, z) + over - base.y;
      matrix[offset + 14] = z - base.z;
      matrix[offset + 15] = 1;
    }
  }

  return { place };
}
