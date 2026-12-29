/**
 * Convex bodies cut by planes: how a stone parts along its joints and loses its corners. Pure arithmetic, worker-safe.
 *
 * ```js
 * const block = boxBody(0.5, 0, 0.6, 0.4);
 * const chipped = cutBody(block, [0.577, 0.577, 0.577], 0.6);
 * ```
 *
 * @level matter
 * @need a block of stone with broken corners, or split along a joint
 * @module
 */

/**
 * The part of a convex body on the near side of a plane, closed where the plane cut it.
 *
 * @param {Array<Array<number[]>>} faces - The body: each face a ring of points, anticlockwise from outside.
 * @param {number[]} n - The plane's unit normal, away from what is kept.
 * @param {number} d - The plane's distance along it: a point p is kept where n·p <= d.
 * @returns {Array<Array<number[]>>} The faces of what is left, the cut's own last where it met the body; the points are shared.
 */
export function cutBody(faces, n, d) {
  const kept = [],
    rim = [];
  for (const ring of faces) {
    const next = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length],
        da = n[0] * a[0] + n[1] * a[1] + n[2] * a[2] - d,
        db = n[0] * b[0] + n[1] * b[1] + n[2] * b[2] - d;
      if (da <= 0) next.push(a);
      if (da <= 0 !== db <= 0) {
        const t = da / (da - db),
          p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        next.push(p);
        rim.push(p);
      }
    }
    if (next.length > 2) kept.push(next);
  }
  if (rim.length < 3) return kept;
  // the points of the cut in turn round its middle, seen from outside
  const mid = [0, 1, 2].map(k => rim.reduce((sum, p) => sum + p[k], 0) / rim.length),
    side = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
    u = [n[1] * side[2] - n[2] * side[1], n[2] * side[0] - n[0] * side[2], n[0] * side[1] - n[1] * side[0]],
    v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]],
    turn = p => {
      const q = p.map((value, k) => value - mid[k]);
      return Math.atan2(q[0] * v[0] + q[1] * v[1] + q[2] * v[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]);
    };
  const ring = rim.map(p => [turn(p), p]).sort((a, b) => a[0] - b[0]);
  const cut = ring.filter(([a], i) => i === 0 || a - ring[i - 1][0] > 1e-7).map(([, p]) => p);
  if (cut.length > 2) kept.push(cut);
  return kept;
}

/**
 * A box as {@link cutBody} takes it, its middle at the origin.
 *
 * @param {number} halfX - Half its size along x; `halfZ` along z.
 * @param {number} low - Its underside's height.
 * @param {number} high - Its top's.
 * @param {number} halfZ
 * @returns {Array<Array<number[]>>} Its six faces.
 */
export function boxBody(halfX, low, high, halfZ) {
  const at = (x, y, z) => [x * halfX, y < 0 ? low : high, z * halfZ];
  return [
    [at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)],
    [at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)],
    [at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)],
    [at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)],
    [at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)],
    [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)],
  ];
}

/**
 * How far a body reaches along a direction.
 *
 * @param {Array<Array<number[]>>} faces - The body.
 * @param {number[]} n - The direction, a unit vector.
 * @returns {number} The distance from the origin of the furthest point, measured along it.
 */
export function bodyReach(faces, n) {
  let far = -Infinity;
  for (const ring of faces) for (const p of ring) far = Math.max(far, n[0] * p[0] + n[1] * p[1] + n[2] * p[2]);
  return far;
}

/**
 * A face's own direction times twice its area, by Newell: no single corner decides it, however thin the face.
 *
 * @param {Array<number[]>} ring - The face.
 * @returns {number[]}
 */
export function faceArea(ring) {
  const area = [0, 0, 0];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[(i + 1) % ring.length];
    area[0] += (p[1] - q[1]) * (p[2] + q[2]);
    area[1] += (p[2] - q[2]) * (p[0] + q[0]);
    area[2] += (p[0] - q[0]) * (p[1] + q[1]);
  }
  return area;
}

/**
 * A corner's name, the same for every face that meets there.
 *
 * @param {number[]} p - The corner.
 * @returns {string}
 */
export const cornerKey = p => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
