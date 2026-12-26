/**
 * Precomputes 8-azimuth terrain horizon elevation angles (by default out to 740 m) for km-scale low-sun mountain shadows.
 * Pure math/geometry helper safe to run inside Web Workers with zero Three.js dependencies.
 *
 * ```js
 * const stride = 65,
 *   angles = bakeHorizonAngles(new Float32Array(stride * stride), stride, stride, 8);
 * ```
 *
 * @level matter
 * @need hills that throw their shadow over a wide land when the sun is low
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

const MAX_HORIZON_RAD = Math.PI * 0.45;
const AZIMUTH_DIRS = Array.from({ length: 8 }, (_, k) => {
  const angle = (k * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
});

/**
 * Sample distances for {@link bakeHorizonAngles}: `count` distances growing evenly by ratio from four grid spacings out to
 * `reach`, so that a finer grid looks at nearer ground first and every grid sees as far.
 *
 * @param {number} spacing Metres between grid samples.
 * @param {object} [options]
 * @param {number} [options.reach=740] The farthest distance looked along, in metres.
 * @param {number} [options.count=15] How many distances.
 * @returns {number[]} Distances in metres, nearest first, rounded to a tenth of a metre.
 */
export function horizonSteps(spacing, { reach = 740, count = 15 } = {}) {
  const first = Math.min(4 * spacing, reach),
    ratio = count > 1 ? (reach / first) ** (1 / (count - 1)) : 1;
  return Array.from({ length: count }, (_, i) => Math.round(first * ratio ** i * 10) / 10);
}

/**
 * Bakes 8-azimuth horizon elevation angles on a heightfield grid into a compact `Uint8Array(stride * rows * 8)`.
 * Channels 3 and 7 (`.w` of `aHorizon0` and `aHorizon1`) are stored inverted (`255 - byte`) so any secondary
 * mesh lacking those attributes receives WebGL's default `(0, 0, 0, 1)`, decoding to `0` (`0 rad` flat horizon).
 *
 * @param {Float32Array} heights Row-major heightfield (`stride * rows`).
 * @param {number} stride Columns per row.
 * @param {number} rows Number of rows.
 * @param {number} spacing Metres between grid samples.
 * @param {object} [options]
 * @param {number[]} [options.steps] Sample distances in metres along each azimuth; by default {@link horizonSteps} of the spacing.
 * @param {number} [options.coarse=2] Coarse grid stride (`1` full grid, `2` half-grid bilinearly upsampled for fast worker bakes).
 * @returns {Uint8Array} Packed 8-byte-per-vertex horizon buffer.
 */
export function bakeHorizonAngles(heights, stride, rows, spacing, { steps = horizonSteps(spacing), coarse = 2 } = {}) {
  const stepStride = Math.max(1, coarse | 0),
    coarseColumns = Math.floor((stride - 1) / stepStride) + 1,
    coarseRows = Math.floor((rows - 1) / stepStride) + 1,
    invSpacing = 1 / spacing,
    maxCol = stride - 1,
    maxRow = rows - 1,
    stepCount = steps.length,
    gridSteps = new Float32Array(stepCount),
    invDists = new Float32Array(stepCount);

  for (let s = 0; s < stepCount; s++) {
    gridSteps[s] = steps[s] * invSpacing;
    invDists[s] = 1 / Math.max(steps[s], 0.5);
  }

  const coarseAngles = new Float32Array(coarseColumns * coarseRows * 8);

  for (let cj = 0; cj < coarseRows; cj++) {
    const j = Math.min(cj * stepStride, maxRow),
      rowOffset = j * stride;
    for (let ci = 0; ci < coarseColumns; ci++) {
      const i = Math.min(ci * stepStride, maxCol),
        height = heights[rowOffset + i],
        dst = (cj * coarseColumns + ci) * 8;
      for (let dirIdx = 0; dirIdx < 8; dirIdx++) {
        const dx = AZIMUTH_DIRS[dirIdx][0],
          dz = AZIMUTH_DIRS[dirIdx][1];
        let maxRise = 0;
        for (let step = 0; step < stepCount; step++) {
          const gDist = gridSteps[step],
            fx = i + dx * gDist,
            fz = j + dz * gDist;
          if (fx < 0 || fx > maxCol || fz < 0 || fz > maxRow) break;
          const ix = fx | 0,
            iz = fz | 0,
            ix1 = ix < maxCol ? ix + 1 : ix,
            iz1 = iz < maxRow ? iz + 1 : iz,
            tx = fx - ix,
            tz = fz - iz,
            r0 = iz * stride,
            r1 = iz1 * stride,
            h00 = heights[r0 + ix],
            h10 = heights[r0 + ix1],
            h01 = heights[r1 + ix],
            h11 = heights[r1 + ix1],
            hSample = (h00 + (h10 - h00) * tx) * (1 - tz) + (h01 + (h11 - h01) * tx) * tz,
            rise = (hSample - height) * invDists[step];
          if (rise > maxRise) maxRise = rise;
        }
        coarseAngles[dst + dirIdx] = maxRise > 0 ? clamp(Math.atan(maxRise) / MAX_HORIZON_RAD, 0, 1) : 0;
      }
    }
  }

  const out = new Uint8Array(stride * rows * 8);
  const maxCi = coarseColumns - 1,
    maxCj = coarseRows - 1;

  for (let j = 0; j < rows; j++) {
    const fy = j / stepStride,
      cj0 = Math.min(fy | 0, maxCj),
      cj1 = Math.min(cj0 + 1, maxCj),
      ty = clamp(fy - cj0, 0, 1);
    for (let i = 0; i < stride; i++) {
      const fx = i / stepStride,
        ci0 = Math.min(fx | 0, maxCi),
        ci1 = Math.min(ci0 + 1, maxCi),
        tx = clamp(fx - ci0, 0, 1),
        k00 = (cj0 * coarseColumns + ci0) * 8,
        k10 = (cj0 * coarseColumns + ci1) * 8,
        k01 = (cj1 * coarseColumns + ci0) * 8,
        k11 = (cj1 * coarseColumns + ci1) * 8,
        dst = (j * stride + i) * 8;
      for (let d = 0; d < 8; d++) {
        const v0 = coarseAngles[k00 + d] + (coarseAngles[k10 + d] - coarseAngles[k00 + d]) * tx,
          v1 = coarseAngles[k01 + d] + (coarseAngles[k11 + d] - coarseAngles[k01 + d]) * tx,
          byte = Math.round(clamp(v0 + (v1 - v0) * ty, 0, 1) * 255);
        out[dst + d] = d === 3 || d === 7 ? 255 - byte : byte;
      }
    }
  }

  return out;
}

/** Vertex shader declarations for decoding 8-azimuth horizon shadows into `vHorizonSun`. */
export const HORIZON_SUN_VERTEX_PARS = `/* glsl */
  attribute vec4 aHorizon0, aHorizon1;
  uniform vec4 uHorizonLight;
  varying float vHorizonSun;
  float sampleHorizonSector(int idx, vec4 h0, vec4 h1) {
    if (idx == 0) return h0.x;
    if (idx == 1) return h0.y;
    if (idx == 2) return h0.z;
    if (idx == 3) return 1.0 - h0.w;
    if (idx == 4) return h1.x;
    if (idx == 5) return h1.y;
    if (idx == 6) return h1.z;
    return 1.0 - h1.w;
  }
  float computeHorizonSun(vec4 h0, vec4 h1, vec4 light) {
    if (light.w <= 0.001) return 1.0;
    float az = atan(light.z, light.x);
    float sector = mod(az * 1.27323954 + 8.0, 8.0);
    int s0 = int(floor(sector));
    int s1 = (s0 + 1) % 8;
    float frac = sector - float(s0);
    float horizonElev = mix(sampleHorizonSector(s0, h0, h1), sampleHorizonSector(s1, h0, h1), frac) * ${MAX_HORIZON_RAD.toFixed(5)};
    float sunElev = asin(clamp(light.y, -1.0, 1.0));
    float vis = smoothstep(horizonElev - 0.022, horizonElev + 0.026, sunElev);
    return mix(1.0, vis, light.w);
  }
`;

/**
 * The statement a vertex shader needs to work out how much of the sun the hills leave a point; the ground's geometry carries the
 * angles.
 */
export const HORIZON_SUN_VERTEX = `/* glsl */
  vHorizonSun = computeHorizonSun(aHorizon0, aHorizon1, uHorizonLight);
`;

/** What a fragment shader declares to read it: `vHorizonSun`, 0 in a hill's shadow to 1. */
export const HORIZON_SUN_FRAGMENT_PARS = `/* glsl */
  varying float vHorizonSun;
`;
