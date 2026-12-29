/**
 * A smooth curve through a line of [x, z] points: a centripetal Catmull-Rom spline, walked at even steps of its length.
 *
 * It gives what Three.js's `CatmullRomCurve3.getSpacedPoints` gives for an open centripetal curve, to the last bit, in plain
 * arithmetic that a worker can run: the order of the sums and the points made up past the ends are Three.js's own.
 *
 * @level matter
 * @module
 */

const ARC_STEPS = 200, // the pieces the curve's length is measured in
  REPEATED = 1e-4; // points closer than this (to the power the knots are spaced by) count as one

// One coordinate of the cubic between p1 and p2, with p0 before and p3 after, the knots dt0, dt1 and dt2 apart, at t in 0..1.
function cubic(x0, x1, x2, x3, dt0, dt1, dt2, t) {
  const t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1,
    t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1,
    c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2,
    c3 = 2 * x1 - 2 * x2 + t1 + t2,
    tt = t * t;
  return x1 + t1 * t + c2 * tt + c3 * (tt * t);
}
function knot(startPoint, endPoint, axes) {
  let squared = 0;
  for (let i = 0; i < axes; i++) squared += (startPoint[i] - endPoint[i]) * (startPoint[i] - endPoint[i]);
  return Math.pow(squared, 0.25);
}
function readKnots(p0, p1, p2, p3, out, offset, axes = 2) {
  let dt0 = knot(p0, p1, axes);
  let dt1 = knot(p1, p2, axes);
  let dt2 = knot(p2, p3, axes);
  const coincident = dt1 < REPEATED;
  if (coincident) dt1 = 1;
  if (dt0 < REPEATED) dt0 = dt1;
  if (dt2 < REPEATED) dt2 = dt1;
  out[offset] = dt0;
  out[offset + 1] = dt1;
  out[offset + 2] = dt2;
  return coincident;
}

const _before = [0, 0],
  _after = [0, 0],
  _knots = [0, 0, 0];
// The point of the curve through the control points at t in 0..1, where t runs evenly from point to point.
function curvePoint(controlPoints, t) {
  const count = controlPoints.length,
    at = (count - 1) * t;
  let i = Math.floor(at),
    weight = at - i;
  if (weight === 0 && i === count - 1) {
    i = count - 2;
    weight = 1;
  }
  // past either end the line is carried on by its last step
  const first = controlPoints[0],
    last = controlPoints[count - 1];
  _after[0] = last[0] - controlPoints[count - 2][0] + last[0];
  _after[1] = last[1] - controlPoints[count - 2][1] + last[1];
  _before[0] = first[0] - controlPoints[1][0] + first[0];
  _before[1] = first[1] - controlPoints[1][1] + first[1];
  const atEnd = i + 2 >= count,
    p0 = i > 0 ? controlPoints[i - 1] : atEnd ? _after : _before,
    p1 = controlPoints[i],
    p2 = controlPoints[i + 1],
    p3 = atEnd ? _after : controlPoints[i + 2];
  readKnots(p0, p1, p2, p3, _knots, 0);
  const [dt0, dt1, dt2] = _knots;
  return [cubic(p0[0], p1[0], p2[0], p3[0], dt0, dt1, dt2, weight), cubic(p0[1], p1[1], p2[1], p3[1], dt0, dt1, dt2, weight)];
}
// The curve's length from its start to each of ARC_STEPS + 1 points along it.
function arcLengths(controlPoints) {
  const lengths = [0];
  let last = curvePoint(controlPoints, 0),
    sum = 0;
  for (let stepIndex = 1; stepIndex <= ARC_STEPS; stepIndex++) {
    const point = curvePoint(controlPoints, stepIndex / ARC_STEPS);
    sum += Math.sqrt((point[0] - last[0]) * (point[0] - last[0]) + (point[1] - last[1]) * (point[1] - last[1]));
    lengths.push(sum);
    last = point;
  }
  return lengths;
}
// The t at which the curve has run the share u of its length.
function shareToT(lengths, u) {
  const target = u * lengths[ARC_STEPS];
  let low = 0,
    high = ARC_STEPS;
  while (low <= high) {
    const i = Math.floor(low + (high - low) / 2),
      over = lengths[i] - target;
    if (over < 0) low = i + 1;
    else if (over > 0) high = i - 1;
    else {
      high = i;
      break;
    }
  }
  if (lengths[high] === target) return high / ARC_STEPS;
  return (high + (target - lengths[high]) / (lengths[high + 1] - lengths[high])) / ARC_STEPS;
}
/**
 * The line through the control points as a smooth curve of evenly spaced points, about `spacing` apart.
 *
 * @param {Array<number[]>} controlPoints Points as [x, y, z] that the curve goes through.
 * @param {number} spacing Metres between two points, about: the curve is cut into whole steps, two at the least.
 * @returns {Array<number[]>} The points, both ends included.
 */
function spacedCurve(controlPoints, spacing) {
  const lengths = arcLengths(controlPoints),
    steps = Math.max(2, Math.round(lengths[ARC_STEPS] / spacing)),
    points = [];
  for (let stepIndex = 0; stepIndex <= steps; stepIndex++) points.push(curvePoint(controlPoints, shareToT(lengths, stepIndex / steps)));
  return points;
}

/**
 * Makes a sampler for a loft along a centreline. Each station starts with its centre's coordinates: two in a plane, or as many as `axes` says.
 * Those coordinates set the knot intervals for every column, so a cross-section stays aligned with its centre.
 * @param {number[][]} stations At least two rows, with any extra columns describing the profile.
 * @param {number} [axes] How many of the first columns are the centre's place.
 * @returns {(span: number, column: number, t: number) => number} Samples a column on the span at t in [0, 1], extending the polynomial for tangent probes.
 */
export function createCentripetalProfile(stations, axes = 2) {
  const last = stations.length - 1;
  const intervals = new Float64Array(last * 3);
  for (let i = 0; i < last; i++) {
    const offset = i * 3;
    const repeated = readKnots(
      stations[Math.max(0, i - 1)],
      stations[i],
      stations[i + 1],
      stations[Math.min(last, i + 2)],
      intervals,
      offset,
      axes,
    );
    // A transition at one centre still has a cross-section. Even knots avoid a tangent spike there.
    if (repeated) intervals[offset] = intervals[offset + 2] = 1;
  }
  return (span, column, t) => {
    const offset = span * 3;
    const start = stations[span][column] ?? 0;
    const end = stations[span + 1][column] ?? 0;
    if (t === 0) return start;
    if (t === 1) return end;
    return cubic(
      stations[Math.max(0, span - 1)][column] ?? 0,
      start,
      end,
      stations[Math.min(last, span + 2)][column] ?? 0,
      intervals[offset],
      intervals[offset + 1],
      intervals[offset + 2],
      t,
    );
  };
}

export { spacedCurve };

/**
 * Samples the central span of a uniform Catmull-Rom curve at t in [0, 1].
 *
 * @param {number} a The value before the span.
 * @param {number} b The value where the span starts (t = 0).
 * @param {number} c The value where it ends (t = 1).
 * @param {number} d The value after it.
 * @param {number} t How far along the span, 0 to 1.
 * @returns {number} The value there. For a point, call it once for each coordinate.
 */
export function uniformSpline(a, b, c, d, t) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

/**
 * A closed outline whose gentle bends are round, as the arc was that a map told in a few straight pieces; its corners stay sharp and its long straight sides straight.
 *
 * @param {number[][]} points Its corners, `[x, z]`, once round.
 * @param {object} [o]
 * @param {number} [o.corner=0.7] Radians it turns by from which a corner is one.
 * @param {number} [o.turn=0.1] The most it turns by at one point where it is round, radians: 0.1 gives a circle some sixty sides.
 * @returns {number[][]} The points given, and those between them.
 */
export function roundedBends(points, { corner = 0.7, turn = 0.1 } = {}) {
  const count = points.length,
    at = i => points[(i + count) % count],
    turns = points.map((_, i) => {
      const [[ax, az], [bx, bz], [cx, cz]] = [at(i - 1), at(i), at(i + 1)];
      return Math.abs(Math.atan2((bx - ax) * (cz - bz) - (bz - az) * (cx - bx), (bx - ax) * (cx - bx) + (bz - az) * (cz - bz)));
    }),
    isBend = i => turns[(i + count) % count] < corner && turns[(i + count) % count] > 1e-3,
    knots = [0, 0, 0];
  return points.flatMap((from, i) => {
    const to = at(i + 1);
    if (!isBend(i) && !isBend(i + 1)) return [from];
    const beyond = (end, other) => [2 * end[0] - other[0], 2 * end[1] - other[1]], // straight on past a corner
      before = isBend(i) ? at(i - 1) : beyond(from, to),
      after = isBend(i + 1) ? at(i + 2) : beyond(to, from),
      parts = Math.max(
        1,
        Math.ceil((isBend(i) ? turns[i] : 0) / 2 / turn + (isBend(i + 1) ? turns[(i + 1) % count] : 0) / 2 / turn - 1e-6),
      );
    readKnots(before, from, to, after, knots, 0);
    return Array.from({ length: parts }, (_, k) =>
      k === 0 ? from : [0, 1].map(axis => cubic(before[axis], from[axis], to[axis], after[axis], ...knots, k / parts)),
    );
  });
}
