/**
 * Outlines to cut panels by, as distances: metres from a place to the outline, below 0 inside. Worker-safe.
 *
 * ```js
 * const pane = roundedOutline([[-0.4, 0], [0.4, 0], [0.3, 0.5], [-0.3, 0.5]], 0.06);
 * const inside = pane(0, 0.2) < 0; // metres to its edge, below 0 within
 * ```
 *
 * @level matter
 * @need the outline of a window, a hatch or a badge to cut into a panel
 * @module
 */

import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';
import { clamp } from '../../math/numbers/scalar.js';

/** Far outside of every outline. */
export const NOWHERE = 9;

/**
 * The distance to a closed outline of straight pieces.
 *
 * @param {number} x The place; `y` with it, metres.
 * @param {number} y See `x`.
 * @param {number[][]} points The outline's corners, in order.
 * @returns {number} Metres, below 0 inside.
 */
export function outlineDistance(x, y, points) {
  let least = Infinity,
    inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i],
      [bx, by] = points[j],
      [ex, ey] = [bx - ax, by - ay],
      t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -least : least;
}

/**
 * An outline of straight pieces with rounded corners.
 *
 * @param {number[][]} points Its corners, in order either way round.
 * @param {number} [round=0] The roundings' radius, metres; no more than half its narrowest breadth.
 * @returns {(x: number, y: number) => number} The distance to it.
 */
export function roundedOutline(points, round = 0) {
  const ordered = polygonArea(points) < 0 ? points.toReversed() : points,
    // the corners drawn in, so that the rounding grows back to the outline
    core = round ? (insetPolygon(ordered, round) ?? ordered) : ordered,
    soft = core === ordered ? 0 : round,
    low = [0, 1].map(k => Math.min(...points.map(p => p[k])) - 0.25),
    high = [0, 1].map(k => Math.max(...points.map(p => p[k])) + 0.25);
  return (x, y) => {
    if (x < low[0] || x > high[0] || y < low[1] || y > high[1]) return Math.max(low[0] - x, x - high[0], low[1] - y, y - high[1], 0) + 0.25;
    return outlineDistance(x, y, core) - soft;
  };
}

/**
 * What lies inside of both of two outlines, the corner between them rounded.
 *
 * @param {number} a The distance to one.
 * @param {number} b The distance to the other.
 * @param {number} [round=0.02] The rounding's radius, metres.
 * @returns {number} The distance to what they share.
 */
export function within(a, b, round = 0.02) {
  const [u, v] = [a + round, b + round];
  return Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)) - round;
}

/**
 * The distance to a rounded box.
 *
 * @param {number} x The place from the box's middle; `y` with it, metres.
 * @param {number} y See `x`.
 * @param {number} halfX Half its breadth.
 * @param {number} halfY Half its height.
 * @param {number} [round=0] The roundings' radius.
 * @returns {number} Metres, below 0 inside.
 */
export const boxDistance = (x, y, halfX, halfY, round = 0) => within(Math.abs(x) - halfX, Math.abs(y) - halfY, round);
