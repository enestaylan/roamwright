/**
 * An arm brought to something: the angles of shoulder, elbow and wrist by which a hand closes on a place, the thing it holds lying along
 * a given way and its palm turned to a given side. Worked out once for a body, when it is made; what is posed each frame is only the row
 * of angles found, in the order the crowd's habits have them (motion/people/crowd-idle.js, HABITS).
 *
 * ```js
 * const { at } = handOf([-0.6, 0, 0.1, -0.9, 0], 1, 0.2); // where these angles have the right hand
 * ```
 *
 * @level part
 * @need which angles bring somebody's hand to a point, with the palm turned as I say
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { cross, unit, joinedTurns } from '../../math/numbers/vectors.js';
import { FOREARM, SHOULDERS, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { gripMiddle, sidesOf } from './hand-grasp.js';

const THIN = 0.0085; // metres: half the thickness of a cord, a handle, a crook

/**
 * Where in the hand that hangs at the side lies the middle of what it closes on (hand-grasp.js).
 *
 * @param {number} [thick] Half the thickness of that, metres.
 * @returns {{ in: number, down: number }} Metres in from the shoulder's joint, and under the wrist.
 */
export function gripOf(thick = THIN) {
  const [inward, up] = gripMiddle(thick, 1, []);
  return { in: inward, down: -up - UPPER_ARM - FOREARM };
}

/**
 * Where the right hand goes for a flat thing in it to come to a place.
 *
 * @param {object} lies How it lies in the hand (hand-grasp.js: `CRADLED`, `EARED`).
 * @param {{ at: number[], face: number[], along: number[] }} goal Where the middle of its face comes, which way that looks, and which way the end
 *   beyond the first finger points; metres in the figure as it is modelled, unit vectors.
 * @returns {{ at: number[], along: number[], out: number[] }} For `reachTo`.
 */
export function handFor(lies, { at, face, along }) {
  // the hand's own frame has u inward from the arm's middle: x runs the other way
  const sides = sidesOf(lies).map(([u, v, z]) => [-u, v, z]),
    looks = unit(face.map((v, k) => v - along[k] * face.reduce((sum, w, n) => sum + w * along[n], 0))),
    there = [looks, cross(looks, along), along],
    [out, up, ahead] = [0, 1, 2].map(axis => [0, 1, 2].map(k => sides.reduce((sum, way, n) => sum + way[axis] * there[n][k], 0))),
    grip = gripOf(),
    [inward, high, across] = lies.at,
    off = [grip.in - inward, high + UPPER_ARM + FOREARM + grip.down, across];
  return {
    at: at.map((v, k) => v - looks[k] * (lies.size[0] / 2) - out[k] * off[0] - up[k] * off[1] - ahead[k] * off[2]),
    along: ahead,
    out,
  };
}

// Upper arm x, y and z, the elbow's bend, the wrist's bend, and how far forearm and wrist turn the palm: what each may be, radians.
const BOUNDS = [
    [-2.4, 0.9],
    [-1.3, 1.3],
    [0.02, 1.5],
    [-2.65, -0.05],
    [-0.9, 0.9], // (unless `reachTo` is told another)
    [-1.4, 1.4],
    [-0.6, 0.6],
  ],
  WRIST = 4, // which of them is the wrist's bend
  ROUNDS = 60,
  STEP = 1e-4,
  WEIGHTS = { place: 12, along: 1, palm: 0.6 };

/**
 * A bone's own axes as its turns about x, y and z set them, in the order XYZ.
 *
 * @param {number[]} turns Radians.
 * @returns {number[][]} Its x, y and z, each a unit vector in the frame it hangs in.
 */
export function turn([x, y, z]) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [
    [cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz],
    [-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz],
    [sy, -sx * cy, cx * cy],
  ];
}

/**
 * Where a row of angles brings a hand.
 *
 * @param {number[]} row The angles.
 * @param {-1 | 1} side Which arm.
 * @param {number} breadth Half the breadth of the shoulders, metres.
 * @param {{ in: number, down: number }} [grip] Where in the hand that lies (`gripOf`).
 * @returns {{ at: number[], along: number[], out: number[] }} The middle of what it holds, the way that lies through the fist (forward, of a hand that
 *   hangs), and the way the back of the hand looks.
 */
export function handOf([armX, armY, armZ, bend, wristX, twist = 0, palm = 0], side, breadth, grip = gripOf()) {
  const upper = turn([armX, side * armY, side * armZ]),
    lower = joinedTurns(upper, turn([bend, side * twist, 0])),
    hand = joinedTurns(lower, turn([wristX, side * palm, 0])),
    base = [side * breadth, SHOULDERS, 0];
  return {
    at: base.map((v, k) => v - UPPER_ARM * upper[1][k] - FOREARM * lower[1][k] - side * grip.in * hand[0][k] - grip.down * hand[1][k]),
    along: hand[2],
    out: hand[0].map(v => v * side),
  };
}

/**
 * Finds the angles that bring a hand to a place.
 *
 * @param {object} goal
 * @param {-1 | 1} goal.side Which arm.
 * @param {number} goal.breadth Half the breadth of the shoulders, metres.
 * @param {number[]} goal.at Where the middle of what is held is, metres in the figure as it is modelled.
 * @param {number[]} [goal.along] Which way that lies through the fist, a unit vector.
 * @param {number[]} [goal.out] Which way the back of the hand looks.
 * @param {number} [goal.thick] Half its thickness, metres.
 * @param {number} [goal.ease=0.05] How strongly the arm is kept to the row it begins from, against the rest.
 * @param {number} [goal.wrist=0.9] How far the wrist bends at the most, radians: further where the body's weight is on the hand.
 * @param {number[]} from The row it begins from, near which it stays.
 * @returns {number[]} The row.
 */
export function reachTo({ side, breadth, at, along = null, out = null, thick, ease = 0.05, wrist = 0.9 }, from) {
  const grip = gripOf(thick);
  let row = from.slice();
  const missed = now => {
    const hand = handOf(now, side, breadth, grip),
      far = hand.at.map((v, k) => (v - at[k]) * WEIGHTS.place);
    if (along) far.push(...hand.along.map((v, k) => (v - along[k]) * WEIGHTS.along));
    if (out) far.push(...hand.out.map((v, k) => (v - out[k]) * WEIGHTS.palm));
    now.forEach((v, k) => far.push((v - from[k]) * ease));
    return far;
  };
  let damp = 1e-2,
    now = missed(row),
    sum = now.reduce((s, v) => s + v * v, 0);
  for (let round = 0; round < ROUNDS; round++) {
    const slopes = row.map((_, k) => missed(row.map((v, i) => (i === k ? v + STEP : v))).map((v, i) => (v - now[i]) / STEP)),
      normal = slopes.map(a => slopes.map(b => a.reduce((s, v, i) => s + v * b[i], 0))),
      right = slopes.map(a => -a.reduce((s, v, i) => s + v * now[i], 0));
    normal.forEach((line, k) => (line[k] += damp));
    const by = solved(normal, right),
      next = row.map((v, k) => (k === WRIST ? clamp(v + by[k], -wrist, wrist) : clamp(v + by[k], ...BOUNDS[k]))),
      there = missed(next),
      left = there.reduce((s, v) => s + v * v, 0);
    if (left < sum) {
      [row, now, sum] = [next, there, left];
      damp = Math.max(1e-5, damp * 0.4);
    } else damp *= 5;
  }
  return row;
}

// A small set of linear equations, by elimination.
function solved(matrix, right) {
  const n = right.length,
    rows = matrix.map((line, i) => [...line, right[i]]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[best][i])) best = j;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let j = i + 1; j < n; j++) {
      const by = rows[j][i] / (rows[i][i] || 1e-12);
      for (let k = i; k <= n; k++) rows[j][k] -= by * rows[i][k];
    }
  }
  const out = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let left = rows[i][n];
    for (let k = i + 1; k < n; k++) left -= rows[i][k] * out[k];
    out[i] = left / (rows[i][i] || 1e-12);
  }
  return out;
}
