/**
 * A limb of three lengths brought to a place in space: the root stays in the body, the palm goes where it is told, and the elbow bends in the plane it was
 * sculpted in, however the body leans, rolls or rears. No Three.js: turns are quaternions [x, y, z, w], places [x, y, z] in the figure's own frame.
 *
 * ```js
 * const bones = [0, 1, 2, 3, 4].map(() => new THREE.Bone());
 * const arm = bindLimbChain([[0, 1, 0], [0.1, 0.6, -0.1], [0.1, 0.2, 0.1], [0.1, 0.1, 0.15]], bones); // as it hangs at rest
 * arm.solve([0, 1, 0], [0, 0, 0, 1], [0.2, 0.5, 0.4], [0, 0, 0, 1], [0, 0, 0, 1]); // the palm to a point
 * ```
 *
 * @level matter
 * @need an arm of a beast or a machine with three joints that reaches a point
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/** The turn that does nothing. */
const STILL = Object.freeze([0, 0, 0, 1]);

/**
 * Two turns made one.
 *
 * @param {number[]} then The turn made after. @param {number[]} first The turn made before it.
 * @returns {number[]} The one turn that does both.
 */
const turnedAfter = (then, first) => [
  then[3] * first[0] + then[0] * first[3] + then[1] * first[2] - then[2] * first[1],
  then[3] * first[1] - then[0] * first[2] + then[1] * first[3] + then[2] * first[0],
  then[3] * first[2] + then[0] * first[1] - then[1] * first[0] + then[2] * first[3],
  then[3] * first[3] - then[0] * first[0] - then[1] * first[1] - then[2] * first[2],
];
/**
 * The turn that brings back what another carried round, as from the figure's own frame into a bone's.
 *
 * @param {number[]} q The turn. @returns {number[]} The one that takes it back.
 */
const undone = q => [-q[0], -q[1], -q[2], q[3]];

/**
 * A turn about a unit axis.
 *
 * @param {number[]} axis The axis. @param {number} angle Radians.
 * @returns {number[]} The turn.
 */
function about(axis, angle) {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

/**
 * A vector carried round by a turn.
 *
 * @param {number[]} q The turn. @param {number[]} v The vector.
 * @returns {number[]} A new vector.
 */
function carried(q, v) {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]),
    ty = 2 * (q[2] * v[0] - q[0] * v[2]),
    tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx];
}

// The shortest turn from one way to another, neither of them a unit.
function shortest(a, b) {
  const long = Math.hypot(...a) * Math.hypot(...b) || 1,
    d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / long;
  if (d < -0.9999) return about([1, 0, 0], Math.PI);
  const q = [(a[1] * b[2] - a[2] * b[1]) / long, (a[2] * b[0] - a[0] * b[2]) / long, (a[0] * b[1] - a[1] * b[0]) / long, 1 + d],
    l = Math.hypot(...q);
  return q.map(v => v / l);
}
const angleAt = (near, other, far) => Math.acos(clamp((near * near + far * far - other * other) / (2 * near * far), -1, 1));

/**
 * Binds a limb by its joints as they stand at rest.
 *
 * @param {number[][]} at The root, the elbow or knee, the wrist or hock, and the palm, [x, y, z] in the figure's own frame.
 * @param {{ quaternion: { set: Function } }[]} bones The bones that begin there, and a fifth that bends the digits.
 * @returns {{ reach: number, solve: (root: number[], body: number[], palm: number[], hand: number[], digits: number[]) => number }} `reach` is how far the
 *   wrist can be from the root. `solve` sets the bones: `root` is where the limb hangs now and `body` how the bone it hangs from is turned, `palm` where
 *   its palm goes, `hand` how the length from the wrist to the palm is turned from rest, and `digits` how the digits are. A palm out of reach is
 *   reached for with a straight limb. It gives how far the limb is drawn shut from how it stood at rest: 0 as then, towards 1 folded, less than 0 stretched.
 */
function bindLimbChain(at, bones) {
  const way = (a, b) => b.map((v, i) => v - a[i]),
    upper = way(at[0], at[1]),
    lower = way(at[1], at[2]),
    hand = way(at[2], at[3]),
    chord = way(at[0], at[2]),
    upperLong = Math.hypot(...upper),
    lowerLong = Math.hypot(...lower),
    chordLong = Math.hypot(...chord),
    cross = [
      upper[1] * lower[2] - upper[2] * lower[1],
      upper[2] * lower[0] - upper[0] * lower[2],
      upper[0] * lower[1] - upper[1] * lower[0],
    ],
    size = Math.hypot(...cross),
    normal = size > 1e-6 * upperLong * lowerLong ? cross.map(v => v / size) : [1, 0, 0],
    first = angleAt(upperLong, lowerLong, chordLong),
    second = angleAt(lowerLong, upperLong, chordLong),
    reach = 0.997 * (upperLong + lowerLong),
    least = Math.abs(upperLong - lowerLong) * 1.05 + 1e-4;
  return {
    reach,
    solve(root, body, palm, handTurn, digits) {
      const back = carried(handTurn, hand),
        to = palm.map((v, i) => v - back[i] - root[i]),
        far = Math.hypot(...to) || 1,
        held = clamp(far, least, reach),
        // the bend's plane goes with the body before the limb swings from it
        rest = carried(body, chord),
        swing = turnedAfter(shortest(rest, to), body),
        firstTurn = turnedAfter(swing, about(normal, first - angleAt(upperLong, lowerLong, held))),
        secondTurn = turnedAfter(swing, about(normal, angleAt(lowerLong, upperLong, held) - second)),
        set = (bone, parent, q) => bone.quaternion.set(...turnedAfter(undone(parent), q));
      set(bones[0], body, firstTurn);
      set(bones[1], firstTurn, secondTurn);
      set(bones[2], secondTurn, handTurn);
      bones[3].quaternion.set(0, 0, 0, 1);
      bones[4].quaternion.set(...digits);
      return 1 - held / chordLong;
    },
  };
}

export { STILL, about, bindLimbChain, carried, turnedAfter };
