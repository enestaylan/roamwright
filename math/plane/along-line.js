/**
 * Places along a drawn line, one after another: posts on a kerb, people in a queue. Free of three.
 *
 * ```js
 * import { placesAlong } from 'roamwright/math/plane/along-line.js';
 *
 * placesAlong([[0, 0], [0, 8]], 1.6).length; // 6: both ends and what lies between
 * placesAlong([[0, 0], [3, 0], [3, 3]], i => 1 + i * 0.1)[1]; // { x: 1, z: 0, yaw: ... }: the way back along the line
 * ```
 *
 * @level part
 * @need posts, people or trees at even or uneven steps along a line
 * @module
 */

import { clamp } from '../numbers/scalar.js';

/**
 * @param {number[][]} line Its points, `[x, z]` metres.
 * @param {number | ((i: number) => number)} apart Metres from each to the next. A number is stretched a little, so that both ends of a line have one; a function
 *   is asked for each step and taken at its word.
 * @param {number} [from=0] Metres along the line that the first stands at, where `apart` is a function.
 * @returns {{ x: number, z: number, yaw: number }[]} Each place, and the way to look, radians from +z towards +x, for whoever faces the line's beginning.
 */
export function placesAlong(line, apart, from = 0) {
  const stretches = line
      .slice(1)
      .map(([bx, bz], i) => ({ from: line[i], to: [bx, bz], long: Math.hypot(bx - line[i][0], bz - line[i][1]) })),
    whole = stretches.reduce((sum, { long }) => sum + long, 0),
    even = typeof apart === 'number' ? whole / Math.max(1, Math.round(whole / apart)) : 0,
    places = [];
  let along = even ? 0 : from,
    passed = 0;
  for (const { from: a, to: b, long } of stretches) {
    // a hair over the end, so that the last one is not lost in the sums
    for (; along <= passed + long + 1e-6 && long > 0; along += even || apart(places.length - 1)) {
      const share = Math.min(1, (along - passed) / long);
      places.push({ x: a[0] + (b[0] - a[0]) * share, z: a[1] + (b[1] - a[1]) * share, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) });
    }
    passed += long;
  }
  return places;
}

/**
 * The place on an open line nearest to a point, as a gate, a tower or a milestone is told along a wall or a road.
 *
 * @param {number[][]} line Its points, `[x, z]` metres, at least two.
 * @param {number} x
 * @param {number} z
 * @returns {{ x: number, z: number, along: number, away: number, aside: number[], long: number }} The place; `along`, how far from the line's beginning it is, and
 *   `away` from the point; `aside`, the way to the line's right there, one unit long; `long`, the length of the whole line.
 */
export function nearestOnLine(line, x, z) {
  let long = 0,
    nearest = { x, z, away: Infinity, along: 0, aside: [0, 0] };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [dx, dz] = [line[i][0] - ax, line[i][1] - az],
      piece = Math.hypot(dx, dz),
      share = clamp(((x - ax) * dx + (z - az) * dz) / (piece * piece || 1), 0, 1),
      [nx, nz] = [ax + dx * share, az + dz * share],
      away = Math.hypot(x - nx, z - nz);
    if (away < nearest.away) nearest = { x: nx, z: nz, away, along: long + share * piece, aside: [-dz / (piece || 1), dx / (piece || 1)] };
    long += piece;
  }
  return { ...nearest, long };
}
