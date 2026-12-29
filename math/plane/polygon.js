/**
 * Outlines on the ground plan: how large one is, whether a point lies in it, where two lines cross, and the same outline drawn in or
 * out by a distance to each side. For plots, blocks, houses and the storeys that step back above them.
 *
 * An outline is a list of `[x, z]` points in metres, not closed by repeating the first. It runs counter-clockwise seen from above
 * (x to the right, z towards you), so that walking along it the outside lies to the right.
 *
 * ```js
 * const field = [[0, 0], [0, 20], [30, 20], [30, 0]];
 * const isInside = insidePolygon(field, 12, 5);
 * const inner = insetPolygon(field, 1); // told the other way round, it is drawn out
 * ```
 *
 * @level matter
 * @need to know whether a point lies in a field, how large it is, or its outline drawn in by a metre
 * @module
 */

const NEARLY_PARALLEL = 1e-6; // the sine of the angle under which two lines are taken to run the same way

/**
 * The area of an outline, positive where it runs counter-clockwise seen from above.
 *
 * @param {number[][]} points The outline.
 * @returns {number} Square metres; negative where it runs the other way round.
 */
export function polygonArea(points) {
  let doubled = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i],
      [x1, z1] = points[(i + 1) % points.length];
    doubled += x1 * z0 - x0 * z1;
  }
  return doubled / 2;
}

/**
 * The middle of an outline's corners, which lies inside it where it bulges outward everywhere.
 *
 * @param {number[][]} points The outline.
 * @returns {number[]} `[x, z]`.
 */
export function polygonCentre(points) {
  let x = 0,
    z = 0;
  for (const point of points) {
    x += point[0];
    z += point[1];
  }
  return [x / points.length, z / points.length];
}

/**
 * Whether a point lies in an outline of any shape.
 *
 * @param {number[][]} points The outline.
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @returns {boolean} True inside; either on the line itself.
 */
export function insidePolygon(points, x, z) {
  let inside = false;
  // asked some hundred thousand times while a town is planned: nothing is taken apart that does not cross the line
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

// How far along each of two lines the place lies where they cross, in lengths of their ways; null where these turn from one another by
// less than `least`.
function alongBoth(from, way, other, otherWay, least) {
  const turn = way[0] * otherWay[1] - way[1] * otherWay[0],
    [x, z] = [other[0] - from[0], other[1] - from[1]];
  return Math.abs(turn) < least ? null : [(x * otherWay[1] - z * otherWay[0]) / turn, (x * way[1] - z * way[0]) / turn];
}

/**
 * Where two endless lines cross.
 *
 * @param {number[]} from A point `[x, z]` of the first.
 * @param {number[]} way The first's direction, of length one.
 * @param {number[]} other A point of the second.
 * @param {number[]} otherWay The second's direction, of length one.
 * @returns {number[] | null} `[x, z]`, or null where they run (nearly) the same way.
 */
export function lineCrossing(from, way, other, otherWay) {
  const along = alongBoth(from, way, other, otherWay, NEARLY_PARALLEL);
  return along && [from[0] + way[0] * along[0], from[1] + way[1] * along[0]];
}

/**
 * Where two stretches of line cross.
 *
 * @param {number[]} a The first's beginning, `[x, z]`.
 * @param {number[]} b Its end.
 * @param {number[]} c The second's beginning.
 * @param {number[]} d Its end.
 * @returns {{ at: [number, number], first: number, second: number } | null} The place, and how far along each it lies, 0 to 1; null where
 *   they do not cross, or run side by side.
 */
export function stretchCrossing(a, b, c, d) {
  const way = [b[0] - a[0], b[1] - a[1]],
    along = alongBoth(a, way, c, [d[0] - c[0], d[1] - c[1]], 1e-9);
  if (!along) return null;
  const [first, second] = along;
  if (first < 0 || first > 1 || second < 0 || second > 1) return null;
  return { at: [a[0] + way[0] * first, a[1] + way[1] * first], first, second };
}

/**
 * The sides of an outline: where each begins, the way it runs, the way out of it and its length.
 *
 * @param {number[][]} points The outline.
 * @returns {Array<{ from: number[], way: number[], out: number[], length: number }>} One to each point, from it to the next.
 */
export function polygonSides(points) {
  return points.map((from, i) => {
    const to = points[(i + 1) % points.length],
      length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1e-9,
      way = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    return { from, way, out: [-way[1], way[0]], length };
  });
}

/**
 * An outline with every side moved inward, its corners where the moved sides meet.
 *
 * @param {number[][]} points The outline.
 * @param {number | number[]} distance How far, metres: one for all, or one for each side. Negative moves outward.
 * @returns {number[][] | null} As many points, or null where nothing is left (a side has turned about).
 */
export function insetPolygon(points, distance) {
  const sides = polygonSides(points),
    by = i => (Array.isArray(distance) ? distance[i] : distance),
    moved = (side, i) => [side.from[0] - side.out[0] * by(i), side.from[1] - side.out[1] * by(i)];
  const corners = sides.map((side, i) => {
    const before = (i + sides.length - 1) % sides.length;
    return lineCrossing(moved(sides[before], before), sides[before].way, moved(side, i), side.way) ?? moved(side, i);
  });
  const turnedAbout = corners.some((corner, i) => {
    const next = corners[(i + 1) % corners.length];
    return (next[0] - corner[0]) * sides[i].way[0] + (next[1] - corner[1]) * sides[i].way[1] <= 0;
  });
  return turnedAbout ? null : corners;
}

/**
 * How far inside an outline its innermost point lies.
 *
 * @param {number[][]} outline The outline, counter-clockwise seen from above, bulging outward everywhere.
 * @returns {number} Metres to the nearest side.
 */
export function polygonDepth(outline) {
  let least = 0,
    most = Math.sqrt(Math.abs(polygonArea(outline)));
  for (let i = 0; i < 18; i++) {
    const middle = (least + most) / 2;
    if (insetPolygon(outline, middle)) least = middle;
    else most = middle;
  }
  return least;
}
