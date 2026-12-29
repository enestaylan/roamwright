/**
 * The shape of a cleft harbour: a narrow, crooked sea inlet cut deep into a cliff-top town's ground, with no beach and no
 * docks, its water narrowing from the mouth to the apex and a pier ledge cut into each sheer side.
 *
 * A cleft is given by its middle line in a town's frame (`u` along the front, `v` inland; land-town-ground.js), from a point
 * out in the water past its mouth to its apex. {@link createCleft} smooths that line and says where any place lies across and
 * along it; the town's ground digs it (land-town-ground.js, a plan's `cleft`), the town's plan keeps it clear of houses
 * (town-plan.js), and cleft-harbour.js builds its worked faces, ledges, causeways and nets from it. Plain arithmetic, the same
 * on a page, in a worker and in Node.
 *
 * ```js
 * const cleft = createCleft({ pts: [[0, -40], [0, 20], [-30, 90], [-20, 170]], width: 40 });
 * const { across, outside } = cleft.measure(12, 30); // from its middle line, and out of the cut: below 0 within
 * ```
 *
 * @level part
 * @need a harbour in a narrow crack of a cliff
 * @module
 */

/** Defaults of a cleft's shape, in metres. */
export const CLEFT_SHAPE = Object.freeze({
  /** The water's width at the apex, as a share of its width at the mouth. */
  apexShare: 0.6,
  /** How far the pier ledge cut into each side sets the rim back from the water. */
  ledge: 4,
  /** Depth of water in the cut. */
  depth: 9,
  /** Spacing of the points of the smoothed middle line. */
  bend: 6,
  /** How far beyond the rim a town keeps the ground free of houses: the causeway's room. */
  keep: 10,
});

/**
 * A cleft harbour as a town's plan gives it.
 * @typedef {object} CleftSpec
 * @property {[number, number][]} pts - Its middle line as [u, v] points in the town's frame, from out in the water past the
 *   mouth to the apex; bends between them are smoothed.
 * @property {number} width - Metres of water across it at the mouth.
 * @property {number} [apexWidth] - Metres of water across it at the apex ({@link CLEFT_SHAPE}.apexShare of `width`).
 * @property {number} [ledge] - Metres each side's pier ledge sets the rim back from the water.
 * @property {number} [depth] - Metres of water in it.
 * @property {number} [keep] - Metres beyond the rim kept free of houses.
 */

/**
 * Where a place lies about a cleft, written by {@link Cleft}'s `measure`.
 * @typedef {object} CleftReach
 * @property {number} along - Metres along the middle line from its first point to the place's nearest point on it.
 * @property {number} across - Signed metres from the middle line: positive on the left going from the mouth to the apex.
 * @property {number} half - Half the water's width there.
 * @property {number} rim - Metres from the middle line to the rim there (`half` and the ledge).
 * @property {number} outside - Metres the place lies beyond the rim (negative inside the cut).
 */

/**
 * A point of a cleft's rim or water line, with the way out of the cut there.
 * @typedef {object} CleftEdgePoint
 * @property {number} u - Along the town's front.
 * @property {number} v - Inland.
 * @property {number} nu - The unit way out of the cut, along u.
 * @property {number} nv - The unit way out of the cut, along v.
 * @property {number} along - Metres along the middle line.
 * @property {number} side - 1 on the left side, -1 on the right, 0 round the apex.
 */

/**
 * @typedef {object} Cleft
 * @property {CleftSpec} spec - The spec it was made from.
 * @property {Float64Array} line - The smoothed middle line, u and v of each point in turn.
 * @property {Float64Array} lengths - Metres along the line at each of its points.
 * @property {number} length - The line's whole length.
 * @property {number} width - Water's width at the mouth.
 * @property {number} apexWidth - Water's width at the apex.
 * @property {number} ledge - Each side's ledge.
 * @property {number} depth - Depth of water.
 * @property {number} keep - Room kept beyond the rim.
 * @property {(along: number) => number} halfAt - Half the water's width at `along`.
 * @property {(u: number, v: number, out?: CleftReach) => CleftReach} measure - Where (u, v) lies about the cut.
 * @property {(extra?: number, step?: number) => CleftEdgePoint[]} edge - The line `extra` metres out from the water (0 the
 *   water's edge, `ledge` the rim), up the left side from the mouth, round the apex and back down the right side, a point
 *   about every `step` metres of the middle line; taken at one step, every such line has as many points, each across the cut
 *   from its fellows.
 */

// A Catmull-Rom point between b and c (a and d their neighbours) at t in 0..1, into out at k.
function spline(a, b, c, d, t, out, k) {
  const t2 = t * t,
    t3 = t2 * t;
  for (let i = 0; i < 2; i++)
    out[k + i] =
      0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3);
}

// The middle line through `pts`, its bends smoothed, a point about every `bend` metres.
function smoothLine(pts, bend) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[i],
      c = pts[i + 1],
      d = pts[Math.min(pts.length - 1, i + 2)],
      n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / bend));
    for (let k = 0; k < n; k++) spline(a, b, c, d, k / n, out, out.length);
  }
  const last = pts[pts.length - 1];
  out.push(last[0], last[1]);
  return Float64Array.from(out);
}

/**
 * Make a cleft from its spec.
 * @param {CleftSpec} spec - The cleft.
 * @returns {Cleft}
 */
export function createCleft(spec) {
  const { width } = spec,
    apexWidth = spec.apexWidth ?? width * CLEFT_SHAPE.apexShare,
    ledge = spec.ledge ?? CLEFT_SHAPE.ledge,
    depth = spec.depth ?? CLEFT_SHAPE.depth,
    keep = spec.keep ?? CLEFT_SHAPE.keep,
    line = smoothLine(spec.pts, CLEFT_SHAPE.bend),
    count = line.length / 2,
    lengths = new Float64Array(count);
  for (let i = 1; i < count; i++)
    lengths[i] = lengths[i - 1] + Math.hypot(line[2 * i] - line[2 * i - 2], line[2 * i + 1] - line[2 * i - 1]);
  const length = lengths[count - 1],
    halfAt = along => (width + (apexWidth - width) * Math.min(1, Math.max(0, along / length))) / 2,
    widest = Math.max(width, apexWidth) / 2 + ledge;
  // the line's bounds, beyond which a place is plainly outside the cut and is measured no further
  let u0 = Infinity,
    u1 = -Infinity,
    v0 = Infinity,
    v1 = -Infinity;
  for (let i = 0; i < count; i++) {
    u0 = Math.min(u0, line[2 * i]);
    u1 = Math.max(u1, line[2 * i]);
    v0 = Math.min(v0, line[2 * i + 1]);
    v1 = Math.max(v1, line[2 * i + 1]);
  }
  const FAR = 1e9;

  function measure(u, v, out = { along: 0, across: 0, half: 0, rim: 0, outside: 0 }) {
    const away = Math.max(u0 - u, u - u1, v0 - v, v - v1);
    if (away > widest + 64) {
      out.along = 0;
      out.across = FAR;
      out.half = halfAt(0);
      out.rim = out.half + ledge;
      out.outside = away - widest;
      return out;
    }
    let best = Infinity,
      bestAlong = 0,
      bestAcross = 0;
    for (let i = 0; i + 1 < count; i++) {
      const au = line[2 * i],
        av = line[2 * i + 1],
        du = line[2 * i + 2] - au,
        dv = line[2 * i + 3] - av,
        span = du * du + dv * dv || 1,
        t = Math.max(0, Math.min(1, ((u - au) * du + (v - av) * dv) / span)),
        eu = u - au - du * t,
        ev = v - av - dv * t,
        d = eu * eu + ev * ev;
      if (d < best) {
        best = d;
        bestAlong = lengths[i] + t * Math.sqrt(span);
        bestAcross = (du * ev - dv * eu) / Math.sqrt(span); // left of the way from the mouth to the apex is positive
      }
    }
    const dist = Math.sqrt(best);
    out.along = bestAlong;
    out.across = Math.sign(bestAcross) * dist;
    out.half = halfAt(bestAlong);
    out.rim = out.half + ledge;
    out.outside = dist - out.rim;
    return out;
  }

  // The unit way across the line at point i, to its left going towards the apex (the bend's two legs averaged).
  function leftOf(i) {
    const a = Math.max(0, i - 1),
      b = Math.min(count - 1, i + 1),
      du = line[2 * b] - line[2 * a],
      dv = line[2 * b + 1] - line[2 * a + 1],
      l = Math.hypot(du, dv) || 1;
    return [-dv / l, du / l];
  }

  function edge(extra = 0, step = CLEFT_SHAPE.bend) {
    const points = [],
      // how many pieces each leg of the line is cut into, and the apex's half circle: the same for every `extra`, so the
      // water's edge and the rim taken at one step match point for point
      pieces = Array.from({ length: count - 1 }, (_, i) => Math.max(1, Math.round((lengths[i + 1] - lengths[i]) / step))),
      round = Math.max(3, Math.ceil((Math.PI * (halfAt(length) + ledge)) / step)),
      put = (i, t, side) => {
        const j = Math.min(count - 1, i + 1),
          [au, av] = leftOf(i),
          [bu, bv] = leftOf(j),
          mu = au + (bu - au) * t,
          mv = av + (bv - av) * t,
          l = Math.hypot(mu, mv) || 1,
          nu = (mu / l) * side,
          nv = (mv / l) * side,
          at = lengths[i] + (lengths[j] - lengths[i]) * t,
          r = halfAt(at) + extra;
        points.push({
          u: line[2 * i] + (line[2 * j] - line[2 * i]) * t + nu * r,
          v: line[2 * i + 1] + (line[2 * j + 1] - line[2 * i + 1]) * t + nv * r,
          nu,
          nv,
          along: at,
          side,
        });
      };
    for (let i = 0; i < count - 1; i++) for (let k = 0; k < pieces[i]; k++) put(i, k / pieces[i], 1);
    put(count - 1, 0, 1);
    // round the apex: a half circle from the left rim to the right
    const [lu, lv] = leftOf(count - 1),
      r = halfAt(length) + extra,
      tu = lv, // the way on towards the apex: the left turned back a quarter
      tv = -lu;
    for (let k = 1; k < round; k++) {
      const a = (k / round) * Math.PI,
        nu = lu * Math.cos(a) + tu * Math.sin(a),
        nv = lv * Math.cos(a) + tv * Math.sin(a);
      points.push({ u: line[2 * count - 2] + nu * r, v: line[2 * count - 1] + nv * r, nu, nv, along: length, side: 0 });
    }
    put(count - 1, 0, -1);
    for (let i = count - 2; i >= 0; i--) for (let k = pieces[i] - 1; k >= 0; k--) put(i, k / pieces[i], -1);
    return points;
  }

  return { spec, line, lengths, length, width, apexWidth, ledge, depth, keep, halfAt, measure, edge };
}
