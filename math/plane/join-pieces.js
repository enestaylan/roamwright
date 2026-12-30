/**
 * Pieces of a plane that were cut from one another, put together again where they make a convex whole: what is cut by a few lines falls into many splinters, and each costs its corners.
 *
 * ```js
 * import { joinPieces } from 'roamwright/math/plane/join-pieces.js';
 *
 * joinPieces([
 *   [[0, 0], [1, 0], [1, 1], [0, 1]],
 *   [[1, 0], [3, 0], [3, 1], [1, 1]],
 * ]); // one, from 0 to 3
 * ```
 *
 * @level part
 * @need a surface cut into convex pieces that has no more of them than it needs
 * @module
 */
const GRAIN = 1e5, // to a metre: corners as near as this are one
  FLAT = 1e-7; // square metres by which a corner may lie inside and count as on the line

const bendAt = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/**
 * @param {number[][][]} pieces Convex, all the same way round, none over another, no more than some hundred metres in all.
 * @returns {number[][][]} The same ground in as many pieces or fewer.
 */
export function joinPieces(pieces) {
  if (pieces.length < 2) return pieces;
  // each corner by a number, and each side by those of its two ends
  const [[[x0, z0]]] = pieces,
    numbers = new Map(),
    sides = new Map(); // whose side runs from one corner to another
  function numberOf([x, z]) {
    const place = Math.round((x - x0) * GRAIN) * 1e8 + Math.round((z - z0) * GRAIN);
    let number = numbers.get(place);
    if (number === undefined) numbers.set(place, (number = numbers.size));
    return number;
  }
  const sideOf = (from, to) => from * 1e6 + to;
  function file(one) {
    const { ends } = one;
    for (let i = 0; i < ends.length; i++) sides.set(sideOf(ends[i], ends[(i + 1) % ends.length]), one);
  }
  const whole = pieces.map(points => ({ points, ends: points.map(numberOf), isGone: false }));
  whole.forEach(file);
  const [first] = pieces,
    turn = Math.sign(first.reduce((sum, _, i) => sum + bendAt(first.at(i - 1), first[i], first[(i + 1) % first.length]), 0));
  let left = whole.length;
  for (const one of whole) {
    if (one.isGone) continue;
    for (let i = 0; i < one.ends.length; ) {
      const other = sides.get(sideOf(one.ends[(i + 1) % one.ends.length], one.ends[i])),
        points = other && other !== one && !other.isGone ? joined(one, i, other, turn) : null;
      if (!points) {
        i++;
        continue;
      }
      other.isGone = true;
      left--;
      one.points = points;
      one.ends = points.map(numberOf);
      file(one);
      i = 0;
    }
  }
  return left === pieces.length ? pieces : whole.filter(({ isGone }) => !isGone).map(({ points }) => points);
}

// Two pieces over the side they share, if that is convex; without the corners that then lie on a straight line.
function joined(one, i, other, turn) {
  const many = one.ends.length,
    count = other.ends.length,
    k = other.ends.indexOf(one.ends[(i + 1) % many]);
  if (k < 0 || other.ends[(k + 1) % count] !== one.ends[i]) return null;
  // only where they meet can it be hollow
  const before = one.points[(i + many - 1) % many],
    after = one.points[(i + 2) % many],
    [from, to] = [one.points[i], one.points[(i + 1) % many]];
  if (bendAt(other.points[(k + count - 1) % count], to, after) * turn < -FLAT) return null;
  if (bendAt(before, from, other.points[(k + 2) % count]) * turn < -FLAT) return null;
  const points = [];
  for (let n = 1; n <= many; n++) points.push(one.points[(i + n) % many]); // from the end of the side round to its beginning
  for (let n = 2; n < count; n++) points.push(other.points[(k + n) % count]);
  const kept = points.filter((point, n) => bendAt(points.at(n - 1), point, points[(n + 1) % points.length]) * turn > FLAT);
  return kept.length < 3 ? null : kept;
}
