/**
 * Build river ribbons from a centreline, a water level and a sampled bed.
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp, sstep } from '../math/scalar.js';

const DEEP = 8, // the depth the shader takes for water that knows no bed
  FAR = 99, // how far from a spring's eye water is that has none
  DEFAULT_STREAM_MURK = 4, // default multiplier by which a stream hides its bed sooner than open water
  ACROSS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], // where a cross-section's vertices lie, as shares of its half width
  DEFAULT_SPRING = Object.freeze({ grows: 3, rill: 0.2, pool: 0.1, eye: 0.43, size: 0.31, tip: 0.35, fade: 0.2 }); // lengths in stream widths, widths as shares of the half width
// The share of its half width a ribbon has `run` metres from its spring.
function headShare(run, width, grows, spring) {
  const rill = lerp(spring.rill, 1, sstep(0, grows, run)),
    pool = spring.pool * Math.exp(-(((run - springEye(width, spring)) / (spring.size * width)) ** 2));
  return (rill + pool) * Math.sqrt(clamp(run / (spring.tip * width), 0, 1));
}
// Past the first ground that stands out of the water there is none, whatever lies beyond (the land may fall away again behind
// a bank): walks the cross-section that starts at vertex `first` from its middle to each side, and takes the water away after
// the first bank.
const MIDDLE = ACROSS.indexOf(0),
  DRY = -1;
function shutBeyondBanks(bank, first) {
  for (const step of [-1, 1]) {
    let dry = false;
    for (let crossIndex = MIDDLE + step; crossIndex >= 0 && crossIndex < ACROSS.length; crossIndex += step) {
      const depth = (first + crossIndex) * 4;
      if (dry) bank[depth] = Math.min(bank[depth], DRY);
      else dry = bank[depth] < 0;
    }
  }
}
/**
 * Build an indexed ribbon from spring to mouth. The ribbon starts at a point
 * and widens downstream. When terrain is supplied, the water shader clips the
 * ribbon at the first raised bank on each side of a cross-section.
 * @param {[number, number][]} points - At least two downstream-ordered [x, z] points in metres.
 * @param {number} width - Full stream width in metres once the channel has widened.
 * @param {(t: number) => number} surface - Water elevation in metres at `t = i / (pts.length - 1)`.
 *   Samples are spaced by point index. Unevenly spaced points get equal increments in t.
 * @param {ArrayLike<number>} bed - One bed elevation per point. The local drop drives the flow shader.
 * @param {{ground: (x: number, z: number) => number, reach: number, grows?: number} | null} [banks] -
 *   Terrain elevation sampler, extra reach on each bank in metres and optional downstream widening distance.
 * @param {((x: number, z: number) => number) | null} [fadeAt] - Visible share (0–1) along the centreline,
 *   useful where the stream meets a lake.
 * @param {{murk?:number,spring?:Partial<typeof DEFAULT_SPRING>,gradeSpan?:number}} [options] - Optical depth multiplier, spring shape
 *   and optional fixed sampling span for beds calibrated to a particular spacing. Otherwise slope uses the surveyed horizontal distance.
 * @returns An owned BufferGeometry with position, flow, current and bank attributes for the stream material.
 * @example
 * ```js
 * import { streamGeometry } from 'roamwright/geometry/stream.js';
 *
 * const channel = [[0, 0], [1, 8], [3, 16]];
 * const water = streamGeometry(channel, 4, t => 3 - t, [2.4, 1.8, 1.2]);
 * // Pass water to a mesh using the stream material, then dispose it on removal.
 * water.dispose();
 * ```
 */
export function streamGeometry(points, width, surface, bed, banks = null, fadeAt = null, options = {}) {
  const murk = options.murk ?? DEFAULT_STREAM_MURK,
    spring = options.spring ? { ...DEFAULT_SPRING, ...options.spring } : DEFAULT_SPRING,
    pointCount = points.length,
    across = ACROSS.length,
    positions = new Float32Array(pointCount * across * 3),
    flow = new Float32Array(pointCount * across * 3),
    current = new Float32Array(pointCount * across * 2),
    bank = new Float32Array(pointCount * across * 4),
    indices = [],
    reach = width * 0.5 + (banks ? banks.reach : 0),
    grows = banks?.grows ?? spring.grows * width;
  let run = 0;
  for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
    const previousPoint = points[Math.max(0, pointIndex - 1)],
      nextPoint = points[Math.min(pointCount - 1, pointIndex + 1)];
    let dx = nextPoint[0] - previousPoint[0],
      dz = nextPoint[1] - previousPoint[1];
    const tangentLength = Math.hypot(dx, dz) || 1;
    dx /= tangentLength;
    dz /= tangentLength;
    if (pointIndex > 0)
      run += Math.hypot(points[pointIndex][0] - points[pointIndex - 1][0], points[pointIndex][1] - points[pointIndex - 1][1]);
    const y = surface(pointIndex / (pointCount - 1)),
      above = Math.max(pointIndex - 3, 0),
      below = Math.min(pointIndex + 3, pointCount - 1),
      span = options.gradeSpan ?? Math.hypot(points[above][0] - points[below][0], points[above][1] - points[below][1]),
      grade = span > 0 ? sstep(0.015, 0.32, (bed[above] - bed[below]) / span) : 0,
      share = headShare(run, width, grows, spring),
      rising = sstep(0, spring.fade * width, run) * (fadeAt ? fadeAt(points[pointIndex][0], points[pointIndex][1]) : 1);
    for (let crossIndex = 0; crossIndex < across; crossIndex++) {
      const side = ACROSS[crossIndex],
        // a strip with no banks to shape it wanders a little in width
        wander = banks
          ? 1
          : 0.89 + 0.09 * Math.sin(run * 0.23 + Math.sign(side) * 1.2) + 0.025 * Math.sin(run * 0.87 - Math.sign(side) * 1.4),
        lateralOffset = side * reach * share * wander,
        x = points[pointIndex][0] - dz * lateralOffset,
        z = points[pointIndex][1] + dx * lateralOffset,
        vertexIndex = pointIndex * across + crossIndex;
      positions.set([x, y, z], vertexIndex * 3);
      flow.set([lateralOffset / (width * 0.5), run, grade], vertexIndex * 3);
      current.set([dx, dz], vertexIndex * 2);
      bank.set(
        [
          banks ? (y - banks.ground(x, z)) * murk : DEEP,
          rising * sstep(1, 0.75, Math.abs(side)),
          run - springEye(width, spring),
          lateralOffset,
        ],
        vertexIndex * 4,
      );
      if (pointIndex < pointCount - 1 && crossIndex < across - 1)
        indices.push(vertexIndex, vertexIndex + 1, vertexIndex + across, vertexIndex + 1, vertexIndex + across + 1, vertexIndex + across);
    }
    if (banks) shutBeyondBanks(bank, pointIndex * across);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aFlow', new THREE.BufferAttribute(flow, 3));
  geometry.setAttribute('aCurrent', new THREE.BufferAttribute(current, 2));
  geometry.setAttribute('aBank', new THREE.BufferAttribute(bank, 4));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Distance below a stream's spring head to the eye of its pool, in metres.
 *
 * @param {number} width Stream width at the head, in metres.
 * @param {Partial<typeof DEFAULT_SPRING>} [spring=DEFAULT_SPRING] Spring profile proportions; `eye` is the pool-eye offset as a multiple of `width`.
 * @returns {number} Offset downstream from the spring head, in metres.
 */
export const springEye = (width, spring = DEFAULT_SPRING) => (spring.eye ?? DEFAULT_SPRING.eye) * width;

export { DEEP, DEFAULT_SPRING, DEFAULT_STREAM_MURK, FAR };
