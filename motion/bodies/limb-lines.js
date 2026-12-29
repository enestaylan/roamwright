/**
 * The lines and turns of limbs, for whoever puts a body together from its points: how a joint lies off the line of its limb, how
 * far it goes round it, which way a shin and its foot point. No Three.js; points are numbers in a row, x y z each.
 *
 * ```js
 * const line = [0, 0, 0];
 * const angle = angleTo([1, 0, 0], [0, 1, 0], 0, [0, 0, 1]); // about the third
 * ```
 *
 * @level part
 * @need how far a knee, an ankle or an elbow is bent, from the points of a body
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { ANKLE, BALL } from '../../geometry/bodies/figure-bones.js';

const FLAT_FOOT = Math.atan2(ANKLE, BALL);

/**
 * Which way the middle joint of a limb lies off its line, one long; nothing where the limb is straight.
 * @param {Float64Array} out Takes it, three numbers
 * @param {number} at from this place on.
 * @param {ArrayLike<number>} x The body's points.
 * @param {number[]} limb Its three points, from the one that carries it to its end, by their numbers (body-segments.js `JOINT`).
 * @param {number} least Metres off the line from which it points to a side at all.
 */
export function sideOf(out, at, x, limb, least) {
  const a = 3 * limb[0],
    mid = 3 * limb[1],
    e = 3 * limb[2];
  let dx = x[e] - x[a],
    dy = x[e + 1] - x[a + 1],
    dz = x[e + 2] - x[a + 2];
  const far = Math.hypot(dx, dy, dz) || 1;
  dx /= far;
  dy /= far;
  dz /= far;
  const mx = x[mid] - x[a],
    my = x[mid + 1] - x[a + 1],
    mz = x[mid + 2] - x[a + 2],
    along = mx * dx + my * dy + mz * dz,
    px = mx - along * dx,
    py = my - along * dy,
    pz = mz - along * dz,
    off = Math.hypot(px, py, pz),
    by = off > least ? 1 / off : 0;
  out[at] = px * by;
  out[at + 1] = py * by;
  out[at + 2] = pz * by;
}

/**
 * How far one direction is turned from another about a line.
 * @param {ArrayLike<number>} side The one it is counted from.
 * @param {ArrayLike<number>} to Holds the other,
 * @param {number} i from this place on.
 * @param {ArrayLike<number>} line The line, one long.
 * @returns {number} Radians; none where the other lies on that line.
 */
export function angleTo(side, to, i, line) {
  const [dx, dy, dz] = line,
    px = side[0],
    py = side[1],
    pz = side[2],
    x = to[i],
    y = to[i + 1],
    z = to[i + 2];
  return Math.atan2(x * (dy * pz - dz * py) + y * (dz * px - dx * pz) + z * (dx * py - dy * px), x * px + y * py + z * pz);
}

/**
 * Turns a direction about a line it stands square to, in place.
 * @param {Float64Array} side The direction.
 * @param {ArrayLike<number>} line The line, one long.
 * @param {number} angle Radians.
 */
export function goRound(side, line, angle) {
  const [dx, dy, dz] = line,
    px = side[0],
    py = side[1],
    pz = side[2],
    cosAngle = Math.cos(angle),
    sinAngle = Math.sin(angle);
  side[0] = px * cosAngle + (dy * pz - dz * py) * sinAngle;
  side[1] = py * cosAngle + (dz * px - dx * pz) * sinAngle;
  side[2] = pz * cosAngle + (dx * py - dy * px) * sinAngle;
}

/**
 * Turns the axes of a part of the trunk some of the way back to the ones it had, in place.
 * @param {Float64Array} axes Across it, up it and out of its front, three numbers each.
 * @param {ArrayLike<number>} from The axes it had.
 * @param {number} k How much of the way, 0 to 1.
 */
export function leanTo(axes, from, k) {
  for (let j = 0; j < 6; j++) axes[j] += (from[j] - axes[j]) * k;
  const up = Math.hypot(axes[3], axes[4], axes[5]) || 1;
  for (let j = 3; j < 6; j++) axes[j] /= up;
  const along = axes[0] * axes[3] + axes[1] * axes[4] + axes[2] * axes[5];
  for (let j = 0; j < 3; j++) axes[j] -= along * axes[3 + j];
  const wide = Math.hypot(axes[0], axes[1], axes[2]) || 1;
  for (let j = 0; j < 3; j++) axes[j] /= wide;
  cross(axes, axes, 0, axes, 3, 6);
}
function cross(out, a, i, b, k, at = 0) {
  const x = a[i + 1] * b[k + 2] - a[i + 2] * b[k + 1],
    y = a[i + 2] * b[k] - a[i] * b[k + 2],
    z = a[i] * b[k + 1] - a[i + 1] * b[k];
  out[at] = x;
  out[at + 1] = y;
  out[at + 2] = z;
}
/** What `shank` answers with: the line of the shin downward, and the way its foot points. */
export const shinLine = new Float64Array(3),
  footLine = new Float64Array(3);
/**
 * Finds the line of a shin downward and the way its foot points, square to it and to the line across the knee, and leaves them
 * in `shinLine` and `footLine`.
 * @param {ArrayLike<number>} x The body's points.
 * @param {number} knee The number of the knee among them,
 * @param {number} ankle and of the ankle.
 * @param {ArrayLike<number>} across Holds the line across the knee,
 * @param {number} i from this place on.
 */
export function shank(x, knee, ankle, across, i) {
  for (let j = 0; j < 3; j++) shinLine[j] = x[3 * ankle + j] - x[3 * knee + j];
  const long = Math.hypot(shinLine[0], shinLine[1], shinLine[2]) || 1;
  for (let j = 0; j < 3; j++) shinLine[j] /= long;
  cross(footLine, shinLine, 0, across, i);
  const wide = Math.hypot(footLine[0], footLine[1], footLine[2]) || 1;
  for (let j = 0; j < 3; j++) footLine[j] /= wide;
}
/**
 * How far down a foot points from square to its shin.
 * @param {ArrayLike<number>} x The body's points.
 * @param {number[]} foot The knee, the ankle and the ball of the foot, by their numbers among them.
 * @param {ArrayLike<number>} across Holds the line across the knee,
 * @param {number} i from this place on.
 * @param {{bends: number, points: number}} limits The furthest an ankle bends up and points down, radians.
 * @returns {number} Radians, less than nothing where it is bent up.
 */
export function anklePoints(x, foot, across, i, limits) {
  const [knee, ankle, toe] = foot;
  shank(x, knee, ankle, across, i);
  let down = 0,
    fore = 0;
  for (let j = 0; j < 3; j++) {
    const at = x[3 * toe + j] - x[3 * ankle + j];
    down += at * shinLine[j];
    fore += at * footLine[j];
  }
  return clamp(Math.atan2(down, fore) - FLAT_FOOT, -limits.bends, limits.points);
}
