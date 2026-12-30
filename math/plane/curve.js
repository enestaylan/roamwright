/**
 * A smooth curve through a line of [x, z] points: a centripetal Catmull-Rom spline, walked at even steps of its length.
 *
 * It gives what Three.js's `CatmullRomCurve3.getSpacedPoints` gives for an open centripetal curve, to the last bit, in plain
 * arithmetic that a worker can run: the order of the sums and the points made up past the ends are Three.js's own.
 *
 * ```js
 * const line = spacedCurve([[0, 0, 0], [40, 2, 10], [60, 1, 50]], 2); // a point every two metres
 * ```
 *
 * @level matter
 * @need a smooth road, river or wall through a few points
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
 * A line drawn from point to point, as a map has it, bent into a curve through the same points: a road on which no wheel meets a corner. Every point stays, so what
 * joined the line still does, and a straight stretch gets none in between.
 *
 * ```js
 * curvedLine([[0, 0], [30, 0], [52, 21]]).length; // 19: both stretches bend, in small steps
 * curvedLine([[0, 0], [30, 0], [60, 0]]).length; // 3
 * ```
 *
 * @param {number[][]} line Its points, `[x, z]`.
 * @param {object} [options]
 * @param {number} [options.bend=0.09] Radians between two pieces of the curve, about.
 * @param {number} [options.least=1] Metres: no piece is shorter, however sharp the bend.
 * @returns {number[][]} The points, with those of the curve between them.
 */
export function curvedLine(line, { bend = 0.09, least = 1 } = {}) {
  const last = line.length - 1,
    turns = line.map(([x, z], i) => {
      if (!i || i === last) return 0;
      const [ax, az, bx, bz] = [x - line[i - 1][0], z - line[i - 1][1], line[i + 1][0] - x, line[i + 1][1] - z];
      return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    });
  return line.flatMap((point, i) => {
    if (i === last) return [point];
    // each end of a span takes about half of the turn at its point
    const long = Math.hypot(line[i + 1][0] - point[0], line[i + 1][1] - point[1]),
      pieces = Math.max(1, Math.min(Math.ceil((turns[i] + turns[i + 1] - 0.02) / bend), Math.floor(long / least)));
    return [point, ...Array.from({ length: pieces - 1 }, (_, k) => curvePoint(line, (i + (k + 1) / pieces) / last))];
  });
}

/**
 * An outline drawn with few points, as a map has it, with its bends made round: a smooth curve runs through the points between two corners, and a corner
 * stays as sharp as it is. The edge of a pool, a terrace or a flower bed that was told by a point every few metres.
 *
 * ```js
 * bentOutline([[0, 0], [8, 0], [8, 4], [6, 6.4], [3, 7], [0, 6]]); // the far side a curve, its two near corners square
 * ```
 *
 * @param {number[][]} points The outline, `[x, z]`, its last point joined to its first.
 * @param {object} [o]
 * @param {number} [o.corner=0.96] How far the outline turns at a point for that to be a corner, radians.
 * @param {number} [o.spacing=0.5] Metres between two points of a curve, about.
 * @param {number} [o.straight=6] Metres from which a side between two points is a straight one, which a curve ends at.
 * @returns {number[][]} The outline, which goes through every point it was given.
 */
export function bentOutline(points, { corner = 0.96, spacing = 0.5, straight = 6 } = {}) {
  const count = points.length,
    at = i => points[(i + count) % count],
    way = i => Math.atan2(at(i + 1)[1] - at(i)[1], at(i + 1)[0] - at(i)[0]),
    long = i => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]),
    turnAt = i => Math.abs(Math.atan2(Math.sin(way(i) - way(i - 1)), Math.cos(way(i) - way(i - 1)))),
    ends = points.flatMap((_, i) => (turnAt(i) >= corner || long(i) >= straight || long(i - 1) >= straight ? [i] : []));
  if (!ends.length) {
    // round all the way: walked past its seam at both ends, so that the curve comes into its first point as it leaves it
    const round = spacedCurve([at(-2), at(-1), ...points, at(0), at(1), at(2)], spacing),
      nearest = ([x, z], from, to) => {
        let best = from;
        for (let i = from; i < to; i++)
          if (Math.hypot(round[i][0] - x, round[i][1] - z) < Math.hypot(round[best][0] - x, round[best][1] - z)) best = i;
        return best;
      },
      half = round.length >> 1;
    return round.slice(nearest(at(0), 0, half), nearest(at(0), half, round.length));
  }
  return ends.flatMap((from, k) => {
    const to = k + 1 < ends.length ? ends[k + 1] : ends[0] + count;
    if (to - from === 1) return [at(from)];
    return spacedCurve(Array.from({ length: to - from + 1 }, (_, i) => at(from + i)), spacing).slice(0, -1); // prettier-ignore
  });
}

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
