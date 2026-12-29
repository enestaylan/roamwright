/**
 * Where a garment ends round the neck of whoever wears it, which every collar is sewn to.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { armShare } from './body-build.js';

const NEAR_EDGE = 0.006, // metres from the neck's line within which a point of the garment's edge is of it
  LOWEST = 1.34, // and the height it is above
  TAU = Math.PI * 2;

// The points of a garment's edge that lie on its neck's line, and the middle of them.
function edgeOf({ at, base, edge }, cut, fem) {
  const ring = [],
    middle = [0, 0, 0];
  for (let i = 0; i < edge.length; i++) {
    const [x, y, z] = [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]];
    if (!edge[i] || y < LOWEST || armShare(x, y, fem) > 0.5 || Math.abs(cut.neck(x, y, z)) > NEAR_EDGE) continue;
    ring.push(i);
    for (let k = 0; k < 3; k++) middle[k] += at[i * 3 + k];
  }
  return { ring, middle: middle.map(v => v / (ring.length || 1)) };
}

/**
 * How far from the front the neck's line of a garment that is open before begins, as it is worn.
 *
 * @param {{ at: Float64Array, base: Float64Array, edge: Uint8Array }} made The garment on its wearer (garment-fit.js).
 * @param {object} cut Its cut, with its `neck`.
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 * @returns {number} Radians to either side of the front: what `neckLine` takes as `open`.
 */
export function neckOpens(made, cut, fem) {
  const {
    ring,
    middle: [mx, , mz],
  } = edgeOf(made, cut, fem);
  return Math.min(1.2, ...ring.map(i => Math.abs(Math.atan2(made.at[i * 3] - mx, made.at[i * 3 + 2] - mz))));
}

/**
 * The line of a garment's neck as it is worn: at even angles from the front, where it runs and which way is out.
 *
 * @param {{ at: Float64Array, base: Float64Array, edge: Uint8Array }} made The garment on its wearer (garment-fit.js): its points, where each lies on
 *   the sculpted body, and which are at an edge.
 * @param {object} cut Its cut, whose `neck` says how far under its line a point is.
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 * @param {number} count How many places.
 * @param {number} open Radians left open to either side of the front.
 * @returns {{ at: number[], out: number[], base: number[], angle: number }[]} From the one side of the front round to the other.
 */
export function neckLine({ at, base, edge }, cut, fem, count, open = 0) {
  const {
    ring,
    middle: [mx, , mz],
  } = edgeOf({ at, base, edge }, cut, fem);
  if (ring.length < 6) return [];
  const placed = ring
      .map(i => ({
        angle: Math.atan2(at[i * 3] - mx, at[i * 3 + 2] - mz),
        far: Math.hypot(at[i * 3] - mx, at[i * 3 + 2] - mz),
        y: at[i * 3 + 1],
        base: [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]],
      }))
      .sort((a, b) => a.angle - b.angle),
    width = TAU / Math.max(14, Math.min(count, ring.length * 0.6)),
    out = [];
  for (let j = 0; j < count; j++) {
    const a = open ? lerp(open, TAU - open, j / (count - 1)) : (j / count) * TAU,
      sum = [0, 0, 0, 0, 0];
    let all = 0;
    for (const p of placed) {
      const off = Math.abs(((((p.angle - a) % TAU) + TAU * 1.5) % TAU) - Math.PI),
        w = Math.exp(-((off / width) ** 2)) + 1e-9;
      [p.far, p.y, ...p.base].forEach((v, k) => (sum[k] += v * w));
      all += w;
    }
    const [r, y, ...on] = sum.map(v => v / all),
      way = [Math.sin(a), 0, Math.cos(a)];
    out.push({ at: [mx + way[0] * r, y, mz + way[2] * r], out: way, base: on, angle: a });
  }
  return out;
}
