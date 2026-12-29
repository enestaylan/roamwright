/**
 * The lines along which the slopes of a roof meet: the edges with what lies beside them, the steps between a slope and a lower one, and what is built up to such a
 * roof, cut where it bends or steps so that a wall reaches it all along. Worker-safe.
 *
 * @level part
 * @module
 */

/** Metres between two edges that are one. */
export const SAME = 0.05;

const NEAR = 0.02, // metres from a corner towards the middle of its face: there it is told which side of a step the face stands on
  LEAST = 0.01, // metres: nothing narrower is cut off
  FIELD = 1.6; // metres: no face of a step is longer, for each corner carries light

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az),
  between = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

/**
 * How high a plane is over a place.
 *
 * @param {{ a: number, b: number, c: number }} plane `y = a x + b z + c`. @param {number} x @param {number} z
 * @returns {number} Metres.
 */
export const heightOn = ({ a, b, c }, x, z) => a * x + b * z + c;

/**
 * Whether a convex plan holds a place, its edges with it.
 *
 * @param {number[][]} plan `[x, z]` points, counter-clockwise from above. @param {number} x @param {number} z
 * @returns {boolean} So.
 */
export const holds = (plan, x, z) =>
  plan.every(([ax, az], i) => {
    const [bx, bz] = plan[(i + 1) % plan.length];
    return (bz - az) * (x - ax) - (bx - ax) * (z - az) >= -1e-3 * Math.hypot(bx - ax, bz - az);
  });

/**
 * Whether two slopes lie in one plane but for their height.
 *
 * @param {{ a: number, b: number }} one @param {{ a: number, b: number }} other
 * @returns {boolean} So.
 */
export const isOneWith = (one, other) => Math.abs(one.a - other.a) + Math.abs(one.b - other.b) < 1e-3;

/**
 * The edges of a roof, each cut where the slope beside it ends.
 *
 * @param {{ slopes: { points: number[][], plan: number[][], plane: object }[] }} roof Of `readSlopes`.
 * @returns {{ from: number[], to: number[], a: number[], b: number[], long: number, own: number, beside: number }[]} `from` and `to` are `[x, y, z]`, `a` and `b` the same as `[x, z]`,
 *   `own` the number of the slope it bounds, `beside` that of the slope on its other side, -1 for none.
 */
export function edgesOf({ slopes }) {
  return slopes.flatMap((slope, own) =>
    slope.points.flatMap((begins, i) => {
      const ends = slope.points[(i + 1) % slope.points.length],
        [a, b] = [begins, ends].map(([x, , z]) => [x, z]),
        long = farFrom(a, b),
        way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
        out = [-way[1], way[0]],
        cuts = slopes.flatMap(({ plan }, k) =>
          k === own
            ? []
            : plan
                .map(([x, z]) => [(x - a[0]) * way[0] + (z - a[1]) * way[1], (x - a[0]) * out[0] + (z - a[1]) * out[1]])
                .filter(([u, off]) => Math.abs(off) < SAME && u > SAME && u < long - SAME)
                .map(([u]) => u),
        ),
        at = [0, ...cuts.sort((one, other) => one - other).filter((u, k, all) => !k || u - all[k - 1] > SAME), long];
      return at.slice(1).map((u, k) => {
        const [from, to] = [at[k], u].map(far => between(begins, ends, far / long)),
          [mx, mz] = [(from[0] + to[0]) / 2 + out[0] * SAME, (from[2] + to[2]) / 2 + out[1] * SAME],
          beside = slopes.findIndex(({ plan }, other) => other !== own && holds(plan, mx, mz));
        return { from, to, a: [from[0], from[2]], b: [to[0], to[2]], long: u - at[k], own, beside };
      });
    }),
  );
}

/**
 * Where the underside of a roof bends or steps, seen from above.
 *
 * @param {object} roof The `slopes` from `readSlopes` and their vertical thickness `thick` in metres.
 * @param {number} [high=Infinity] How high a level ceiling cuts it off, metres: its outline is among them.
 * @returns {number[][][]} Lines, each `[[x, z], [x, z]]`.
 */
export function seamsOf(roof, high = Infinity) {
  const { slopes, thick } = roof,
    met = edgesOf(roof)
      .filter(({ own, beside }) => beside >= 0 && !(own > beside && isOneWith(slopes[own].plane, slopes[beside].plane)))
      .map(({ a, b }) => [a, b]),
    level = slopes.map(({ points }) =>
      points.flatMap((from, i) => {
        const to = points[(i + 1) % points.length],
          share = (high + thick - from[1]) / (to[1] - from[1]);
        return share >= 0 && share < 1 ? [[from[0] + (to[0] - from[0]) * share, from[2] + (to[2] - from[2]) * share]] : [];
      }),
    );
  return [...met, ...level.filter(line => line.length === 2)];
}

// From where to where along a line, 0 to 1, a convex plan holds it.
function shareWithin(plan, [ax, az], [bx, bz]) {
  let [begins, ends] = [0, 1];
  plan.forEach(([px, pz], i) => {
    const [qx, qz] = plan[(i + 1) % plan.length],
      side = (x, z) => (qz - pz) * (x - px) - (qx - px) * (z - pz),
      [one, other] = [side(ax, az), side(bx, bz)];
    if (one < 0 && other <= 0) ends = -1;
    else if (one < 0) begins = Math.max(begins, one / (one - other));
    else if (other < 0) ends = Math.min(ends, one / (one - other));
  });
  return ends > begins ? [begins, ends] : null;
}

/**
 * The upright faces that close a ceiling where it steps from under one slope to under a lower one.
 *
 * @param {object} roof The `slopes` from `readSlopes` and their vertical thickness `thick` in metres.
 * @param {number} high No higher than this, metres. @param {number[][][]} parts Convex pieces of the plan that have this ceiling.
 * @returns {{ from: number[], to: number[], low: number[], top: number[] }[]} Each along `[x, z]` points, seen with its outside to the right by `wallFrame(from, to, 0)`, with its foot and its top at the two.
 */
export function stepsUnder(roof, high, parts) {
  const { slopes, thick } = roof;
  return edgesOf(roof).flatMap(({ a: begin, b: end, own, beside }) => {
    if (beside < 0) return [];
    const under = (k, t) => heightOn(slopes[k].plane, ...between(begin, end, t)) - thick,
      gap = t => Math.min(high, under(own, t)) - Math.min(high, under(beside, t));
    if (Math.max(gap(0), gap(0.5), gap(1)) < LEAST) return [];
    // where either goes past the level part it bends
    const bends = [own, beside].map(k => (high - under(k, 0)) / (under(k, 1) - under(k, 0) || 1e-9));
    return parts.flatMap(part => {
      const share = shareWithin(part, begin, end);
      if (!share) return [];
      const [begins, ends] = share,
        fields = Math.ceil(((ends - begins) * farFrom(begin, end)) / FIELD),
        at = [
          ...Array.from({ length: fields + 1 }, (_, i) => begins + ((ends - begins) * i) / fields),
          ...bends.filter(t => t > begins && t < ends),
        ].sort((one, other) => one - other);
      return at.slice(1).flatMap((t, i) => {
        const both = [t, at[i]]; // the other way round than the edge, for it is seen from under the higher slope
        if (Math.max(...both.map(gap)) < LEAST) return [];
        const [from, to] = both.map(each => between(begin, end, each)),
          [low, top] = [beside, own].map(k => both.map(each => Math.min(high, under(k, each))));
        return [{ from, to, low, top: top.map((y, k) => Math.max(y, low[k])) }];
      });
    });
  });
}

// Cuts a face in two along its breadth: what it had there it keeps up to `share`, the rest is a new one.
function splitFace(faces, face, share) {
  const start = faces.claim(),
    first = face * 4;
  for (const [list, size] of [
    [faces.position, 3],
    [faces.normal, 4],
    [faces.paint, 4],
    [faces.along, 2],
    [faces.kind, 4],
  ])
    // prettier-ignore
    for (const row of [0, 2])
      for (let k = 0; k < size; k++) {
        const [left, right] = [(first + row) * size + k, (first + row + 1) * size + k],
          here = list[left] + (list[right] - list[left]) * share;
        list[(start + row) * size + k] = here;
        list[(start + row + 1) * size + k] = list[right];
        list[right] = here;
      }
}

// Cuts every upright face that goes up past a seam there, so that its top can bend with what is over it.
function cutAtSeams(faces, first, at, seams) {
  for (let face = first; face < faces.faces; face++)
    for (const [[ax, az], [bx, bz]] of seams) {
      const { position } = faces, // another once it has grown
        i = face * 12,
        [x0, z0, x1, z1] = [position[i], position[i + 2], position[i + 3], position[i + 5]];
      if (Math.abs(position[i + 6] - x0) + Math.abs(position[i + 8] - z0) + Math.abs(position[i + 9] - x1) + Math.abs(position[i + 11] - z1) > 1e-3) break; // prettier-ignore
      const long = Math.hypot(x1 - x0, z1 - z0),
        [dx, dz, ex, ez] = [x1 - x0, z1 - z0, bx - ax, bz - az],
        turn = dx * ez - dz * ex;
      if (long < 3 * LEAST) break;
      if (Math.abs(turn) < 1e-6) continue;
      const share = ((ax - x0) * ez - (az - z0) * ex) / turn,
        along = ((ax - x0) * dz - (az - z0) * dx) / turn;
      if (along < 0 || along > 1 || share * long < LEAST || (1 - share) * long < LEAST) continue;
      const top = position[i + 7] + (position[i + 10] - position[i + 7]) * share,
        over = [-1, 1].map(
          side => at(x0 + dx * share + (side * dx * LEAST) / long, z0 + dz * share + (side * dz * LEAST) / long) ?? Infinity,
        );
      if (top > Math.min(...over) - LEAST) splitFace(faces, face, share);
    }
}

/**
 * Lets nothing of what was built stand higher than what is over it: walls, bars and panes end at a slope, each on its own side of a step.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its `position` is written over in place.
 * @param {number} first The number of the first face it may lower; it has all from there on.
 * @param {(x: number, z: number) => number | null} at How high the place is that is over it; null for the open sky.
 * @param {number[][][]} [seams=[]] Where that bends or steps, of {@link seamsOf}: upright faces are cut there, the new ones at the end of the list. None where the number of a face counts.
 */
export function endUnder(faces, first, at, seams = []) {
  if (seams.length) cutAtSeams(faces, first, at, seams);
  const { position } = faces;
  for (let face = first; face < faces.faces; face++) {
    let [mx, mz] = [0, 0];
    for (let k = 0; k < 4; k++) {
      mx += position[face * 12 + k * 3] / 4;
      mz += position[face * 12 + k * 3 + 2] / 4;
    }
    for (let k = 0; k < 4; k++) {
      const i = face * 12 + k * 3,
        [x, z] = [position[i], position[i + 2]],
        share = Math.min(0.5, NEAR / (Math.hypot(mx - x, mz - z) || 1)),
        own = at(x + (mx - x) * share, z + (mz - z) * share),
        exact = at(x, z),
        high = exact === null || (own !== null && Math.abs(own - exact) > SAME) ? own : exact;
      if (high !== null && position[i + 1] > high) position[i + 1] = high;
    }
  }
}
