/**
 * The lines a face's mesh follows (head-mesh.js): the edge of each lid, the fold over it, the wing of the nose and where the lips roll in.
 *
 * @level part
 * @module
 */

import { bell, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { EYE, SEAM, WING } from './head-form.js';

/**
 * A smooth line through points, at a share of its length by the first number.
 *
 * @param {number} x The first number.
 * @returns {number} The second there.
 */
function along(points, x) {
  let i = 1;
  while (i < points.length - 1 && x > points[i][0]) i++;
  const [a, b] = [points[i - 1], points[i]],
    before = points[i - 2] ?? a,
    after = points[i + 1] ?? b,
    span = b[0] - a[0],
    t = clamp((x - a[0]) / span, 0, 1),
    ma = i > 1 ? (b[1] - before[1]) / (b[0] - before[0]) : (b[1] - a[1]) / span,
    mb = i < points.length - 1 ? (after[1] - a[1]) / (after[0] - a[0]) : (b[1] - a[1]) / span,
    t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * span * ma + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * span * mb;
}

/**
 * The edge of a lid at a share t from the inner corner to the outer: `up` 1 the upper, -1 the lower; `r` from the ball's middle.
 *
 * @param {number} [open=1] How far the eye is open.
 * @returns {number[]} The point, millimetres.
 */
function lidEdge(t, up, r = EYE.lid, open = 1) {
  const [cx, cy, cz] = EYE.at,
    x = lerp(EYE.inner[0], EYE.outer[0], t),
    skew = up > 0 ? Math.pow(t, 0.86) : Math.pow(t, 1.22), // the upper lid is highest toward the nose, the lower lowest away from it
    arch = Math.pow(4 * skew * (1 - skew), up > 0 ? 0.9 : 0.98),
    base = lerp(EYE.inner[1], EYE.outer[1], t),
    peak = up > 0 ? EYE.up - base : -EYE.low - base,
    y = base + peak * arch * open,
    over = r * r - (x - cx) ** 2 - (y - cy) ** 2,
    corner = lerp(EYE.inner[2], EYE.outer[2], t) - cz + (r - EYE.lid),
    ball = over > 0 ? Math.sqrt(over) : 0,
    k = 3,
    h = clamp(0.5 + (ball - corner) / (2 * k), 0, 1);
  return [x, y, cz + lerp(corner, ball, h) + k * h * (1 - h)];
}

// How far a place across and up lies from a line of such places.
function fromLine(line, x, y) {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = [line[i][0] - ax, line[i][1] - ay],
      t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - bx * t, y - ay - by * t));
  }
  return least;
}

/**
 * How far the skin at a point of the head is drawn in or out by the folds about the eye, the nose and the mouth.
 *
 * @param {number} x Across, from the middle, millimetres. @param {number} y Up. @param {number} z Forward.
 * @returns {number} Millimetres, outward.
 */
function folds(x, y, z) {
  // under the ear's bowl the head gives way to it (ear-form.js)
  if (x > 50 && z < 20) return -17 * bell(Math.hypot((y + 14) / 14, (z + 9) / 9.5), 1);
  if (z < 55) return 0;
  let out = 0;
  const t = (x - EYE.inner[0]) / (EYE.outer[0] - EYE.inner[0]);
  if (t > -0.25 && t < 1.35 && y < 24 && y > -20) {
    const q = clamp(t, 0.001, 0.999),
      ends = sstep(-0.12, 0.2, t) * sstep(1.3, 0.9, t),
      up = y - lidEdge(q, 1)[1] + 9 * Math.max(0, t - 1),
      low = lidEdge(q, -1)[1] - y,
      fold = EYE.crease * (0.72 + 0.28 * Math.sin(Math.PI * q));
    out += ends * (-0.7 * bell(up - fold, 0.7) + 0.5 * bell(up - fold - 1.9, 1.4));
    out -= 0.12 * ends * bell(low - 5.6, 1.2) * sstep(1.1, 0.6, t);
  }
  if (z > 80 && x > 11 && x < 26 && y < -27 && y > -52)
    out -= 1.3 * bell(fromLine(WING, x, y), 1.5) * sstep(-52, -45, y) * sstep(-28, -35, y);
  // the lips roll in to where they meet
  const mouth = SEAM[SEAM.length - 1][0];
  if (z > 78 && x < mouth + 3 && y < -56 && y > -84) {
    const d = y - along(SEAM, Math.min(x, mouth)),
      wide = d > 0 ? 1.7 : 2.1;
    out -= 2.6 * bell(d, wide) * sstep(mouth + 3, mouth - 7, x);
  }
  return out;
}

export { along, folds, lidEdge };
