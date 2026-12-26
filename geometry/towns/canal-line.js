/**
 * A canal as a line through a town: a place along it, and the strip a town plan keeps free for it.
 *
 * ```js
 * import { canalSampleAt } from 'roamwright/geometry/towns/canal-line.js';
 *
 * const canal = [[0, 0], [60, 0], [90, 40]], // prettier-ignore
 *   { u, v, ang } = canalSampleAt(canal, 70); // 70 m from its beginning
 * ```
 *
 * @level part
 * @need a place along a canal, and which way it runs there
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { canalHalfWidth } from './canal-plan.js';

/**
 * A line of points cut into its straight pieces.
 *
 * @param {number[][]} pts The points, [x, z] in metres.
 * @returns {{ total: number, segs: object[] }} The whole length, and each piece with its ends, its length, its way and how far along it begins.
 */
export function polylineSegments(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i],
      b = pts[i + 1],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const du = (b[0] - a[0]) / len,
      dv = (b[1] - a[1]) / len;
    segs.push({ a, b, len, du, dv, ang: Math.atan2(dv, du), s0: total, s1: total + len });
    total += len;
  }
  return { total, segs };
}

/**
 * Samples a canal polyline at chainage `s` (metres from the start), returning position, unit tangent,
 * left normal `(-dv, du)` and frame angle `atan2(dv, du)`.
 * @param {Array<[number, number]>} pts - Polyline vertices `[u, v]` in metres.
 * @param {number} s - Distance along the polyline in metres.
 * @returns {{ u: number, v: number, du: number, dv: number, nu: number, nv: number, ang: number, s: number }}
 */
export function canalSampleAt(pts, s) {
  const { total, segs } = polylineSegments(pts);
  if (!segs.length) {
    const [u = 0, v = 0] = pts[0] ?? [];
    return { u, v, du: 1, dv: 0, nu: 0, nv: 1, ang: 0, s: 0 };
  }
  const clamped = clamp(s, 0, total);
  let seg = segs[segs.length - 1];
  for (let i = 0; i < segs.length; i++) {
    if (clamped <= segs[i].s1 + 1e-9) {
      seg = segs[i];
      break;
    }
  }
  const t = clamp(clamped - seg.s0, 0, seg.len);
  return { u: seg.a[0] + seg.du * t, v: seg.a[1] + seg.dv * t, du: seg.du, dv: seg.dv, nu: -seg.dv, nv: seg.du, ang: seg.ang, s: clamped };
}

/**
 * Extracts exclusion corridors `{ pts, halfWidth }` for `town-plan.js` `keepCanals`.
 * @param {Array<{ pts: Array<[number, number]>, width?: number, wallWidth?: number, towpath?: number, margin?: number }>} canals
 * @returns {Array<{ pts: Array<[number, number]>, halfWidth: number }>}
 */
export function canalFootprints(canals) {
  return (canals ?? []).map(c => ({ pts: c.pts, halfWidth: canalHalfWidth(c) }));
}
