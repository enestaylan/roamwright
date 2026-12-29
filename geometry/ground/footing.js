/**
 * Ground-footing samplers for structures placed on sloping terrain: samples the four corners of an axis-aligned or
 * rotated rectangular footprint without allocating intermediate arrays, returning the lowest and highest ground
 * elevations plus sunken foundation (`foot`) and raised platform (`top`) elevations so no slope shows daylight under a
 * plinth or buries a floor. Worker-safe.
 *
 * ```js
 * const { foot, top } = rectFooting(groundAt, 20, -8, { width: 9, depth: 6, sink: 0.5, lift: 0.3 });
 * into.box(20, (foot + top) / 2, -8, 9, top - foot, 6, [0.45, 0.42, 0.37]); // no daylight under any corner
 * ```
 *
 * @level matter
 * @need how deep a foundation goes and how high a floor lies for a building on a slope
 * @module
 */

/**
 * Samples the four corners of an axis-aligned footprint `[u0, u1] × [v0, v1]` and returns its lowest and highest ground
 * elevations.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in metres.
 * @param {number} u0 - First `u` bound, metres.
 * @param {number} u1 - Second `u` bound, metres.
 * @param {number} v0 - First `v` bound, metres.
 * @param {number} v1 - Second `v` bound, metres.
 * @returns {{ min: number, max: number }} Lowest (`min`) and highest (`max`) corner ground elevations, metres.
 */
export function boundsGroundSpan(ground, u0, u1, v0, v1) {
  const y00 = ground(u0, v0);
  const y01 = ground(u0, v1);
  const y10 = ground(u1, v0);
  const y11 = ground(u1, v1);
  return {
    min: Math.min(y00, y01, y10, y11),
    max: Math.max(y00, y01, y10, y11),
  };
}

/**
 * Samples the four corners of a rectangle centred at `(u, v)` of width `w` and depth `d`, optionally rotated by `rot`
 * radians (`(a, b) -> (u + a cos - b sin, v + a sin + b cos)`), and returns its lowest and highest ground elevations.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in metres.
 * @param {number} u - Footprint centre along `u`, metres.
 * @param {number} v - Footprint centre along `v`, metres.
 * @param {object} options
 * @param {number} options.width - Footprint width along local `a`, metres.
 * @param {number} options.depth - Footprint depth along local `b`, metres.
 * @param {number} [options.rot=0] - Footprint rotation in radians.
 * @returns {{ min: number, max: number }} Lowest (`min`) and highest (`max`) corner ground elevations, metres.
 */
export function rectGroundSpan(ground, u, v, { width, depth, rot = 0 }) {
  const hw = width / 2;
  const hd = depth / 2;
  if (rot === 0) return boundsGroundSpan(ground, u - hw, u + hw, v - hd, v + hd);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const y00 = ground(u - hw * cos + hd * sin, v - hw * sin - hd * cos);
  const y01 = ground(u - hw * cos - hd * sin, v - hw * sin + hd * cos);
  const y10 = ground(u + hw * cos + hd * sin, v + hw * sin - hd * cos);
  const y11 = ground(u + hw * cos - hd * sin, v + hw * sin + hd * cos);
  return {
    min: Math.min(y00, y01, y10, y11),
    max: Math.max(y00, y01, y10, y11),
  };
}

/**
 * Computes foundation (`foot = min - sink`) and raised deck (`top = max + lift`) elevations for an axis-aligned
 * footprint `[u0, u1] × [v0, v1]`.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in metres.
 * @param {object} options
 * @param {number} options.u0 - First `u` bound, metres.
 * @param {number} options.u1 - Second `u` bound, metres.
 * @param {number} options.v0 - First `v` bound, metres.
 * @param {number} options.v1 - Second `v` bound, metres.
 * @param {number} [options.sink=0] - Metres the foundation extends below the lowest corner.
 * @param {number} [options.lift=0] - Metres the deck or podium stands above the highest corner.
 * @returns {{ min: number, max: number, foot: number, top: number }}
 */
export function boundsFooting(ground, { u0, u1, v0, v1, sink = 0, lift = 0 }) {
  const { min, max } = boundsGroundSpan(ground, u0, u1, v0, v1);
  return { min, max, foot: min - sink, top: max + lift };
}

/**
 * Computes foundation (`foot = min - sink`) and raised deck (`top = max + lift`) elevations for a rectangle centred at
 * `(u, v)` of width `w` and depth `d`, optionally rotated by `rot` radians.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in metres.
 * @param {number} u - Footprint centre along `u`, metres.
 * @param {number} v - Footprint centre along `v`, metres.
 * @param {object} options
 * @param {number} options.width - Footprint width along local `a`, metres.
 * @param {number} options.depth - Footprint depth along local `b`, metres.
 * @param {number} [options.rot=0] - Footprint rotation in radians.
 * @param {number} [options.sink=0] - Metres the foundation extends below the lowest corner.
 * @param {number} [options.lift=0] - Metres the deck or podium stands above the highest corner.
 * @returns {{ min: number, max: number, foot: number, top: number }}
 */
export function rectFooting(ground, u, v, { width, depth, rot = 0, sink = 0, lift = 0 }) {
  const { min, max } = rectGroundSpan(ground, u, v, { width, depth, rot });
  return { min, max, foot: min - sink, top: max + lift };
}
