/**
 * A hipped roof as a plan: which side of an outline each piece of it drains to, and how far that lies from its eaves. Any outline that does not cross itself, hollow
 * corners, wings and crosses too: at a corner that juts out two slopes meet in a hip, in a hollow one in a valley, over the middle in a ridge. Pure arithmetic,
 * worker-safe.
 *
 * ```js
 * const { slopes, ridges } = roofOnOutline([[0, 0], [0, 20], [8, 20], [8, 8], [20, 8], [20, 0]]); // an L
 * slopes[0]; // { side, points: [[x, z, metres in from the eaves], ...] }; times the slope, how high
 * ```
 *
 * @level matter
 * @need the slopes, hips, valleys and ridges of a roof over any outline
 * @module
 */
import { convexParts, splitByLine } from './polygon-cut.js';
import { polygonArea, polygonSides } from './polygon.js';

const LEAST = 1e-3, // square metres of a piece that is worth a face
  BESIDE = 0.02, // metres over a seam at which it is asked whose slope goes on there
  SAME = 0.004; // metres at which two slopes are one height

// How far in from the line of a side a point lies.
const deepIn = ({ from, out }, [x, z]) => (from[0] - x) * out[0] + (from[1] - z) * out[1];

// The lines beyond which a side's slope never comes, each as two points with the slope on its left: square to it at a corner that juts out, half way between both sides at a hollow one. None
// where the next side has no slope of its own: there this one runs on to the gable.
function boundsOf(sides, open, i) {
  const own = sides[i],
    lines = [];
  for (const [other, isEnd] of [
    [(i + sides.length - 1) % sides.length, false],
    [(i + 1) % sides.length, true],
  ]) {
    if (!open[other]) continue;
    const next = sides[other],
      [first, second] = isEnd ? [own, next] : [next, own],
      isHollow = first.way[0] * second.way[1] - first.way[1] * second.way[0] > 0,
      at = isEnd ? next.from : own.from;
    let [dx, dz] = [-own.out[0], -own.out[1]];
    if (isHollow) [dx, dz] = [-own.out[0] - next.out[0], -own.out[1] - next.out[1]];
    const to = [at[0] + dx, at[1] + dz];
    lines.push(isEnd ? [at, to] : [to, at]);
  }
  return lines;
}

const leftOf = ([ax, az], [bx, bz], [x, z]) => (bz - az) * (x - ax) - (bx - ax) * (z - az) >= -1e-9;

// The line on whose left one side lies nearer than another, as two points, or null where that is so everywhere (`always`) or nowhere.
// Of two that lie in one plane the first has it all (`isFirst`).
function nearerThan(one, other, isFirst) {
  const [a, b] = [one.out[0] - other.out[0], one.out[1] - other.out[1]], // deepIn(other) - deepIn(one) = a x + b z + c
    c = other.from[0] * other.out[0] + other.from[1] * other.out[1] - one.from[0] * one.out[0] - one.from[1] * one.out[1],
    steep = a * a + b * b;
  if (steep < 1e-9) return { always: Math.abs(c) < 1e-6 ? isFirst : c > 0 };
  const at = [(-c * a) / steep, (-c * b) / steep];
  return { line: [at, [at[0] - b, at[1] + a]] };
}

/**
 * @param {number[][]} outline The edge of its eaves, `[x, z]`, metres, counter-clockwise seen from above.
 * @param {object} [o]
 * @param {boolean[]} [o.open] Which of its sides it slopes to; the others are gables. All unless given.
 * @param {number} [o.deepest=Infinity] Metres in from the eaves at which it stops rising and is flat.
 * @returns {{ slopes: { side: number, points: number[][] }[], flat: number[][][], ridges: number[][][] }} Convex pieces, counter-clockwise, which together cover the outline once: a side may have several, all in one
 *   plane. A point is `[x, z, in]`, `in` its metres in from the eaves of its side. `flat` is what lies deeper than `deepest`; `ridges` the lines, two such points each, from which it falls
 *   to both hands: hips and ridges, and no valley.
 */
export function roofOnOutline(outline, { open = outline.map(() => true), deepest = Infinity } = {}) {
  const sides = polygonSides(outline),
    whole = convexParts(outline),
    bounds = sides.map((_, i) => boundsOf(sides, open, i)),
    slopes = [],
    flat = [],
    ridges = [],
    cut = (piece, a, b) => (piece ? splitByLine(piece, a, b) : { left: null, right: null }),
    big = piece => piece && polygonArea(piece) > LEAST;

  // the slope that lies lowest over a point is the roof there
  function lowestAt(point) {
    let [best, low] = [-1, Infinity];
    sides.forEach((side, i) => {
      if (!open[i]) return;
      const deep = deepIn(side, point);
      if (deep < -1e-6 || deep >= low || !bounds[i].every(([a, b]) => leftOf(a, b, point))) return;
      [best, low] = [i, deep];
    });
    return { side: best, deep: low };
  }

  // what is left of a piece where another side's slope lies lower
  function without(piece, own, other) {
    const nearer = nearerThan(sides[other], sides[own], other < own);
    if (nearer.always === false) return [piece];
    const { from, way } = sides[other],
      lines = [...(nearer.line ? [nearer.line] : []), [from, [from[0] + way[0], from[1] + way[1]]], ...bounds[other]],
      left = [];
    let within = piece;
    for (const [a, b] of lines) {
      const { left: inner, right: outer } = cut(within, a, b);
      if (big(outer)) left.push(outer);
      within = inner;
      if (!big(within)) return [piece];
    }
    return left;
  }

  sides.forEach((side, i) => {
    if (!open[i]) return;
    let pieces = whole;
    const { from, way } = side;
    for (const [a, b] of [[from, [from[0] + way[0], from[1] + way[1]]], ...bounds[i]])
      pieces = pieces.map(piece => cut(piece, a, b).left).filter(big);
    sides.forEach((_, other) => {
      if (other !== i && open[other]) pieces = pieces.flatMap(piece => without(piece, i, other));
    });
    for (const piece of pieces) {
      let low = piece;
      if (deepest < Infinity) {
        const at = [from[0] - side.out[0] * deepest, from[1] - side.out[1] * deepest],
          parted = cut(piece, at, [at[0] + way[0], at[1] + way[1]]);
        if (big(parted.left)) flat.push(parted.left);
        low = parted.right;
      }
      if (big(low)) slopes.push({ side: i, points: low.map(point => [...point, Math.max(0, deepIn(side, point))]) });
    }
  });

  for (const { side, points } of slopes)
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length],
        long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (long < 0.2 || Math.max(p[2], q[2]) < 0.05) return;
      const over = [(p[0] + q[0]) / 2 - ((q[1] - p[1]) / long) * BESIDE, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / long) * BESIDE],
        next = lowestAt(over);
      if (next.side < 0 || next.side === side) return;
      const isTold = next.side < side && next.deep < deepest; // by the other
      if (!isTold && next.deep < deepIn(sides[side], over) - SAME) ridges.push([p, q]);
    });
  return { slopes, flat, ridges };
}
