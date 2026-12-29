/**
 * Evens the triangles of a mesh lying on a smooth surface, so that light runs over it without a facet or a streak: the edge two triangles
 * share is turned where the other way across them makes better shaped ones, and each point is drawn along the surface to the middle of those round it.
 *
 * ```js
 * const points = new Float64Array([0, 0, 0, 4, 0, 0, 4, 0, 1, 0, 0, 1]),
 *   triangles = new Uint32Array([0, 1, 2, 0, 2, 3]);
 * turnEdges(points, triangles);
 * ```
 *
 * @level matter
 * @need the streaks out of the light on a smooth body whose triangles are long and thin
 * @module
 */
import { dot } from '../../math/numbers/vectors.js';

const FLAT = 0.86, // two triangles bent further than this from each other keep their edge
  DRAWN = 0.55; // how far to the middle of its neighbours a point goes

const side = (P, a, b, c) => {
  const ux = P[a * 3] - P[c * 3],
    uy = P[a * 3 + 1] - P[c * 3 + 1],
    uz = P[a * 3 + 2] - P[c * 3 + 2],
    vx = P[b * 3] - P[c * 3],
    vy = P[b * 3 + 1] - P[c * 3 + 1],
    vz = P[b * 3 + 2] - P[c * 3 + 2];
  return (ux * vx + uy * vy + uz * vz) / (Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)) || 1);
};

const faceNormal = (P, a, b, c, out) => {
  const ux = P[b * 3] - P[a * 3],
    uy = P[b * 3 + 1] - P[a * 3 + 1],
    uz = P[b * 3 + 2] - P[a * 3 + 2],
    vx = P[c * 3] - P[a * 3],
    vy = P[c * 3 + 1] - P[a * 3 + 1],
    vz = P[c * 3 + 2] - P[a * 3 + 2],
    x = uy * vz - uz * vy,
    y = uz * vx - ux * vz,
    z = ux * vy - uy * vx,
    l = Math.sqrt(x * x + y * y + z * z) || 1;
  out[0] = x / l;
  out[1] = y / l;
  out[2] = z / l;
  return out;
};

/**
 * Turns the edges of a mesh, in place.
 * @param {Float64Array} points Its points.
 * @param {Uint32Array} triangles Its triangles.
 */
function turnEdges(points, triangles) {
  const count = points.length / 3,
    edges = new Map(),
    n = [0, 1, 2, 3].map(() => [0, 0, 0]);
  for (let c = 0; c < triangles.length; c++) edges.set(triangles[c] * count + triangles[c % 3 === 2 ? c - 2 : c + 1], c);
  for (let c = 0; c < triangles.length; c++) {
    const a = triangles[c],
      second = triangles[c % 3 === 2 ? c - 2 : c + 1],
      other = edges.get(second * count + a);
    if (a > second || other === undefined || edges.get(a * count + second) !== c) continue;
    const t = c - (c % 3),
      u = other - (other % 3),
      apex = triangles[t + (((c % 3) + 2) % 3)],
      otherApex = triangles[u + (((other % 3) + 2) % 3)];
    if (apex === otherApex || edges.has(apex * count + otherApex) || edges.has(otherApex * count + apex)) continue;
    if (side(points, a, second, apex) + side(points, a, second, otherApex) > -1e-6) continue; // the two angles facing the edge make less than a half turn
    faceNormal(points, a, second, apex, n[0]);
    faceNormal(points, second, a, otherApex, n[1]);
    faceNormal(points, apex, otherApex, second, n[2]);
    faceNormal(points, otherApex, apex, a, n[3]);
    if (dot(n[0], n[1]) < FLAT || Math.min(dot(n[2], n[0]), dot(n[2], n[1]), dot(n[3], n[0]), dot(n[3], n[1])) < FLAT) continue;
    edges.delete(a * count + second);
    edges.delete(second * count + a);
    triangles.set([apex, otherApex, second], t);
    triangles.set([otherApex, apex, a], u);
    for (const s of [t, u]) for (let k = 0; k < 3; k++) edges.set(triangles[s + k] * count + triangles[s + ((k + 1) % 3)], s + k);
  }
}

/**
 * Draws every point but the `fixed` along the surface to the middle of its neighbours, in place.
 * @param {Float64Array} points
 * @param {Float64Array} normals The points' normals.
 * @param {Uint32Array} triangles
 * @param {Uint8Array} fixed
 */
function relax(points, normals, triangles, fixed) {
  const count = points.length / 3,
    sum = new Float64Array(points.length),
    round = new Uint16Array(count);
  for (let c = 0; c < triangles.length; c++) {
    const a = triangles[c],
      b = triangles[c % 3 === 2 ? c - 2 : c + 1];
    for (let k = 0; k < 3; k++) sum[a * 3 + k] += points[b * 3 + k];
    round[a]++;
  }
  for (let i = 0; i < count; i++) {
    if (fixed[i] || !round[i]) continue;
    const q = i * 3,
      dx = sum[q] / round[i] - points[q],
      dy = sum[q + 1] / round[i] - points[q + 1],
      dz = sum[q + 2] / round[i] - points[q + 2],
      out = dx * normals[q] + dy * normals[q + 1] + dz * normals[q + 2];
    points[q] += (dx - out * normals[q]) * DRAWN;
    points[q + 1] += (dy - out * normals[q + 1]) * DRAWN;
    points[q + 2] += (dz - out * normals[q + 2]) * DRAWN;
  }
}

export { relax, turnEdges };
